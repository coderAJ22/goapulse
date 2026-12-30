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
- **PGlite** (PostgreSQL running inside the app; data stays in `.data/`)
- **Leaflet + OpenStreetMap** (maps, client-only dynamic import)
- **Recharts** (analytics visualizations)
- **Zod** (request validation)

## Quick Start for Teammates

```bash
# 1. Clone the repository
git clone <YOUR_GITHUB_REPO_URL>
cd placepulse

# 2. Install dependencies
npm install

# 3. Optional settings (the defaults work without this file)
cp .env.example .env.local

# 4. Create your feature branch (see docs/MODULE_OWNERSHIP.md)
git checkout -b feat/<your-module>

# 5. Start the development server
npm run dev
```

Open `http://localhost:3000` (and verify `http://localhost:3000/api/health`).

### Windows PowerShell Note
If `npm` is blocked by PowerShell execution policy, use `npm.cmd` and `npx.cmd` instead.

## Local Database

There is nothing to install or configure. The first request creates the database in `.data/`, which takes about 10 seconds, and fills it with demo data: `database/seed.sql` plus the generated Goa dataset.

| Account | Role |
| --- | --- |
| `tourist@placepulse.local` | tourist |
| `authority@placepulse.local` | authority (Command) |
| `admin@placepulse.local` | admin (Admin portal) |
| `field@placepulse.local`, `field2@placepulse.local` | field worker (Field) |

The password for all five is `placepulse-demo`. Set `DEMO_PASSWORD` in `.env.local` before the first start to change it.

- **Start again with fresh data:** stop the app, then run `npm run db:reset -- --yes`. This deletes everything saved in `.data/`.
- **One app at a time:** a second app or script using the same `.data/` folder is refused.
- **Each laptop has its own data.** To share one demo, run the app on one laptop and open its network address on the others. Anyone on that network can then reach it.
- **Not for Vercel:** serverless hosting does not keep local files, so accounts and reports would be lost.

## Team Documentation (Read First)

- [`AGENTS.md`](./AGENTS.md) — Universal instructions for every AI coding agent
- [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md) — Team progress & blocker tracker
- [`docs/PROJECT_RULES.md`](./docs/PROJECT_RULES.md) — Stack, security, naming & git rules
- [`docs/MODULE_OWNERSHIP.md`](./docs/MODULE_OWNERSHIP.md) — Ownership boundaries for all 4 developers
- [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md) — PostgreSQL schema & RLS summary
- [`docs/API_CONTRACTS.md`](./docs/API_CONTRACTS.md) — Shared response envelope & endpoint contracts
- [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md) — Design tokens, typography & shared components

## Verification Commands

```bash
npm run lint
npm run typecheck
npm run build
```
