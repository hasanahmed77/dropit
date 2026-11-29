-- Baseline for dropit. Tables arrive story by story (profiles in A-03, folders in D-01, ...).

-- Case-insensitive text for usernames and folder slugs, so /CSE327 and /cse327 are the same link.
create extension if not exists citext with schema extensions;
