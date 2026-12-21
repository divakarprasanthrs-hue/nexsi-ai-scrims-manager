-- Apply once in a dedicated NEXSI Supabase project.
begin;
create table public.nexsi_workspaces (
  owner_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  revision integer not null default 1 check (revision > 0),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object' and payload ? 'tournaments'
    and jsonb_typeof(payload->'tournaments') = 'array'
    and octet_length(payload::text) <= 8388608
  ),
  updated_at timestamptz not null default now()
);
alter table public.nexsi_workspaces enable row level security;
revoke all on public.nexsi_workspaces from public, anon, authenticated;
grant select, insert (payload), update (payload) on public.nexsi_workspaces to authenticated;
create policy read_own on public.nexsi_workspaces for select to authenticated
  using (owner_id = (select auth.uid()));
create policy insert_own on public.nexsi_workspaces for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy update_own on public.nexsi_workspaces for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create function public.nexsi_increment_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke execute on function public.nexsi_increment_revision() from public, anon, authenticated;
create trigger nexsi_revision before update on public.nexsi_workspaces
  for each row execute function public.nexsi_increment_revision();
commit;
