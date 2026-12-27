# PlacePulse

> **Experience the place. Understand the place. Improve the place.**

PlacePulse is an AI-powered Destination Intelligence and Management Ecosystem connecting tourists, destination authorities, and field workers through one shared platform. **Goa** is our first pilot destination, built on a multi-destination architecture.

## Four Experiences

1. **PlacePulse Explore (`/explore`)** — Tourist-facing discovery, maps, itineraries, quieter alternatives, and issue reporting.
2. **PlacePulse Intelligence (`lib/intelligence/`)** — Explainable Destination Flow Pressure scoring, zone analysis, and recommendations (numeric math kept separate from AI text).
3. **PlacePulse Command (`/command`)** — Authority dashboard for destination monitoring, incident management, task dispatch, and analytics.
4. **PlacePulse Field (`/field`)** — Mobile-first field-worker interface for task updates and completion evidence.

## Tech Stack

- **Next.js 15** (App Router) + **TypeScript** (`strict`)
- **Tailwind CSS v4** + **shadcn/ui** pattern (`components/shared/ui/`)
- **Supabase** (PostgreSQL, Auth, Storage)
- **Leaflet + OpenStreetMap** (maps, client-only dynamic import)
- **Recharts** (analytics visualizations)
- **Zod** (request validation)
- **Vercel** (deployment)

## Quick Start for Teammates

```bash
# 1. Clone the repository
git clone <YOUR_GITHUB_REPO_URL>
cd placepulse

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env.local
# Ask Member 4 (Platform) for the shared Supabase dev credentials

# 4. Create your feature branch (see docs/MODULE_OWNERSHIP.md)
git checkout -b feat/<your-module>

# 5. Start the development server
npm run dev
```

Open `http://localhost:3000` (and verify `http://localhost:3000/api/health`).

### Windows PowerShell Note
If `npm` is blocked by PowerShell execution policy, use `npm.cmd` and `npx.cmd` instead.

## Database Setup (Member 4 / Shared Supabase)

1. Create a Supabase project.
2. Run `supabase/migrations/0001_initial_schema.sql` in the SQL Editor (or via Supabase CLI).
3. Run `supabase/seed.sql` to load clearly labeled **demo** data for Goa (`is_demo = true`).
4. Create Storage buckets: `incident-photos`, `task-evidence`, `place-media`.
5. Add the Supabase URL, anon key, and server-only service role key to `.env.local` (and Vercel project env vars).

## Team Documentation (Read First)

- [`AGENTS.md`](./AGENTS.md) — Universal instructions for every AI coding agent
- [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md) — Team progress & blocker tracker
- [`docs/PROJECT_RULES.md`](./docs/PROJECT_RULES.md) — Stack, security, naming & git rules
- [`docs/MODULE_OWNERSHIP.md`](./docs/MODULE_OWNERSHIP.md) — Ownership boundaries for all 4 developers
- [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md) — 12-table PostgreSQL schema & RLS summary
- [`docs/API_CONTRACTS.md`](./docs/API_CONTRACTS.md) — Shared response envelope & endpoint contracts
- [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md) — Design tokens, typography & shared components

## Verification Commands

```bash
npm run lint
npm run typecheck
npm run build
```
