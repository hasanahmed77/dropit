-- Sprint 3 (U-05): reorder a folder's files in one statement.
-- Runs as the caller (security invoker), so RLS still limits it to the caller's own files.
-- Positions become 1..n in the order given; ids not in the folder are ignored.
create function public.reorder_files(p_folder_id uuid, p_file_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.files f
  set position = o.ord
  from unnest(p_file_ids) with ordinality as o(id, ord)
  where f.id = o.id and f.folder_id = p_folder_id;
$$;

revoke execute on function public.reorder_files(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_files(uuid, uuid[]) to authenticated;
