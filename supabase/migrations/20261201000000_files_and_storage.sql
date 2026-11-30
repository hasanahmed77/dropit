-- Sprint 2: files in folders (U-01..U-04, D-04).
--
-- Upload flow (see docs/adr/0002-direct-resumable-uploads.md):
--   1. The server validates name/type/size/quota and inserts a `files` row with status 'uploading'.
--   2. The browser uploads straight to Storage (resumable, TUS) at that row's storage_path. The
--      storage policy only allows writing to a path that has an 'uploading' row owned by the user.
--   3. The server reads the object's real size and type back from Storage and marks it 'ready'.
-- Limits here are the hard backstop; src/lib/files.ts mirrors them for friendly errors.

create type public.file_status as enum ('uploading', 'ready');

create table public.files (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null references public.folders (id) on delete cascade,
  -- Denormalised from the folder so RLS and storage policies stay a cheap equality check.
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  storage_path text not null unique,
  mime text not null,
  size_bytes bigint not null check (size_bytes between 1 and 52428800),
  position integer not null default 0,
  status public.file_status not null default 'uploading',
  created_at timestamptz not null default now()
);

comment on table public.files is 'Files in a folder. Bytes live in Storage at storage_path.';
create index files_folder_position_idx on public.files (folder_id, position);
create index files_owner_idx on public.files (owner_id);

-- A file's owner must own its folder, and the path must be <owner>/<folder>/<file id>.
create function public.files_check_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.folders f where f.id = new.folder_id and f.owner_id = new.owner_id
  ) then
    raise exception 'folder % is not owned by %', new.folder_id, new.owner_id
      using errcode = '42501';
  end if;
  if new.storage_path <> new.owner_id || '/' || new.folder_id || '/' || new.id then
    raise exception 'storage_path must be <owner>/<folder>/<id>' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger files_check_owner
  before insert or update of folder_id, owner_id, storage_path on public.files
  for each row execute function public.files_check_owner();

alter table public.files enable row level security;

create policy "Owners read their files" on public.files
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners create files" on public.files
  for insert to authenticated with check ((select auth.uid()) = owner_id and status = 'uploading');
create policy "Owners update their files" on public.files
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owners delete their files" on public.files
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- ── Storage ──────────────────────────────────────────────────────────────────────
-- Private bucket: nothing is publicly readable. 50 MB per file; only presentation-friendly types.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'files', 'files', false, 52428800,
  array[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.oasis.opendocument.presentation',
    'application/vnd.oasis.opendocument.text',
    'application/vnd.apple.keynote',
    'image/png', 'image/jpeg', 'image/gif', 'image/webp',
    'video/mp4', 'video/webm'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Write only to a path the server has reserved for you (an 'uploading' row you own).
-- Note `objects.name`: a bare `name` inside the subquery would mean public.files.name.
create policy "Upload to a reserved path" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'files'
    and exists (
      select 1 from public.files f
      where f.storage_path = objects.name and f.owner_id = (select auth.uid()) and f.status = 'uploading'
    )
  );

-- Resumable uploads may update the object they're creating.
create policy "Update a reserved path" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'files'
    and exists (
      select 1 from public.files f
      where f.storage_path = objects.name and f.owner_id = (select auth.uid()) and f.status = 'uploading'
    )
  );

-- Read and delete only your own objects (first path segment is your user id).
create policy "Read own files" on storage.objects
  for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);
