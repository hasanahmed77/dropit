-- Sprint 4: keep-for limits (P-01), PINs (P-02, P-03) and PIN rate limiting (P-04).
-- See docs/adr/0003-pin-rate-limiting-in-postgres.md.

-- ── Expiry guard ─────────────────────────────────────────────────────────────────
-- The longest "keep for" option is a semester (120 days). Nobody can set more than that from now,
-- through the app or the API.
create function public.folders_check_expiry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.expires_at > now() + interval '121 days' then
    raise exception 'expires_at can be at most 120 days from now' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger folders_check_expiry
  before insert or update of expires_at on public.folders
  for each row execute function public.folders_check_expiry();

-- A PIN is stored only as an HMAC computed by the app with a server-side secret (PIN_SECRET),
-- so a database leak alone isn't enough to brute-force the 10,000 possible PINs.
alter table public.folders
  add constraint folders_pin_hmac_format check (pin_hmac is null or pin_hmac ~ '^[A-Za-z0-9_-]{43}$');

-- ── PIN attempts ─────────────────────────────────────────────────────────────────
create table public.pin_attempts (
  id bigint generated always as identity primary key,
  folder_id uuid not null references public.folders (id) on delete cascade,
  -- HMAC of the visitor's IP, never the IP itself.
  ip_hash text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);

create index pin_attempts_folder_time_idx on public.pin_attempts (folder_id, created_at desc);

-- No policies: only the function below (and the service role) touch this table.
alter table public.pin_attempts enable row level security;

-- Checks a PIN and records the attempt in one atomic step, so there's no race between "is this
-- visitor allowed another try?" and "count this try".
--   5 wrong tries per visitor per folder per minute, then wait.
--   50 wrong tries per folder per hour from everyone together, then the folder pauses for the hour.
-- Returns 'ok', 'wrong' or 'limited'. Only the server (service role) may call it.
create function public.try_folder_pin(p_folder_id uuid, p_ip_hash text, p_candidate text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  stored text;
  recent_by_visitor int;
  recent_for_folder int;
  matched boolean;
begin
  select pin_hmac into stored from public.folders where id = p_folder_id for update;
  if stored is null then
    return 'ok'; -- no PIN set (or removed meanwhile)
  end if;

  select count(*) into recent_by_visitor from public.pin_attempts
  where folder_id = p_folder_id and ip_hash = p_ip_hash and not success
    and created_at > now() - interval '1 minute';
  select count(*) into recent_for_folder from public.pin_attempts
  where folder_id = p_folder_id and not success and created_at > now() - interval '1 hour';

  if recent_by_visitor >= 5 or recent_for_folder >= 50 then
    return 'limited';
  end if;

  matched := stored = p_candidate;
  insert into public.pin_attempts (folder_id, ip_hash, success) values (p_folder_id, p_ip_hash, matched);
  return case when matched then 'ok' else 'wrong' end;
end;
$$;

revoke execute on function public.try_folder_pin(uuid, text, text) from public, anon, authenticated;
grant execute on function public.try_folder_pin(uuid, text, text) to service_role;
