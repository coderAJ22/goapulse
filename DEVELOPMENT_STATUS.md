# PlacePulse — Development Status Tracker

Update your own section whenever you complete a meaningful milestone, open a PR, or hit a blocker. Do not edit another member's rows without telling them.

**Last updated:** 2026-12-27 (Foundation established)


> **2026-12-29: Supabase was replaced by a local database.** `lib/supabase/` is now `lib/db/`, `supabase/` is now `database/`, and `auth.supabase` is now `auth.db`. Setup and demo accounts are in `README.md`. Supabase tasks and blockers listed below no longer apply.
>
> Follow-ups: photos for the 10 new places (Member 1); fit the Command map to all 8 zones, since the outermost markers are cropped (Member 3).

---

## Foundation Checklist

- [x] Next.js (App Router) + TypeScript + Tailwind CSS v4 scaffold
- [x] shadcn/ui configuration (`components.json`) and minimal shared UI primitives
- [x] Supabase client/server/middleware/admin wrappers (env-guarded placeholders)
- [x] Initial 12-table SQL migration (`database/migrations/0001_initial_schema.sql`)
- [x] Clearly labeled Goa demo seed (`database/seed.sql`)
- [x] Explainable pressure-score engine starter (`lib/intelligence/pressure-engine.ts`)
- [x] Team documentation (`AGENTS.md`, `docs/*`)
- [x] GitHub remote connected and foundation pushed to `main` (`https://github.com/coderAJ22/placepulse`)
- [ ] Shared Supabase project created & migration + seed applied
- [ ] Vercel project connected for preview & production deployments

---

## Member 1 — Explore

- **Assigned Module:** Tourist-facing experience (`/explore`, discovery, maps, destination pages, itinerary, issue reporting)
- **Current Branch:** `feat/explore`
- **Completed Tasks:**
  - Landing page (`app/page.tsx`) with hero, featured Goa destinations, interactive map preview, zone condition highlights, how-it-works, and module links *(note: Member 4 to review shared `app/page.tsx` on merge)*
  - Explore directory (`app/explore/page.tsx`) with search, category/zone/calmer-only filters, list/map toggle, and tourist alternative recommendations
  - Place detail pages (`app/explore/places/[id]/page.tsx`) with photo/fallback, pressure panel & factor breakdown, facilities, zone alerts, nearby places, mini-map, save/plan/report actions
  - Dedicated Leaflet + OpenStreetMap map (`app/explore/map/page.tsx`) with layer toggles (places, calmer picks, pressure zones, parking, facilities), custom markers, popups, and legend
  - Trip planner (`app/explore/planner/page.tsx`) + `POST /api/itineraries/generate` (deterministic pressure-aware routing fallback; server-side LLM hook ready) + `GET/POST /api/itineraries` & `PATCH/DELETE /api/itineraries/[id]`
  - Tourist reporting (`app/explore/report/page.tsx`) + `POST /api/reports` & `GET /api/reports/mine` with Zod validation, optional GPS lookup, local photo preview, and graceful demo preview when Supabase/auth is unavailable
  - My Trips & Saved Places (`app/explore/trips/page.tsx`) showing browser-local saved places, saved itineraries (cloud + local), and report status + `incident_updates` timeline
  - Loading, error, and 404 boundaries (`app/explore/loading.tsx`, `app/explore/error.tsx`, `app/explore/places/[id]/not-found.tsx`)
  - All 6 local editorial Goa photos in `public/images/explore/` (`baga-beach.jpg`, `calangute-beach.jpg`, `fontainhas.jpg`, `chapora-fort.jpg`, `benaulim-beach.jpg`, `agonda-beach.jpg`)
- **Pending Tasks:**
  - Connect live Supabase Storage upload for `incident-photos` bucket (after Member 4 provisions buckets)
  - Switch `loadExploreDataset()` / `AlternativesPanel` to live Member 2 Intelligence APIs (`GET /api/intelligence/zones`, `GET /api/intelligence/recommendations`) once merged
  - Add optional server-side LLM narrative call inside `POST /api/itineraries/generate` when provider endpoint is chosen
- **Blockers:**
  - Waiting on Member 4: shared Supabase project `.env.local`, Storage buckets (`incident-photos`, `place-media`), Auth login UI + `middleware.ts`, and decision on `saved_places` table vs. `localStorage`
  - Waiting on Member 2: live `/api/intelligence/zones` and `/api/intelligence/recommendations` endpoints (plus confirmation on `/api/intelligence/overview`)
  - Waiting on Member 3: Command triage + `incident_updates` write flow so tourist reports show real verified resolutions in My Trips
- **APIs Completed:** `GET/POST /api/itineraries`, `PATCH/DELETE /api/itineraries/[id]`, `POST /api/itineraries/generate`, `POST /api/reports`, `GET /api/reports/mine`
- **Integration Status:** Ready for live integration (running on clearly labeled Goa demo fixtures aligned 1:1 with `database/seed.sql`)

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
- **Current Branch:** `feature/platform`
- **Completed Tasks:**
  - Shared foundation, types, API response helper, health endpoint (`/api/health`), initial 12-table migration (`0001_initial_schema.sql`)
  - Expanded idempotent Goa demo seed (`database/seed.sql`) with 11 facilities, 24 time-series `pressure_snapshots`, 7 `incidents`, 7 `incident_updates`, 4 `tasks`, 1 verified `task_evidence`, and `places.image_url` paths
  - Security hardening migration (`database/migrations/0002_security_hardening.sql`) preventing profile role/assignment self-escalation, hardening incident inserts (`reporter_id = auth.uid()`, `status = 'reported'`, `is_demo = false`), and restricting field workers to safe task status transitions
  - Storage buckets & RLS migration (`database/migrations/0003_storage_buckets.sql`) for `incident-photos` (private, 5 MB), `task-evidence` (private, 10 MB), and `place-media` (public, 5 MB)
  - Shared backend utilities: `lib/supabase/env.ts`, `lib/supabase/storage.ts`, `lib/utils/validation.ts`, `lib/supabase/auth.ts` (`requireAuth`, `requireRole`), `lib/utils/incident-duplicates.ts`
  - Auth & session protection: updated `lib/supabase/middleware.ts` to protect `/command` and `/field` when Supabase is configured, added `/login` (`app/login/page.tsx`, `components/shared/login-form.tsx`), `/auth/callback`, `GET /api/auth/me`, `POST /api/auth/signout`, `PATCH /api/auth/profile`
  - Core discovery APIs: `GET /api/destinations`, `GET /api/destinations/[slug]`, `GET /api/destinations/[slug]/zones`, `GET /api/places`, `GET /api/places/[id]`
  - Deployment config: `vercel.json` and security headers in `next.config.ts`
  - Demo role provisioning SQL guide (`supabase/DEMO_ROLES.md`, zero secrets)
  - Zero-dependency unit tests (`npm test` -> `tests/pressure-engine.test.ts`, `tests/incident-duplicates.test.ts`, `tests/platform-utils.test.ts`)
- **Pending Tasks:**
  - Create shared Supabase project, apply migrations `0001`–`0003` + `seed.sql`, and create the 3 demo Auth accounts (`tourist`, `authority`, `field_worker`)
  - Populate `.env.local` locally and environment variables in Vercel
  - Connect Vercel project for preview & production deployments
  - Coordinate PR integration with `feat/explore`, `demo/intelligence`, and `feature/command`
- **Blockers:**
  - Waiting on live Supabase project credentials (`.env.local`) for E2E database, storage, and RBAC verification
- **APIs Completed:** `GET /api/health`, `GET /api/auth/me`, `POST /api/auth/signout`, `PATCH /api/auth/profile`, `GET /api/destinations`, `GET /api/destinations/[slug]`, `GET /api/destinations/[slug]/zones`, `GET /api/places`, `GET /api/places/[id]`
- **Integration Status:** Platform infrastructure complete locally; awaiting live Supabase & Vercel credentials
