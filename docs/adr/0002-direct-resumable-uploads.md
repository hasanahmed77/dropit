# ADR 0002: Direct, resumable uploads to Supabase Storage

- **Status:** Accepted (Sprint 2)
- **Stories:** U-01, U-02, U-03

## Context

Students upload slides, often 10–50 MB with embedded video, usually from a phone on campus Wi-Fi.

- Vercel serverless functions reject request bodies over ~4.5 MB, so files can't go through our API.
- Connections drop. Restarting a 40 MB upload from zero on a flaky network is a bad experience.
- The bucket must be private: later sprints add PINs and expiry, which mean nothing if the bytes are
  publicly readable.

## Decision

The browser uploads **directly to Supabase Storage using the TUS resumable protocol**
(`tus-js-client`, 6 MB chunks). Our server never touches the bytes. Each upload has three steps:

1. **Reserve (server action `startUpload`).** Checks type (by extension), size (50 MB), files per
   folder (20) and the per-user quota (500 MB). Inserts a `files` row with status `uploading` and a
   path `<owner>/<folder>/<file id>`. A trigger enforces that path shape and folder ownership.
2. **Upload (browser → Storage).** A storage RLS policy allows writing **only** to a path that has
   an `uploading` row owned by the caller. Users can't write anywhere else, even under their own
   prefix. The access token is re-read before every chunk request, so long uploads survive token
   refresh. Interrupted uploads resume from the last chunk.
3. **Finish (server action `finishUpload`).** Reads the object's real size and content type back from
   Storage, not what the browser claimed. Mismatches are deleted; otherwise the row becomes `ready`.
   Once `ready`, the path can't be written again.

Limits are enforced three times: in the browser (instant feedback), in the server action (quota),
and in the database and bucket config (hard limits: 50 MB `file_size_limit`, MIME allowlist,
`size_bytes` check). Unit tests check that the TypeScript limits match the migration.

## Alternatives considered

- **Upload through a Next.js route handler.** Blocked by Vercel's body limit, and it doubles bandwidth.
- **Signed upload URLs (`createSignedUploadUrl`).** Simple, but single-request: no resume and no
  chunk-level progress on large files. The reservation and RLS approach gives the same "only this
  path" guarantee with resumability.
- **A public bucket with unguessable paths.** Rejected: an unguessable URL isn't access control, and
  it would make PINs (Sprint 4) meaningless.

## Consequences

- An abandoned tab can leave an `uploading` row. The folder page shows it as "Upload didn't
  finish" with a Remove button. The nightly cleanup job (J-05, Sprint 6) will sweep stale ones.
- Storage blocks SQL deletes on its tables, so every delete goes through the Storage API: bytes
  first, then the row, so a row never points at bytes we can't clean up.
- A bug worth remembering: inside the policy's subquery on `public.files`, a bare `name` resolved to
  `files.name`, not the storage object's path. The policy uses `objects.name`, and a pgTAP
  regression test covers it.
