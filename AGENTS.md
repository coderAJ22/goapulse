# AGENTS.md — Universal Instructions for AI Coding Agents

This file applies to **every** AI coding agent, copilot, or assistant working in the **PlacePulse** repository (Claude, ChatGPT/Codex, Gemini, Cursor, Windsurf, Copilot, etc.).

## 1. Read Before You Write

Before proposing or writing any code, read these documents in order:

1. `docs/PROJECT_RULES.md` — stack, conventions, security rules, and branching rules.
2. `docs/MODULE_OWNERSHIP.md` — which folders and endpoints you are allowed to edit.
3. `docs/DATABASE_SCHEMA.md` — the single shared PostgreSQL/Supabase schema.
4. `docs/API_CONTRACTS.md` — required request/response envelopes and endpoints.
5. `docs/DESIGN_SYSTEM.md` — visual tokens, spacing, typography, and UX boundaries.
6. `DEVELOPMENT_STATUS.md` — current progress, blockers, and integration state.

## 2. Hard Rules (Never Violate)

- **One repository, one app**: Never create a second Next.js app, monorepo, or standalone repo.
- **Respect module ownership**: Only edit files inside your assigned member's boundary listed in `docs/MODULE_OWNERSHIP.md`. Do **not** overwrite or refactor another member's files.
- **Do not change shared architecture independently**: Changes to `types/`, `lib/supabase/`, `supabase/migrations/`, `app/layout.tsx`, `app/globals.css`, `components/shared/`, `package.json`, or `docs/API_CONTRACTS.md` require team coordination (Member 4 owns Platform & Backend).
- **Follow API contracts and database schemas**: Always return the standard `{ success, data, message }` envelope using helpers in `lib/utils/api-response.ts`. Never invent incompatible field names or ad-hoc tables.
- **Reuse shared components and types**: Import from `@/components/shared/...` and `@/types/...` instead of duplicating UI primitives or TypeScript interfaces.
- **Separate math from prose**: Keep deterministic pressure scoring (`lib/intelligence/`) strictly separate from LLM-generated explanations.
- **Label demo data honestly**: Never present simulated or seeded data as real-time government or sensor data. Always preserve `source`, `confidence`, `is_demo`, and timestamp labels.
- **Protect secrets**: Never commit `.env*` files (except `.env.example`), API keys, service role keys, or hardcoded credentials. Never import `lib/supabase/admin.ts` into Client Components.
- **Keep dependencies minimal**: Do not install new npm packages without clear need and team notice (avoid overengineering during a 36-hour hackathon).

## 3. Workflow & Quality Bar

1. Confirm you are working on the member's feature branch (never push directly to `main`).
2. Make minimal, scoped edits strictly for the assigned task.
3. Before reporting completion, run:
   - `npm run lint`
   - `npm run typecheck`
   - `npm run build` (when routes, server code, or config change)
4. Never fabricate test output — report the exact command results, including any warnings or blockers.

## 4. Required Completion Report

Every time you finish a task, clearly report:

- **Modified / created files** (exact paths)
- **APIs added or changed** (method, path, contract compliance)
- **Dependencies added** (or explicitly `None`)
- **Database migrations / seed changes** (or explicitly `None`)
- **Verification run** (`lint`, `typecheck`, `build` status)
- **Unfinished work / blockers / handoffs** for other team members
