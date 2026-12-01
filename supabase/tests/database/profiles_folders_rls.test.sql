-- Row-level security for profiles and folders. Run with `npm run db:test`.
-- Runs in a transaction that rolls back, and only asserts on its own users, so it's safe to run
-- against a local database that already has other data in it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- Two users, Alice and Bob, each with a profile and a folder (inserted as the superuser).
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'alice@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'bob@test.local');
insert into public.profiles (id, username) values
  ('11111111-1111-4111-8111-111111111111', 'alice'),
  ('22222222-2222-4222-8222-222222222222', 'bob');
insert into public.folders (owner_id, slug) values
  ('11111111-1111-4111-8111-111111111111', 'cse327'),
  ('22222222-2222-4222-8222-222222222222', 'bob-secret');

-- ── Constraints ────────────────────────────────────────────────────────────────
select throws_ok(
  $$ insert into public.profiles (id, username) values (gen_random_uuid(), 'Alice') $$,
  '23514', null, 'usernames must be lowercase'
);
select throws_ok(
  $$ insert into public.profiles (id, username) values ('11111111-1111-4111-8111-111111111111', 'admin') $$,
  '23514', null, 'reserved usernames are rejected'
);
select throws_ok(
  $$ insert into public.folders (owner_id, slug) values ('11111111-1111-4111-8111-111111111111', 'CSE327') $$,
  '23514', null, 'folder slugs must be lowercase'
);
select throws_ok(
  $$ insert into public.folders (owner_id, slug) values ('11111111-1111-4111-8111-111111111111', 'os final') $$,
  '23514', null, 'folder slugs reject spaces'
);
select is(
  (select expires_at > now() + interval '29 days' from public.folders
    where slug = 'cse327' and owner_id = '11111111-1111-4111-8111-111111111111'),
  true, 'folders default to about 30 days'
);

-- ── As Alice ───────────────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select results_eq($$ select username::text from public.profiles $$, $$ values ('alice') $$,
  'Alice sees only her own profile');
select results_eq($$ select slug::text from public.folders $$, $$ values ('cse327') $$,
  'Alice sees only her own folders');

select lives_ok(
  $$ insert into public.folders (owner_id, slug) values ('11111111-1111-4111-8111-111111111111', 'os-final') $$,
  'Alice can create a folder'
);
select throws_ok(
  $$ insert into public.folders (owner_id, slug) values ('11111111-1111-4111-8111-111111111111', 'cse327') $$,
  '23505', null, 'Alice cannot have two folders with the same name'
);
select throws_ok(
  $$ insert into public.folders (owner_id, slug) values ('22222222-2222-4222-8222-222222222222', 'planted') $$,
  '42501', null, 'Alice cannot create a folder for Bob'
);
select throws_ok(
  $$ insert into public.profiles (id, username) values ('33333333-3333-4333-8333-333333333333', 'mallory') $$,
  '42501', null, 'Alice cannot create a profile for someone else'
);

-- Expiry is a column owners may change on their own folders; RLS must still hide Bob's.
update public.folders set expires_at = now() + interval '1 day' where slug = 'bob-secret';
delete from public.folders where slug = 'bob-secret';
select is(public.username_available('bob'), false, 'Taken names are not available');
select is(public.username_available('carol'), true, 'Free names are available');
select is(public.username_available('admin'), false, 'Reserved names are not available');
select is(public.username_available('No Way'), false, 'Badly formatted names are not available');

-- ── As an anonymous visitor ────────────────────────────────────────────────────
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is_empty($$ select 1 from public.profiles $$, 'Anonymous visitors see no profiles');
select is_empty($$ select 1 from public.folders $$, 'Anonymous visitors see no folders');
select throws_ok(
  $$ select public.username_available('carol') $$,
  '42501', null, 'Anonymous visitors cannot probe usernames'
);

-- ── Back as the superuser: Bob's folder survived Alice's update and delete ─────
reset role;
select results_eq(
  $$ select slug::text from public.folders where owner_id = '22222222-2222-4222-8222-222222222222' $$,
  $$ values ('bob-secret') $$,
  'Alice could not rename or delete Bob''s folder'
);

select * from finish();
rollback;
