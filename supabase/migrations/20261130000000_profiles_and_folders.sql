-- Sprint 1: usernames (A-03) and folders (D-01).
-- Rules here are the source of truth; src/lib/validation.ts mirrors them for instant feedback,
-- and src/lib/validation.test.ts checks the reserved list matches this file.

-- Names that would collide with app routes at /<username> or are confusing to own.
create function public.is_reserved_username(name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(name) = any (array[
    'about', 'account', 'admin', 'api', 'app', 'assets', 'auth', 'blog', 'dashboard', 'docs',
    'ezdeck', 'favicon', 'help', 'login', 'logout', 'new', 'onboarding', 'privacy', 'public',
    'report', 'root', 'settings', 'signin', 'signout', 'signup', 'static', 'status', 'support',
    'system', 'terms', 'u', 'www'
  ]);
$$;

-- a-z, 0-9 and single hyphens; no leading/trailing hyphen. Stored lowercase (the ::text cast
-- matters: regex on citext ignores case), compared case-insensitively (citext).
create domain public.slug as extensions.citext
  check (value::text ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username public.slug not null unique
    check (char_length(username) between 3 and 20)
    check (not public.is_reserved_username(username)),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'One row per user who has claimed a username.';

create table public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  slug public.slug not null check (char_length(slug) between 1 and 40),
  expires_at timestamptz not null default now() + interval '30 days',
  pin_hmac text,
  created_at timestamptz not null default now(),
  unique (owner_id, slug)
);

comment on table public.folders is 'A folder is a link: /<username>/<slug>.';
create index folders_owner_created_idx on public.folders (owner_id, created_at desc);

-- Row-level security: owners see and change only their own rows. Anonymous users see nothing;
-- the public viewer (Sprint 3) will read through a server-only path that checks expiry and PIN.
alter table public.profiles enable row level security;
alter table public.folders enable row level security;

create policy "Users read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Users create their own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Users update their own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Owners read their folders" on public.folders
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners create folders" on public.folders
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners update their folders" on public.folders
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owners delete their folders" on public.folders
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- Usernames are unique across everyone, but RLS hides other people's rows. This answers
-- "is this name free?" without exposing anything else.
create function public.username_available(name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select name ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and char_length(name) between 3 and 20
    and not public.is_reserved_username(name)
    and not exists (select 1 from public.profiles p where p.username = name::extensions.citext);
$$;

revoke execute on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;
