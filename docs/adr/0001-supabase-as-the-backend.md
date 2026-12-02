# ADR 0001: Supabase as the backend

- **Status:** Accepted (Sprint 0), written up in Sprint 7
- **Stories:** F-02, A-01, D-01, U-01

## Context

ezdeck needs four things behind a Next.js front end on Vercel:

1. **Sign-in**, but only for uploaders (Google), never for the person opening a link.
2. **A relational model with ownership:** users, folders unique per owner, ordered files, PINs,
   reports. Every query is "this owner's rows" or "this public folder's rows".
3. **File storage** for files up to 50 MB, uploaded straight from a phone and served privately.
4. **Free to run** for a student project, and testable locally and in CI without mocks.

Vercel functions can't take large request bodies (about 4.5 MB), so files must not pass through
our server.

## Options considered

| Option | Why not (or why) |
| --- | --- |
| Firebase (Auth, Firestore, Storage) | Good auth and storage, but a document store makes "unique slug per owner", ordering and joins awkward, and its security rules are a separate language that's hard to test in CI. |
| Neon or Vercel Postgres + Auth.js + S3 or R2 | Three vendors and three sets of credentials, and we'd write the authorization layer ourselves. |
| Our own API (e.g. FastAPI) + Postgres + S3 | The most control, and the most to build, host and secure, before the product exists. |
| **Supabase** | Postgres, Auth (Google), Storage and queues in one project, with a free tier and a CLI that runs the whole stack locally in Docker. |

## Decision

Use **Supabase**: Postgres for data, Supabase Auth for Google sign-in (through `@supabase/ssr`,
with JWTs verified on the server), and Supabase Storage (a private bucket) for files.

- **Authorization lives in the database** as row-level security and column-level grants, so a bug
  in a server action can't hand one user another's rows. Policies are tested with pgTAP.
- **Uploads go browser → Storage directly** with TUS resumable uploads to a server-reserved path
  ([ADR 0002](0002-direct-resumable-uploads.md)).
- **Migrations live in the repo** (`supabase/migrations`), and generated types keep queries typed.
- **The service key is server-only**, for public viewing (after the app's own checks), cleanup and
  admin.

## Consequences

- **Good:** one vendor for auth, data and files. The whole backend runs locally (`supabase start`),
  so unit, pgTAP and E2E tests hit a real Postgres and Storage in CI. Rate limiting could later
  move into Postgres too, atomic with the PIN check ([ADR 0003](0003-pin-rate-limiting-in-postgres.md)).
- **Costs:** security depends on getting RLS right, so every policy has pgTAP tests, including a
  regression test for a storage policy bug caught in Sprint 2. Free-tier limits apply: projects
  pause after a week idle, storage is about 1 GB, and files are capped at 50 MB.
- **Lock-in is moderate:** it's standard Postgres (migrations are plain SQL), and storage access
  goes through a few functions, so moving files to S3 or R2 would be a contained change.
