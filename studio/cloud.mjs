const table = 'nexsi_workspaces';
export async function connect() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return {};
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(url, key, { auth: { flowType: 'pkce' } });
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (!data.session) return { client };
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser();
  if (authError || !user)
    throw Error('Sign in again to load your cloud workspace.');
  return { client, user };
}
export async function readCloud(client, user) {
  const { data, error } = await client
    .from(table)
    .select('revision,payload')
    .eq('owner_id', user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}
// One request at a time. While it is in flight retain only the most recent snapshot.
export function cloudWriter(client, user, initialRevision, notify) {
  let revision = initialRevision,
    queued = null,
    busy = false,
    blocked = false;
  async function flush() {
    if (busy || blocked || !queued) return;
    busy = true;
    notify('Syncing…');
    try {
      while (queued) {
        const payload = queued;
        queued = null;
        const query = client.from(table);
        const write =
          revision === 0
            ? query.insert({ payload })
            : query
                .update({ payload })
                .eq('owner_id', user.id)
                .eq('revision', revision);
        const { data, error } = await write.select('revision').maybeSingle();
        if (error && error.code !== '23505') throw error;
        if (!data || error) {
          blocked = true;
          notify('Sync conflict');
          return;
        }
        revision = data.revision;
      }
      notify('Synced');
    } catch {
      notify('Sync failed');
    } finally {
      busy = false;
    }
  }
  return {
    save(value) {
      queued = structuredClone(value);
      return flush();
    },
    get busy() {
      return busy;
    },
    get blocked() {
      return blocked;
    },
  };
}
