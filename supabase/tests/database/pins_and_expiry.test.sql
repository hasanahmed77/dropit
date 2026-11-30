-- PIN rate limiting and the expiry cap. Run with `npm run db:test`. Rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values ('c3c3c3c3-0000-4000-8000-000000000003', 'carol-pin@test.local');
insert into public.profiles (id, username) values ('c3c3c3c3-0000-4000-8000-000000000003', 'carol-pin');
-- The "PIN" is an opaque 43-character HMAC from the app; the database only compares strings.
insert into public.folders (id, owner_id, slug, pin_hmac) values (
  'c3c3c3c3-1111-4000-8000-000000000003', 'c3c3c3c3-0000-4000-8000-000000000003', 'locked',
  repeat('a', 43)
);

-- ── try_folder_pin ─────────────────────────────────────────────────────────────
set local role service_role;
select is(public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'visitor-1', repeat('a', 43)),
  'ok', 'The right PIN opens it');
select is(public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'visitor-1', repeat('b', 43)),
  'wrong', 'A wrong PIN is refused');

-- Four more wrong tries from the same visitor (5 in total), then they're paused.
select public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'visitor-1', repeat('b', 43))
from generate_series(1, 4);
select is(public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'visitor-1', repeat('a', 43)),
  'limited', 'After 5 wrong tries in a minute, even the right PIN waits');
select is(public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'visitor-2', repeat('a', 43)),
  'ok', 'Another visitor is not affected');
select is(
  (select count(*)::int from public.pin_attempts where folder_id = 'c3c3c3c3-1111-4000-8000-000000000003' and ip_hash = 'visitor-1'),
  6, 'Limited tries are not recorded (no way to keep the window open forever)'
);

-- Pretend those wrong tries were over a minute ago: visitor-1 may try again.
reset role;
update public.pin_attempts set created_at = now() - interval '2 minutes';
set local role service_role;
select is(public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'visitor-1', repeat('a', 43)),
  'ok', 'The per-visitor pause lasts a minute');

-- 50 wrong tries across many visitors in an hour pauses the folder for everyone.
reset role;
insert into public.pin_attempts (folder_id, ip_hash, success)
select 'c3c3c3c3-1111-4000-8000-000000000003', 'botnet-' || g, false from generate_series(1, 45) g;
set local role service_role;
select is(public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'visitor-3', repeat('a', 43)),
  'limited', 'After 50 wrong tries in an hour the folder pauses for everyone');

-- No PIN set: always ok, nothing recorded.
reset role;
update public.folders set pin_hmac = null where id = 'c3c3c3c3-1111-4000-8000-000000000003';
set local role service_role;
select is(public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'visitor-4', 'anything'),
  'ok', 'A folder without a PIN is always open');

-- ── Who may call it ────────────────────────────────────────────────────────────
reset role;
set local role anon;
select throws_ok(
  $$ select public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'x', 'y') $$,
  '42501', null, 'Anonymous visitors cannot call try_folder_pin directly'
);
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c3c3c3c3-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok(
  $$ select public.try_folder_pin('c3c3c3c3-1111-4000-8000-000000000003', 'x', 'y') $$,
  '42501', null, 'Signed-in users cannot call it directly either'
);
select is_empty($$ select 1 from public.pin_attempts $$, 'Nobody can read the attempts table');

-- ── Owner settings ─────────────────────────────────────────────────────────────
select lives_ok(
  $$ update public.folders set pin_hmac = repeat('z', 43), expires_at = now() + interval '120 days'
     where id = 'c3c3c3c3-1111-4000-8000-000000000003' $$,
  'The owner can set a PIN and keep it for a semester'
);
select throws_ok(
  $$ update public.folders set expires_at = now() + interval '200 days'
     where id = 'c3c3c3c3-1111-4000-8000-000000000003' $$,
  '23514', null, 'Nobody can keep a folder longer than a semester'
);
select throws_ok(
  $$ update public.folders set pin_hmac = '4821'
     where id = 'c3c3c3c3-1111-4000-8000-000000000003' $$,
  '23514', null, 'A raw PIN can never be stored'
);
reset role;
select is(
  (select pin_hmac from public.folders where id = 'c3c3c3c3-1111-4000-8000-000000000003'),
  repeat('z', 43), 'The stored value is the HMAC the app sent'
);

select * from finish();
rollback;
