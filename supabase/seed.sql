-- Local and CI only: runs after migrations on `supabase db reset`. Never applied to hosted projects.
-- Creates the email+password test account used by the dev test login and Playwright.
-- Credentials match E2E_TEST_EMAIL / E2E_TEST_PASSWORD in .env.example.
do $$
declare
  uid uuid := '00000000-0000-4000-8000-000000000001';
  mail text := 'test@ezdeck.local';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', mail,
    extensions.crypt('ezdeck-local-test', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(),
    '', '', '', ''
  ) on conflict (id) do nothing;

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    uid, uid, uid::text, jsonb_build_object('sub', uid::text, 'email', mail, 'email_verified', true),
    'email', now(), now(), now()
  ) on conflict do nothing;

  -- A claimed username, so this account goes straight to the dashboard.
  insert into public.profiles (id, username) values (uid, 'tester') on conflict (id) do nothing;
end $$;
