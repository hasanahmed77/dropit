-- Sprint 6: reporting links (S-01), admin takedowns (S-02).

-- ── Admins ───────────────────────────────────────────────────────────────────────
-- Set only from SQL by the project owner, never from the app.
alter table public.profiles add column is_admin boolean not null default false;

-- ── Takedowns ────────────────────────────────────────────────────────────────────
alter table public.folders
  add column disabled_at timestamptz,
  add column disabled_reason text check (char_length(disabled_reason) <= 200);

-- RLS decides which rows a user can change; column privileges decide which columns. Users may
-- rename themselves and manage their folders' expiry and PIN, but can never make themselves admin
-- or undo a takedown.
revoke insert, update on public.profiles from authenticated;
grant insert (id, username) on public.profiles to authenticated;
grant update (username) on public.profiles to authenticated;

revoke insert, update on public.folders from authenticated;
grant insert (owner_id, slug) on public.folders to authenticated;
grant update (expires_at, pin_hmac) on public.folders to authenticated;

-- ── Reports ──────────────────────────────────────────────────────────────────────
create table public.reports (
  id bigint generated always as identity primary key,
  folder_id uuid not null references public.folders (id) on delete cascade,
  reason text not null check (reason in ('copyright', 'harmful', 'spam', 'personal', 'other')),
  details text check (char_length(details) <= 500),
  -- HMAC of the reporter's IP, for rate limiting only.
  ip_hash text not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text check (resolution in ('removed', 'dismissed'))
);

create index reports_open_idx on public.reports (created_at desc) where resolved_at is null;

-- No policies: only the server (service role) reads and writes reports.
alter table public.reports enable row level security;

-- Records a report unless this visitor already sent 5 in the last hour. Returns 'ok' or 'limited'.
create function public.submit_report(
  p_folder_id uuid,
  p_ip_hash text,
  p_reason text,
  p_details text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.reports
      where ip_hash = p_ip_hash and created_at > now() - interval '1 hour') >= 5 then
    return 'limited';
  end if;
  insert into public.reports (folder_id, ip_hash, reason, details)
  values (p_folder_id, p_ip_hash, p_reason, nullif(trim(p_details), ''));
  return 'ok';
end;
$$;

revoke execute on function public.submit_report(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_report(uuid, text, text, text) to service_role;
