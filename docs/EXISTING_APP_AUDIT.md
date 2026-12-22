# Existing application audit

**Audit date:** 2026-12-22  
**Repository inspected:** `C:\Users\Kavin\Personal_Health` (`main`, `f4d17e3`)  
**Important location note:** the requested D-drive project was not present in the active workspace; this audit covers the actual C-drive checkout only.

## Repository shape

```text
apps/
  web/        Next.js App Router + TypeScript + React
  android/    Kotlin + Jetpack Compose Android application
supabase/
  migrations/ PostgreSQL schema and RLS migration (not deployed here)
.github/workflows/
  android.yml, web-ci.yml
docs/         product and architecture documentation
```

The repository is already a small two-app monorepo. A larger package/workspace move is not needed for Phase 1 and should not precede a working vertical slice.

## Current implementation

| Area | Observed state |
| --- | --- |
| Web framework | Next.js 16 App Router, TypeScript, React 19, Tailwind CSS 4 present. Most UI currently uses hand-written CSS and components. |
| Web routes | Overview, activity, health, sleep, nutrition, workouts, habits, analytics, coach, onboarding, settings, export API. |
| Persistence | Web uses server-only Node SQLite under `apps/web/.data`; one local profile, no hosted identity or multi-user isolation. |
| Android | Native Compose screens for Today, Food, Move, Coach and More/diagnostics. Basic manual counters persist in app-local preferences. |
| Health Connect | Manifest permissions, availability/permission diagnostics and bounded record-origin checks exist. WorkManager currently checks availability/permissions; it does not sync records to a backend. Realme Watch S2 export is unverified on the target phone. |
| Supabase | `supabase/migrations/20261221170000_initial_health_os.sql` defines a substantial PostgreSQL model and owner-scoped RLS. There is no active Supabase client, URL/key configuration, deployed project verification, or data path wired to it. |
| Authentication | No web or Android account sign-in. SQLite has a single profile row. Do not host this database-backed app with personal data as-is. |
| API/actions | Next.js server actions validate local writes with Zod and update SQLite. `/api/export` is local-only and unauthenticated. |
| Charts | Recharts is installed and used; ECharts is not installed. ECharts remains the locked target. The Phase 1 visual pass temporarily retains Recharts to avoid coupling a visual refresh to a chart-engine migration; this is not final stack compliance. |
| AI | `apps/web/src/lib/coach.ts` is a local deterministic, rule-based coach using local records. It is not Hermes/model-backed. No personal records are sent to an AI provider. |
| Existing UI | Shared app shell, dashboard, charts, forms, nutrition/workout/habit components, accessibility focus styles and responsive mobile navigation. Web and Android currently use independent local data stores. |
| Dependencies | `framer-motion` is installed but not currently the primary web motion system. `shadcn/ui` and Supabase client libraries are not installed. |
| Quality checks | Existing scripts cover web typecheck, lint, Vitest, Playwright route/behavior checks and Next production build; Android Gradle debug build is available. |

## Runtime and integration findings

- Local web data is deliberately separate from the prepared Supabase schema.
- The current SQLite deployment path is not durable on Vercel; no production Vercel/Supabase configuration was found in the active project.
- No app-facing Hermes integration or Hermes-owned application skill files were found in this repository.
- Hermes Agent **v0.22.5** is installed locally. `hermes status` reported Google AI Studio as the selected provider, the Hermes messaging gateway stopped, and no platforms configured. The installed `hermes serve --help` describes a headless JSON-RPC/WebSocket backend server with loopback default (`127.0.0.1:9119`); it does not establish that an authenticated, supported app-facing HTTP chat API is available. Do not expose it or put its credentials in browser/mobile code. Confirm protocol, auth, session and stream semantics before implementing an adapter.
- The installed CLI also exposes Hermes skill management and MCP connection management; that proves local product capabilities, not that the app can safely or directly invoke them over a documented remote API.
- The local Hermes status output is environment-specific; this document intentionally does not include credentials or private config.

## What is incomplete or unverified

1. Shared authenticated Supabase data path and verified owner RLS.
2. Web and Android sign-in, profile ownership, token lifecycle and logout.
3. Safe migration/offline strategy from SQLite and Android preferences to shared storage.
4. Hermes adapter protocol/auth/streaming, bounded tools, approval flow and persisted conversations.
5. Real Health Connect record import, incremental cursors, deduplication, retries and server ingestion.
6. Realme Link → Health Connect availability per metric on the iQOO Neo 10R + Watch S2.
7. Schedule/task persistence and cross-device completion/rescheduling.
8. Device-level Android permission and UI tests; there is no connected target device in the inspected environment.
9. Public hosted operation: security review, auth, durable DB, rate limiting, secret management and deployment verification.

## Phase 1 smallest safe changes

- Keep the existing repository and local-first data path intact.
- Apply the locked premium dark visual system to the existing web and Android surfaces; avoid a framework, database or chart-engine rewrite.
- Make My Day the product language/navigation while truthfully presenting only records already available; label rule-based suggestions as local and estimates as estimates.
- Add the requested audit, architecture, roadmap and milestone status documents.
- Verify all web routes and responsive layout, run existing automated checks, build Android, and show the running web app locally.

No Phase 2 cloud/AI/Health Connect sync should be implied by a Phase 1 visual milestone.
