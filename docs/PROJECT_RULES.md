# PlacePulse — Project Rules & Engineering Standards

**Tagline:** Experience the place. Understand the place. Improve the place.  
**Pilot destination:** Goa (multi-destination ready by design).

## 1. Approved Technology Stack

Keep the stack lean for a 36-hour hackathon. Do **not** add overlapping libraries without team approval.

| Layer | Technology | Notes |
| --- | --- | --- |
| Framework | Next.js 15 (App Router) | One application, shared layouts |
| Language | TypeScript (`strict: true`) | No `any` unless unavoidable and commented |
| Styling | Tailwind CSS v4 + CSS variables | Design tokens live in `app/globals.css` |
| UI Primitives | shadcn/ui pattern + Radix Slot + Lucide Icons | Shared primitives in `components/shared/ui/` |
| Backend / DB / Auth / Storage | Supabase (PostgreSQL, Auth, Storage) | `@supabase/ssr` + `@supabase/supabase-js` |
| Maps | Leaflet + OpenStreetMap | Client-only via dynamic import (`ssr: false`) |
| Charts | Recharts | Used primarily in Command & Intelligence views |
| Validation | Zod | Validate API request bodies and query params |
| Hosting | Vercel | Single deployment from `main` |

## 2. Core Architectural Principles

1. **One Repository, One App, One Database, One Design System.**
2. **Destination-agnostic schema**: Every operational table is scoped by `destination_id` and `zone_id`. Never hardcode Goa-specific logic into shared components or APIs.
3. **Explainable intelligence**: The Destination Flow Pressure Score (`0–100`) is computed from transparent, weighted numeric signals in `lib/intelligence/`. Keep numeric scoring strictly separate from AI-generated narrative explanations.
4. **Honest data provenance**: Every snapshot, recommendation, and incident displayed to users must preserve its `source` (`demo`, `manual`, `sensor`, `partner_api`, `computed`), `confidence` (`low`, `medium`, `high`), `is_demo` flag, and timestamp. Never present simulated data as real-time government or sensor data.
5. **Graceful degradation**: When Supabase environment variables are absent, API routes should return `503 SERVICE_UNAVAILABLE` via `apiError()` rather than crashing or pretending to succeed with hidden mock APIs.

## 3. Folder & Naming Conventions

- **Files & folders**: `kebab-case` (e.g., `pressure-engine.ts`, `data-source-badge.tsx`).
- **React components**: `PascalCase` named exports (e.g., `export function StatusBadge()`).
- **Types & interfaces**: `PascalCase` in `types/`.
- **Database tables & columns**: `snake_case`, plural table names (e.g., `pressure_snapshots`).
- **API routes**: RESTful plural nouns under `app/api/` returning `apiSuccess()` or `apiError()`.
- **Path aliases**: Always use `@/` imports (`@/components/...`, `@/lib/...`, `@/types/...`).

## 4. Security & Privacy Rules

- Never commit `.env`, `.env.local`, API keys, or service-role secrets.
- `SUPABASE_SERVICE_ROLE_KEY` may only be read in server-side code via `lib/supabase/admin.ts`.
- Never trust a client-sent `role` or `user_id` for authorization. Derive identity from `supabase.auth.getUser()` and roles from `public.profiles`.
- Enforce Row Level Security (RLS) on every Supabase table (already enabled in `0001_initial_schema.sql`).
- Validate all request payloads with Zod before writing to PostgreSQL.
- Public discovery data (destinations, zones, places, facilities, pressure snapshots, tourist recommendations) is readable anonymously; reporting, itineraries, incident triage, tasks, and evidence require authentication and role checks.

## 5. Git & Branching Rules

- `main` is the protected, deployable branch.
- Each member works on a feature branch:
  - Member 1: `feat/explore` (or `feat/explore-<topic>`)
  - Member 2: `feat/intelligence` (or `feat/intelligence-<topic>`)
  - Member 3: `feat/command-field` (or `feat/command-<topic>`, `feat/field-<topic>`)
  - Member 4: `feat/platform` (or `feat/platform-<topic>`)
- Before merging into `main`:
  1. Pull latest `main` and resolve conflicts in your branch.
  2. Run `npm run lint`, `npm run typecheck`, and `npm run build`.
  3. Update your section of `DEVELOPMENT_STATUS.md`.
  4. Never force-push `main`.

## 6. Map Usage Rule (Leaflet + SSR)

Leaflet reads `window` on import. Always load map components via `next/dynamic` with `{ ssr: false }` inside a `"use client"` component. Use OpenStreetMap tiles with proper attribution (`© OpenStreetMap contributors`).
