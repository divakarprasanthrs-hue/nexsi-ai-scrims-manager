import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const db = new PGlite();
await db.exec(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.user_id')::uuid $$;
grant usage on schema auth to authenticated;
`);
await db.exec(fs.readFileSync('supabase/001_workspace.sql', 'utf8'));
const setUser = async (i) =>
  db.exec(
    `set role authenticated;set request.user_id='00000000-0000-0000-0000-00000000000${i}';`,
  );
const name = 'public.nexsi_workspaces',
  body = `'{"tournaments":[]}'::jsonb`;
const insert = `insert into ${name}(payload) values (${body}) returning revision`;
const update = `update ${name} set payload=${body} where revision=1 returning revision`;
await setUser(1);
assert.equal((await db.query(insert)).rows[0].revision, 1);
await setUser(2);
assert.equal((await db.query('select * from ' + name)).rows.length, 0);
assert.equal((await db.query(update)).rows.length, 0);
await db.query(insert);
await setUser(1);
assert.equal((await db.query(update)).rows[0].revision, 2);
assert.equal((await db.query(update)).rows.length, 0);
await assert.rejects(db.query('delete from ' + name));
await assert.rejects(db.query('update ' + name + ' set revision=1'));
await db.exec('set role anon');
await assert.rejects(db.query('select * from ' + name));
await assert.rejects(db.query(insert));
console.log(
  'PASS: PostgreSQL user isolation, stale update, revision, grants, anonymous denial',
);
await db.close();
