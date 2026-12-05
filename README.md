# Connect

Your whole professional network in one place: contacts, every interaction, the asks you're working on (referrals, intros, advice) and a daily plan for growing your network, with AI that drafts the messages.

See [docs/PLAN.md](docs/PLAN.md) for the product plan and milestones.

## Stack
Next.js 16 (App Router, TypeScript) · Supabase (Postgres, Auth, row-level security) · Tailwind · Zod · Vitest · Vercel

## Run locally
```bash
npm install
cp .env.example .env.local   # then paste your Supabase publishable key
npm run dev                  # http://localhost:3000
```

`.env.local` points at the **development** database, so local work never touches real users.

## Environments

| Where | Supabase project | Ref |
|---|---|---|
| Local (`npm run dev`) and Vercel **Preview** | `connect-dev` | `qxyxgdbkjjnedwjgymsr` |
| Vercel **Production** | `connect_db` | `gjqinjagmfuppufydbdd` |

Vercel holds the production keys only; nobody needs them locally.

## Database changes
1. Add a file to `supabase/migrations/` named `YYYYMMDDHHMMSS_what.sql`.
2. `npm run db:push:dev`, then test locally and on the PR's preview deployment.
3. After merging: `npm run db:push:prod`.

`npm run db:status` shows which migrations each database has. Auth settings (password rules, redirect URLs) live in `supabase/config.jsonc`; apply them with `npx supabase config push` (run `npx supabase config diff` first).

## Checks
```bash
npm run lint && npm run typecheck && npm test && npm run build
```

## How auth works
- `src/proxy.ts` runs before each request, refreshes the session cookie, and redirects signed-out users to `/login`.
- Two ways in: **email + password** (`/signup`, `/login`, `/forgot-password` → `/reset-password`) or a **magic link**. Every emailed link goes through `/auth/callback`, which exchanges a one-time code for a session (PKCE).
- **Password policy** (`src/lib/password.ts`, shared by the browser checklist and the server): 12+ characters; upper, lower, digit and symbol; no `aaa`, `1234` or `qwerty` runs; nothing from the user's name or email; 72 bytes max (bcrypt's limit); and not found in a known breach (`src/lib/pwned.ts`, Have I Been Pwned k-anonymity API).
- **Supabase must enforce it too**, because anyone can call the Auth API directly with the public key: Authentication → Providers → Email → minimum length 12 and "Lowercase, uppercase letters, digits and symbols".
- Auth errors never reveal whether an email has an account. A password reset signs out every other session.
- **The real security boundary is Postgres RLS.** Every table has an owner column, and policies limit every row to `auth.uid()`. App code never filters by user id for safety.
