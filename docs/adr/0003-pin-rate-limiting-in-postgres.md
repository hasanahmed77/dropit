# ADR 0003: PINs, and rate limiting them in Postgres instead of Redis

- **Status:** Accepted (Sprint 4)
- **Stories:** P-02, P-03, P-04
- **Supersedes:** the plan's "Upstash Redis for rate limiting"

## Context

A folder can have a 4-digit PIN. That's only 10,000 possibilities, so:

- **Online guessing** has to be rate limited, or a script tries every PIN in minutes.
- **A database leak** shouldn't hand over the PINs. Hashing alone doesn't help, because 10,000
  candidates can be checked offline in milliseconds.

The plan said to rate limit with Upstash Redis, which is common for serverless apps.

## Decision

**PIN storage.** The app stores `HMAC(key, "<folderId>:<pin>")`, where the key is derived from a
server secret, `PIN_SECRET`, that never touches the database. A leaked database alone can't be
brute-forced. Binding the folder id means the same PIN gives a different value in each folder. A
check constraint rejects anything that isn't a 43-character HMAC, so a raw PIN can't be stored by
mistake.

**Rate limiting in Postgres.** A `security definer` function, `try_folder_pin(folder, ip_hash,
candidate)`, does three things **atomically**, holding a row lock on the folder:

1. It counts recent wrong tries: **5 per visitor per minute**, and **50 per folder per hour** from
   everyone together. The second limit is what stops one PIN being guessed from many IPs.
2. It compares the candidate HMAC with the stored one.
3. It records the attempt and returns `ok`, `wrong` or `limited`.

Tries refused for rate limiting aren't recorded, so a visitor can't keep their own window open
forever. Only the service role can call the function, and the attempts table has RLS on with no
policies. Visitor IPs are stored only as HMACs.

**Access after unlocking.** The visitor gets an httpOnly, `SameSite=Lax` cookie scoped to
`/<username>/<folder>`, valid for 12 hours and signed with a key separate from the one for PINs. The
signature covers the folder id, the expiry and **the current PIN HMAC**, so changing or removing the
PIN instantly invalidates everyone's access.

**Uploads.** 60 upload starts per user per hour, counted from the `files` table the server action
already reads.

## Why not Upstash Redis

- **Correctness.** With Redis, "count this try" and "check the PIN" are two systems and two round
  trips, with a race in between. In Postgres they're one transaction.
- **Fewer moving parts.** There's no extra vendor, account, keys, local emulator or CI service. The
  attempt volume (people typing PINs) is tiny for Postgres.
- **Testability.** The limits are tested in pgTAP next to the RLS tests, with no network mocking.

If a high-volume limiter is ever needed, such as per-IP limits on the public viewer, Redis would
earn its place there. Shared pages are cheap to serve and their file links expire in 5 minutes, so
for now Vercel's built-in DDoS protection covers the viewer.

## Consequences

- `PIN_SECRET` must be set in every environment. Rotating it locks all PIN-protected folders until
  their owners set the PIN again; there's nothing to migrate.
- `pin_attempts` grows. The nightly cleanup job (J-05) will delete rows older than a day.
