-- reorder_files runs as the caller, so RLS keeps it to their own files. Rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values
  ('a1a1a1a1-0000-4000-8000-000000000001', 'alice-order@test.local'),
  ('b2b2b2b2-0000-4000-8000-000000000002', 'bob-order@test.local');
insert into public.profiles (id, username) values
  ('a1a1a1a1-0000-4000-8000-000000000001', 'alice-order'),
  ('b2b2b2b2-0000-4000-8000-000000000002', 'bob-order');
insert into public.folders (id, owner_id, slug) values
  ('a1a1a1a1-1111-4000-8000-000000000001', 'a1a1a1a1-0000-4000-8000-000000000001', 'deck'),
  ('b2b2b2b2-1111-4000-8000-000000000002', 'b2b2b2b2-0000-4000-8000-000000000002', 'deck');
insert into public.files (id, folder_id, owner_id, name, storage_path, mime, size_bytes, position)
select f.id, f.folder_id, f.owner_id, f.name, f.owner_id || '/' || f.folder_id || '/' || f.id, 'application/pdf', 1, f.position
from (values
  ('a1a1a1a1-2222-4000-8000-00000000000a'::uuid, 'a1a1a1a1-1111-4000-8000-000000000001'::uuid, 'a1a1a1a1-0000-4000-8000-000000000001'::uuid, 'a.pdf', 1),
  ('a1a1a1a1-2222-4000-8000-00000000000b'::uuid, 'a1a1a1a1-1111-4000-8000-000000000001'::uuid, 'a1a1a1a1-0000-4000-8000-000000000001'::uuid, 'b.pdf', 2),
  ('b2b2b2b2-2222-4000-8000-00000000000c'::uuid, 'b2b2b2b2-1111-4000-8000-000000000002'::uuid, 'b2b2b2b2-0000-4000-8000-000000000002'::uuid, 'c.pdf', 1),
  ('b2b2b2b2-2222-4000-8000-00000000000d'::uuid, 'b2b2b2b2-1111-4000-8000-000000000002'::uuid, 'b2b2b2b2-0000-4000-8000-000000000002'::uuid, 'd.pdf', 2)
) as f(id, folder_id, owner_id, name, position);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-4000-8000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$ select public.reorder_files('a1a1a1a1-1111-4000-8000-000000000001',
       array['a1a1a1a1-2222-4000-8000-00000000000b', 'a1a1a1a1-2222-4000-8000-00000000000a']::uuid[]) $$,
  'Alice can reorder her folder'
);
select results_eq(
  $$ select name from public.files order by position $$,
  $$ values ('b.pdf'), ('a.pdf') $$,
  'Her files are in the new order'
);
-- Try to reorder Bob's folder: RLS hides his rows, so nothing changes.
select public.reorder_files('b2b2b2b2-1111-4000-8000-000000000002',
  array['b2b2b2b2-2222-4000-8000-00000000000d', 'b2b2b2b2-2222-4000-8000-00000000000c']::uuid[]);

reset role;
select results_eq(
  $$ select name from public.files where owner_id = 'b2b2b2b2-0000-4000-8000-000000000002' order by position $$,
  $$ values ('c.pdf'), ('d.pdf') $$,
  'Alice could not reorder Bob''s folder'
);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$ select public.reorder_files('a1a1a1a1-1111-4000-8000-000000000001', array[]::uuid[]) $$,
  '42501', null, 'Anonymous visitors cannot call reorder_files'
);

select * from finish();
rollback;
