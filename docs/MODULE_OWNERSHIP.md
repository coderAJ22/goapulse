# PlacePulse — Module Ownership

Four developers will collaborate in this single repository using different AI coding tools. Respect these boundaries so merges stay conflict-free.

---

## Member 1 — Explore (Tourist Experience)
- **Branch:** `feat/explore`
- **Scope:**
  - Tourist discovery flow, destination overview, place details
  - Interactive Leaflet + OpenStreetMap explorer map
  - Quieter alternative recommendations (consumed from Intelligence APIs)
  - Saved itinerary builder
  - Tourist issue/incident reporting form
- **Owned Paths:**
  - `app/explore/**`
  - `components/explore/**`
  - `app/api/itineraries/**` (coordinate DB writes with Member 4)
  - `app/api/reports/**` (coordinate DB writes with Member 4)
- **Must Not Edit Without Coordination:** `app/command/**`, `app/field/**`, `lib/intelligence/**`, `supabase/migrations/**`, `types/**`

---

## Member 2 — Intelligence (Destination Flow Engine)
- **Branch:** `feat/intelligence`
- **Scope:**
  - Deterministic, explainable pressure scoring engine (`0–100`)
  - Zone-level pressure analysis & ranking
  - Alternative destination & operational priority recommendation rules
  - Optional AI-assisted incident classification & prose summaries (kept strictly separate from numeric scores)
  - Intervention impact evaluation logic
- **Owned Paths:**
  - `lib/intelligence/**`
  - `app/api/intelligence/**`
  - `app/api/analytics/**` (coordinate chart shape with Member 3)
  - `types/intelligence.ts` (notify team before breaking changes)
- **Must Not Edit Without Coordination:** `app/explore/**`, `app/command/**`, `app/field/**`, `components/shared/**`, `supabase/migrations/**`

---

## Member 3 — Command & Field (Operations)
- **Branch:** `feat/command-field`
- **Scope:**
  - PlacePulse Command authority dashboard (KPIs, zone map, Recharts trends)
  - Incident triage & status timeline UI
  - Task creation, assignment, and tracking
  - PlacePulse Field mobile-first worker interface
  - Completion evidence upload & authority verification workflow
- **Owned Paths:**
  - `app/command/**`
  - `app/field/**`
  - `components/command/**`
  - `components/field/**`
  - `app/api/incidents/**`
  - `app/api/tasks/**`
  - `app/api/evidence/**`
- **Must Not Edit Without Coordination:** `app/explore/**`, `lib/intelligence/**`, `lib/supabase/**`, `supabase/migrations/**`

---

## Member 4 — Platform & Backend (Shared Foundation)
- **Branch:** `feat/platform`
- **Scope:**
  - Shared repository foundation, config, dependencies, and Vercel deployment
  - Supabase project setup, Auth flows, root `middleware.ts`, Storage buckets, RLS policies
  - Database migrations (`0002+`) & demo seed maintenance
  - Common types (`types/api.ts`, `types/database.ts`), shared UI (`components/shared/**`), core destination/place APIs
  - Cross-module integration & pre-demo QA
- **Owned Paths:**
  - `lib/supabase/**`
  - `lib/utils/**`
  - `supabase/**`
  - `types/api.ts`, `types/database.ts`, `types/index.ts`
  - `components/shared/**`
  - `app/layout.tsx`, `app/globals.css`, `app/page.tsx`
  - `app/api/health/**`, `app/api/auth/**`, `app/api/destinations/**`, `app/api/places/**`
  - Root configs (`package.json`, `next.config.ts`, `tsconfig.json`, `components.json`, `.env.example`, `docs/*`)

---

## Shared Change Rule

If your task genuinely requires touching a file owned by another member:
1. Ask the owner in team chat first.
2. Keep the change minimal and clearly documented in your PR / commit message.
3. Update `DEVELOPMENT_STATUS.md` if an API contract or shared type changed.
