# PlacePulse — Development Status Tracker

Update your own section whenever you complete a meaningful milestone, open a PR, or hit a blocker. Do not edit another member's rows without telling them.

**Last updated:** 2026-12-27 (Foundation established)

---

## Foundation Checklist

- [x] Next.js (App Router) + TypeScript + Tailwind CSS v4 scaffold
- [x] shadcn/ui configuration (`components.json`) and minimal shared UI primitives
- [x] Supabase client/server/middleware/admin wrappers (env-guarded placeholders)
- [x] Initial 12-table SQL migration (`supabase/migrations/0001_initial_schema.sql`)
- [x] Clearly labeled Goa demo seed (`supabase/seed.sql`)
- [x] Explainable pressure-score engine starter (`lib/intelligence/pressure-engine.ts`)
- [x] Team documentation (`AGENTS.md`, `docs/*`)
- [x] GitHub remote connected and foundation pushed to `main` (`https://github.com/coderAJ22/placepulse`)
- [ ] Shared Supabase project created & migration + seed applied
- [ ] Vercel project connected for preview & production deployments

---

## Member 1 — Explore

- **Assigned Module:** Tourist-facing experience (`/explore`, discovery, maps, destination pages, itinerary, issue reporting)
- **Current Branch:** `feat/explore` *(not yet created)*
- **Completed Tasks:**
  - Route shell placeholder ready at `app/explore/page.tsx`
- **Pending Tasks:**
  - Destination overview & place discovery cards
  - Leaflet + OpenStreetMap interactive destination map
  - Place detail view with pressure level, source badge, and quieter alternatives
  - Saved itinerary builder
  - Tourist issue/incident reporting form
- **Blockers:**
  - Waiting on shared Supabase project credentials & `/api/destinations`, `/api/places` endpoints (Member 4)
- **APIs Completed:** None yet
- **Integration Status:** Not started

---

## Member 2 — Intelligence

- **Assigned Module:** Destination Flow Intelligence Engine (`lib/intelligence/*`, pressure scoring, zone analysis, recommendations, incident classification)
- **Current Branch:** `demo/intelligence` (for demo and review; not merged to `main`)
- **Completed Tasks:**
  - Zone ranking with trend, freshness, confidence and factor breakdown, using the existing 40/25/20/15 formula
  - Calmer alternatives and visit timing for tourists; operational priorities for authorities
  - Rule-based incident classification, duplicate hints and priority (no AI calls)
  - Pressure trends and before/after task comparison, with a no-causation caveat
  - Open-Meteo weather advisory shown beside the score, never part of it
  - Short-term outlook and visitor redirect simulator, with a public page at `/intelligence`
  - Demo refresh tool and walkthrough (`lib/intelligence/README.md`)
  - Unit tests in `tests/intelligence.test.ts`
- **Pending Tasks:**
  - Test staff endpoints over HTTP with a signed-in authority account
  - `/api/analytics/overview` (shared with Member 3; `/api/intelligence/overview` returns similar staff figures)
- **Blockers / Requests:**
  - Member 4: add `GET /api/intelligence/overview`, `/pressure/[zoneId]`, `/outlook` and `/redirect` to `docs/API_CONTRACTS.md`
  - Member 4: shared Supabase project and demo role accounts
  - Member 4: add `/intelligence` to the shared navigation if the team wants it there
- **APIs Completed:** `/api/intelligence/zones`, `/overview`, `/pressure`, `/pressure/[zoneId]`, `/outlook`, `/redirect`, `/recommendations`, `/classify-incident`; `/api/analytics/pressure-trends`, `/interventions`
- **Integration Status:** Ready for Explore and Command to connect

---

## Member 3 — Command & Field

- **Assigned Module:** Authority dashboard (`/command`), incident management, task assignment, field-worker interface (`/field`), evidence verification
- **Current Branch:** `feat/command-field` *(not yet created)*
- **Completed Tasks:**
  - Route shell placeholders ready at `app/command/page.tsx` and `app/field/page.tsx`
- **Pending Tasks:**
  - Command overview KPIs & Recharts pressure/trend charts
  - Zone map & incident triage table
  - Task creation & assignment workflow
  - Mobile-first Field worker task queue & status updates
  - Evidence upload form & authority verification flow
- **Blockers:**
  - Waiting on Supabase Storage bucket (`task-evidence`, `incident-photos`) and auth role setup (Member 4)
- **APIs Completed:** None yet
- **Integration Status:** Not started

---

## Member 4 — Platform & Backend

- **Assigned Module:** Shared infrastructure, Supabase, auth, DB migrations, security/RLS, common types, core CRUD APIs, deployment, integration
- **Current Branch:** `feat/platform-gaps`
- **Completed Tasks:**
  - Shared foundation, types, API response helper, health endpoint (`/api/health`), initial SQL migration
  - Expanded idempotent Goa demo seed (`supabase/seed.sql`) with 11 facilities, 24 time-series `pressure_snapshots` (6/zone incl. post-intervention drop), 7 `incidents` (incl. near-duplicate Baga waste pair), 7 `incident_updates`, 4 `tasks`, 1 verified `task_evidence`, and `places.image_url` paths
  - Advisory duplicate-incident matcher (`lib/utils/incident-duplicates.ts`) — zero schema change
  - Shared server-side auth & RBAC guards (`lib/supabase/auth.ts`: `requireAuth()`, `requireRole()`) returning `503`/`401`/`403`
  - Root `middleware.ts` wired to `lib/supabase/middleware.ts`, plus `GET /api/auth/me` and `POST /api/auth/signout`
  - Demo role provisioning SQL guide (`supabase/DEMO_ROLES.md`, zero secrets)
  - Zero-dependency unit tests using Node 24 built-in `node:test` (`npm test` -> `tests/pressure-engine.test.ts`, `tests/incident-duplicates.test.ts`)
- **Pending Tasks:**
  - Provision shared Supabase project, apply `0001_initial_schema.sql` + updated `seed.sql`, and create Storage buckets (`incident-photos`, `task-evidence`, `place-media`)
  - Add minimal `/login` UI and create the 3 demo Auth accounts (`tourist`, `authority`, `field_worker`)
  - Core CRUD APIs (`/api/destinations`, `/api/places`)
  - Vercel deployment & environment variables setup
  - Final integration & QA pass (pair merge with `feat/explore`)
- **Blockers:**
  - Waiting on Supabase project credentials (`.env.local`) for live E2E RBAC testing
- **APIs Completed:** `GET /api/health`, `GET /api/auth/me`, `POST /api/auth/signout`
- **Integration Status:** Gap-fix foundation ready for Members 2 & 3
