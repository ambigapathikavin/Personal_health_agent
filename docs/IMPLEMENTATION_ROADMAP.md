# Implementation roadmap

Do not parallelize this into placeholder directories. Each phase ships a tested vertical slice and updates `DEVELOPMENT_STATUS.md`.

## Phase 0 — Audit and architecture lock

**Now:** audit the actual C-drive checkout, document current capabilities and gaps, lock target boundaries, identify smallest Phase 1 change.  
**Acceptance:** audit, target architecture and roadmap docs match inspected code; no claim of deployed Supabase/Hermes/wearable sync.

## Phase 1 — Premium dark My Day (current implementation milestone)

- Re-theme existing web and Android UI: deep charcoal, restrained emerald health signals, violet AI accents, strong hierarchy and accessible responsive layouts.
- Use existing tested controls, charts and local persistence; avoid replacing functional pages.
- ECharts remains the locked target; keeping Recharts for this visual-only pass is temporary and is not final stack compliance.
- Position the home screen/navigation as My Day and present available activity, sleep, nutrition, water, habits and existing local suggestions with clear provenance.
- Keep “AI” messaging truthful: current web coach is deterministic; Hermes is not connected.
- Verify web screenshots/routes/mobile layout, typecheck, lint, unit/e2e tests and production build; verify Android debug build.
- **Completed 2026-12-22:** local preview inspected, 16/16 web e2e checks, 14 web unit tests, typecheck, lint, production build and Android debug build passed. Android unit-test task passed with no test sources present.

## Phase 2 — Shared Supabase database and authentication

- Review/migrate the existing schema; test RLS with at least two isolated users and anonymous access.
- Add Supabase Auth and a server-side repository layer. Only then connect web and Android to one account/backend.
- Design offline queue/import and migration for local SQLite/preferences without deleting local records.
- Add account recovery/logout, deletion/export, audit and privacy controls. Gate any real-record hosting on this phase's security acceptance.
- **In progress:** Supabase magic-link auth, server authorization checks, a single-user deployment allowlist, durable-storage startup gate, and SQLite backup/restore tooling are implemented. `supabase/tests/rls_ownership.test.sql` adds anonymous and cross-user profile isolation checks. The RLS suite is not yet run because Supabase CLI and Docker are unavailable in this environment; the app's health records are still SQLite-backed.

## Phase 3 — Nutrition, workouts and habits on shared records

- Move each module to authenticated records, preserve estimates/provenance, and verify CRUD and calculations.
- Persist habit completion history, workout sessions/exercises, food diary and user-approved plans.
- Test web/Android shared-account synchronization rather than checking page presence alone.

## Phase 4 — Hermes and specialist skills

- Verify private Hermes transport/auth/session/tool/stream behavior for installed v0.22.5 or supported deployment.
- Implement the app-owned adapter and private backend boundary; add connection health, timeouts, bounded retries and graceful fallback.
- Persist conversations/context under RLS. Add read-only data tools and approval-gated proposals; no direct SQL.
- Add reusable skill specs: health analyst, nutrition coach, workout coach, habit coach, sleep analyst, daily planner and weekly report. Test tool permissions and health-safety behavior.

## Phase 5 — Android + Health Connect

- Validate metric availability on the iQOO Neo 10R and Watch S2 through realme Link → Health Connect.
- Implement per-record permissions, bounded/incremental reads, dedupe, background work, authenticated sync, retries and provenance.
- Verify steps, heart rate, sleep, exercise, calories and SpO₂ individually; show unsupported/no-data distinctly.

## Phase 6 — Personal analytics and automation

- Build grounded morning briefings, daily execution/rescheduling and weekly reports from synced records.
- Distinguish actual, estimated and AI-generated fields; require approval for applied AI changes.
- Add notifications/automation only with explicit user controls and privacy boundaries.

## Phase 7 — Security, QA and private production deployment

- Threat-model auth, RLS, Hermes, tool invocation, uploads, logs, exports, backups and Android secrets.
- Test error recovery, concurrency, retention/deletion, migration and device behavior.
- Deploy Vercel + Supabase privately only after durable storage, auth, RLS and all integration tests pass.

## Cross-phase definition of done

- A module is not complete because it renders. Test saved records, calculations, ownership, errors, provenance and cross-device behavior.
- Never invent measurements or treat demo/sample fixtures as personal.
- No unapproved AI-proposed changes are silently applied.
- Update `DEVELOPMENT_STATUS.md` with completed evidence, known gaps and next gate.
