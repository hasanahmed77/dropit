-- Files table and storage policies. Run with `npm run db:test`. Rolls back; only asserts on its own users.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Alice and Bob, each with a folder. Bob has a ready file with bytes in Storage.
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice-files@test.local'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob-files@test.local');
insert into public.profiles (id, username) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice-files'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob-files');
insert into public.folders (id, owner_id, slug) values
  ('aaaaaaaa-1111-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'alice-folder'),
  ('bbbbbbbb-1111-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'bob-folder');
insert into public.files (id, folder_id, owner_id, name, storage_path, mime, size_bytes, status) values (
  'bbbbbbbb-2222-4000-8000-000000000002', 'bbbbbbbb-1111-4000-8000-000000000002',
  'bbbbbbbb-0000-4000-8000-000000000002', 'bob.pdf',
  'bbbbbbbb-0000-4000-8000-000000000002/bbbbbbbb-1111-4000-8000-000000000002/bbbbbbbb-2222-4000-8000-000000000002',
  'application/pdf', 10, 'ready'
);
insert into storage.objects (bucket_id, name) values (
  'files',
  'bbbbbbbb-0000-4000-8000-000000000002/bbbbbbbb-1111-4000-8000-000000000002/bbbbbbbb-2222-4000-8000-000000000002'
);

-- ── Bucket and table rules ─────────────────────────────────────────────────────
select is((select public from storage.buckets where id = 'files'), false, 'The files bucket is private');
select is((select file_size_limit from storage.buckets where id = 'files'), 52428800::bigint, 'Bucket caps files at 50 MB');
select throws_ok(
  $$ insert into public.files (id, folder_id, owner_id, name, storage_path, mime, size_bytes)
     values (gen_random_uuid(), 'aaaaaaaa-1111-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001',
             'x.pdf', 'somewhere/else', 'application/pdf', 1) $$,
  '23514', null, 'storage_path must be <owner>/<folder>/<id>'
);
select throws_ok(
  $$ insert into public.files (id, folder_id, owner_id, name, storage_path, mime, size_bytes)
     values ('cccccccc-0000-4000-8000-000000000003', 'bbbbbbbb-1111-4000-8000-000000000002',
             'aaaaaaaa-0000-4000-8000-000000000001', 'x.pdf',
             'aaaaaaaa-0000-4000-8000-000000000001/bbbbbbbb-1111-4000-8000-000000000002/cccccccc-0000-4000-8000-000000000003',
             'application/pdf', 1) $$,
  '42501', null, 'A file must live in a folder its owner owns'
);
select throws_ok(
  $$ insert into public.files (id, folder_id, owner_id, name, storage_path, mime, size_bytes)
     values ('dddddddd-0000-4000-8000-000000000004', 'aaaaaaaa-1111-4000-8000-000000000001',
             'aaaaaaaa-0000-4000-8000-000000000001', 'big.pdf',
             'aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-1111-4000-8000-000000000001/dddddddd-0000-4000-8000-000000000004',
             'application/pdf', 52428801) $$,
  '23514', null, 'Files over 50 MB are rejected'
);

-- ── As Alice ───────────────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.files (id, folder_id, owner_id, name, storage_path, mime, size_bytes)
     values ('aaaaaaaa-2222-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000001',
             'aaaaaaaa-0000-4000-8000-000000000001', 'slides.pdf',
             'aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-1111-4000-8000-000000000001/aaaaaaaa-2222-4000-8000-000000000001',
             'application/pdf', 10) $$,
  'Alice can reserve an upload in her folder'
);
select throws_ok(
  $$ insert into public.files (id, folder_id, owner_id, name, storage_path, mime, size_bytes, status)
     values ('aaaaaaaa-3333-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000001',
             'aaaaaaaa-0000-4000-8000-000000000001', 'fake.pdf',
             'aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-1111-4000-8000-000000000001/aaaaaaaa-3333-4000-8000-000000000001',
             'application/pdf', 10, 'ready') $$,
  '42501', null, 'Alice cannot create a file that skips the upload step'
);

-- Regression: the insert policy must compare against objects.name, not files.name.
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('files',
     'aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-1111-4000-8000-000000000001/aaaaaaaa-2222-4000-8000-000000000001') $$,
  'Alice can upload to the path the server reserved'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('files',
     'aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-1111-4000-8000-000000000001/unreserved') $$,
  '42501', null, 'Alice cannot upload to an unreserved path, even under her own prefix'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('files',
     'bbbbbbbb-0000-4000-8000-000000000002/bbbbbbbb-1111-4000-8000-000000000002/planted') $$,
  '42501', null, 'Alice cannot upload into Bob''s space'
);

update public.files set status = 'ready' where id = 'aaaaaaaa-2222-4000-8000-000000000001';
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('files',
     'aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-1111-4000-8000-000000000001/aaaaaaaa-2222-4000-8000-000000000001') $$,
  '42501', null, 'A finished upload cannot be written again'
);

select results_eq($$ select name from public.files $$, $$ values ('slides.pdf') $$,
  'Alice sees only her own files');
select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'files' and name like 'bbbbbbbb-%' $$,
  'Alice cannot see Bob''s stored files'
);
-- (Storage forbids SQL deletes on its tables; deletes go through the Storage API, covered by E2E.)
delete from public.files where name = 'bob.pdf';

-- ── As an anonymous visitor ────────────────────────────────────────────────────
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is_empty($$ select 1 from public.files $$, 'Anonymous visitors see no files');
select is_empty($$ select 1 from storage.objects where bucket_id = 'files' $$,
  'Anonymous visitors see no stored files');

-- ── Back as the superuser ──────────────────────────────────────────────────────
reset role;
select results_eq(
  $$ select count(*)::int from storage.objects o join public.files f on f.storage_path = o.name
     where f.name = 'bob.pdf' $$,
  $$ values (1) $$,
  'Alice could not delete Bob''s file'
);

select * from finish();
rollback;
