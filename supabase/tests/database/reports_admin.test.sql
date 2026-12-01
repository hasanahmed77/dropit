-- Admin flag, takedowns and reports. Rolls back; only asserts on its own users.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values ('d4d4d4d4-0000-4000-8000-000000000004', 'dana@test.local');
insert into public.profiles (id, username) values ('d4d4d4d4-0000-4000-8000-000000000004', 'dana-admin-test');
insert into public.folders (id, owner_id, slug) values
  ('d4d4d4d4-1111-4000-8000-000000000004', 'd4d4d4d4-0000-4000-8000-000000000004', 'reported');

-- ── Users can't promote themselves or undo a takedown ──────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d4d4d4d4-0000-4000-8000-000000000004","role":"authenticated"}', true);
select throws_ok(
  $$ update public.profiles set is_admin = true where id = 'd4d4d4d4-0000-4000-8000-000000000004' $$,
  '42501', null, 'Users cannot make themselves admin'
);
select lives_ok(
  $$ update public.profiles set username = 'dana-renamed' where id = 'd4d4d4d4-0000-4000-8000-000000000004' $$,
  'Users can still change their own username'
);
select throws_ok(
  $$ update public.folders set disabled_at = null where id = 'd4d4d4d4-1111-4000-8000-000000000004' $$,
  '42501', null, 'Owners cannot clear a takedown'
);
select throws_ok(
  $$ insert into public.folders (owner_id, slug, disabled_at) values ('d4d4d4d4-0000-4000-8000-000000000004', 'sneaky', null) $$,
  '42501', null, 'Owners cannot set takedown columns on new folders'
);
select lives_ok(
  $$ update public.folders set expires_at = now() + interval '7 days', pin_hmac = null
     where id = 'd4d4d4d4-1111-4000-8000-000000000004' $$,
  'Owners can still change expiry and PIN'
);
select is_empty($$ select 1 from public.reports $$, 'Users cannot read reports');
select throws_ok(
  $$ select public.submit_report('d4d4d4d4-1111-4000-8000-000000000004', 'x', 'spam', null) $$,
  '42501', null, 'Users cannot call submit_report directly'
);

-- ── Reporting (as the server) ──────────────────────────────────────────────────
reset role;
set local role service_role;
select is(public.submit_report('d4d4d4d4-1111-4000-8000-000000000004', 'reporter-1', 'spam', '  '),
  'ok', 'A report is recorded');
-- (Counted, not printed: a bare "ok" row would confuse the TAP output.)
select count(*) from (
  select public.submit_report('d4d4d4d4-1111-4000-8000-000000000004', 'reporter-1', 'spam', null)
  from generate_series(1, 4)
) as more_reports;
select is(public.submit_report('d4d4d4d4-1111-4000-8000-000000000004', 'reporter-1', 'spam', null),
  'limited', 'After 5 reports in an hour a visitor is limited');
select is(public.submit_report('d4d4d4d4-1111-4000-8000-000000000004', 'reporter-2', 'harmful', 'details'),
  'ok', 'Other visitors can still report');
reset role;
select is(
  (select count(*)::int from public.reports where folder_id = 'd4d4d4d4-1111-4000-8000-000000000004'),
  6, 'Limited reports are not stored'
);
select throws_ok(
  $$ insert into public.reports (folder_id, reason, ip_hash) values ('d4d4d4d4-1111-4000-8000-000000000004', 'boring', 'x') $$,
  '23514', null, 'Only known reasons are accepted'
);

select * from finish();
rollback;
