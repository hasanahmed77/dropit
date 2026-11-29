# ezdeck

**Live: [ezdeck.vercel.app](https://ezdeck.vercel.app)**

Repo-style file sharing for students: `ezdeck.vercel.app/<username>/<folder>` opens your files on
any computer, no login. Upload from your phone; present from the teacher's PC.

See [docs/PLAN.md](docs/PLAN.md) for the architecture, backlog and sprint plan, and the
[project board](https://github.com/users/hasanahmed77/projects/3) for progress.

## Stack

Next.js 16 (App Router, Cache Components) · Supabase (Postgres, Auth, Storage) · Tailwind CSS 4 ·
Vitest + Testing Library · Playwright · GitHub Actions · Vercel

## Getting started

Requires Node 22+ and Docker Desktop (for local Supabase).

```bash
npm install
npm run db:start          # local Supabase in Docker; prints the URL and publishable key
cp .env.example .env.local # paste the publishable key from db:start
npm run db:reset          # apply migrations + seed the local test account
npm run dev
```

Locally, sign in with the **dev test account** on the sign-in page (credentials in
`.env.example`). Google sign-in is configured on the hosted Supabase projects; see the comment in
`supabase/config.jsonc` to try it locally.

## Scripts

| Script                         | What it does                                   |
| ------------------------------ | ---------------------------------------------- |
| `npm run dev`                  | Dev server on :3000                            |
| `npm run lint` / `typecheck`   | ESLint / route typegen + `tsc`                 |
| `npm test`                     | Unit and component tests (Vitest)              |
| `npm run test:e2e`             | Playwright against a production build on :3100 |
| `npm run db:start` / `db:stop` | Start or stop local Supabase                   |
| `npm run db:reset`             | Recreate the local DB from migrations + seed   |
| `npm run db:types`             | Generate `src/lib/supabase/database.types.ts`  |

## Layout

```
src/
  app/                 routes: sign-in (/), auth callback, dashboard
  components/ui/       design-system components (Button, Input, Segmented, Row, MonoUrl)
  lib/supabase/        browser, server and proxy clients
  lib/auth/            auth helpers (safe redirects)
  proxy.ts             session refresh + optimistic route protection
supabase/              config, migrations, seed
e2e/                   Playwright tests
docs/                  plan, ADRs, retros
```
