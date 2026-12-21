# Kavin Health OS

**A private personal-health workspace for the web and Android.** Track food, movement, sleep, workouts, habits and goals; see where each measurement came from; and get careful answers based on records that actually exist.

> **Honest build status:** Phase 1 is an actively tested local-first foundation. The web app and native Android APK build, with working local workflows and clearly labelled demo data. Cloud multi-device sync, hosted authentication, production Supabase persistence, Vercel deployment and verified Realme Watch S2 ingestion are **not yet connected**. Do not use this build as a secure hosted health-record system yet.

## In this README

- [What works now](#what-works-now)
- [Current limitations](#current-limitations--privacy)
- [Architecture](#architecture)
- [Run the web app](#run-the-web-app)
- [Build and install Android](#build-and-install-android)
- [Health Connect and Realme verification](#health-connect-and-realme-watch-s2-verification)
- [Food, workouts and coaching](#food-workouts-and-coaching)
- [Tests](#tests)
- [Free-tier deployment plan](#free-tier-plan)
- [Database and privacy](#database-and-privacy)
- [Environment variables](#environment-variables)
- [Roadmap](#roadmap)

## What works now

### Use the public Android build

After the Android workflow finishes for a version tag, download the debug APK from [GitHub Releases](https://github.com/ambigapathikavin/Personal_health_agent/releases/latest). On Android, open the APK and approve installation from that source if Android asks. This is a sideloaded debug build, not a Play Store release. Review the code and release notes before installing software from a public repository.

The web app currently runs locally; it is **not** deployed as a public multi-user website. Its SQLite database and export route are not safe for public hosting with personal health data.

### Web app (`apps/web`)

- Responsive, dark, mobile-first dashboard with desktop sidebar and mobile bottom navigation.
- Daily steps, calories, sleep, water, heart-rate chart, 7-day steps and 30-day activity trend.
- Transparent readiness signal that excludes missing data and is labelled **not medical**.
- Local food catalog covering South Indian, Tamil Nadu, Indian and common international foods.
- Portion-based meal logging, custom foods/recipes and water servings.
- Manual health and sleep logging with range validation.
- Rule-based workout plan based on goal, equipment, time and recent workload; interactive timed player and history.
- Habit check-ins and editable, pausable goals.
- Local deterministic health coach; demo/personal data is labelled and missing data is not fabricated.
- Local JSON export, delete-all-logs flow and separate demo reset.
- PWA manifest and worker that caches only public static icons/manifest, **never health records or API responses**.
- SQLite database stored in the local `.data` directory for development.

### Native Android app (`apps/android`)

- Kotlin, Jetpack Compose and a standalone native interface (not a browser wrapper).
- Today, Food, Move and Coach screens; manually logged quick actions persist in app-local preferences.
- Health Connect availability and per-record permission diagnostics for steps, distance, active/total calories, heart rate, resting heart rate, sleep, exercise, SpO₂ and weight.
- Displays Health Connect record-origin package names when records are present, so a phone source cannot be mistaken for realme Link.
- Uses WorkManager for periodic background availability/permission checks.

### Supabase foundation (`supabase/migrations`)

- Initial PostgreSQL schema for profiles, device connections, provenance-aware health records, sleep, meals, nutrition, workouts, goals, habits, AI messages, sync logs and preferences.
- Owner-scoped Row Level Security (RLS) policies in the migration.
- **Not wired into the current web or Android data path.** A migration file is not evidence of a deployed or tested database.

## Current limitations & privacy

This repo is public. **Never commit a real name with health values, `.env` files, Supabase secrets, API keys, signing keys, exported health backups or private records.**

- The first-run sample profile and the seeded records are demo fixtures. They are not Kavin’s actual health measurements. Starting a personal workspace clears them.
- Web persistence currently uses local SQLite; the Android app keeps simple manual counters locally. They do not sync between devices.
- No login, account deletion at the provider, server-side database, cloud backup or multi-user isolation is active in the running app.
- Health Connect diagnostics have not been run on the iQOO Neo 10R with realme Link and a Watch S2. No automatic wearable connection is claimed.
- The AI Coach is a local deterministic rules engine, not a model API. No health records are sent to an AI service.
- The Android worker currently checks availability/permissions; it does **not** upload records. Background health ingestion and deletion sync are not complete.
- Food nutrition values are estimates. Cooking methods, brands and portions vary. Do not use them as clinical nutrition advice.
- The project is for personal wellness tracking, not diagnosis, treatment, medication, emergency or medical-device use.
- The web app’s local export endpoint has no authentication because local authentication is not wired yet. **Do not expose this build publicly with personal health records.**
- Vercel Hobby’s filesystem is ephemeral. The current SQLite backend must not be treated as durable when hosted.

## Architecture

```text
Realme Watch S2
    ↓ (only if realme Link actually publishes the record)
realme Link → Android Health Connect
                    ↓ permission-based reads
Kotlin + Jetpack Compose app
    ├─ Health Connect diagnostics and source package attribution
    ├─ local-only manual logging
    └─ WorkManager checks

Next.js + TypeScript PWA
    └─ local SQLite (development only; not durable hosting)

Prepared, not yet connected:
Supabase Auth + PostgreSQL + per-user RLS
Vercel web hosting
Android → authenticated ingestion API → Supabase
```

Source/provenance is a first-class requirement: type, units, timestamps, source application/package and record/device metadata must travel with a measurement. Unsupported or unobserved data must remain unknown.

## Run the web app

Requirements: Node.js 22.13+ (Node 24 is fine), npm and Git.

From the repository root:

```powershell
cd apps/web
npm ci
npm run dev
```

Open `http://localhost:3000`. The database is created under `apps/web/.data/health.db`. Its contents are ignored by Git.

Production-mode local check:

```powershell
npm run build
npm run start
```

To use another database location in PowerShell:

```powershell
$env:HEALTH_DB_PATH = "C:\Users\Kavin\AppData\Local\Temp\kavin-health.db"
npm run dev
```

The first visit opens onboarding. Demo numbers are intentionally not prefilled as personal measurements. Saving your profile clears demo records and starts a personal local workspace.

## Build and install Android

Requirements: JDK 21, Android SDK Platform 36 and Android Build Tools 36.0.0. The Gradle wrapper is included.

From the repository root:

```powershell
cd apps/android
.\gradlew.bat assembleDebug
```

APK output:

```text
apps/android/app/build/outputs/apk/debug/app-debug.apk
```

Install on a connected device (enable USB debugging and authorise this computer on the phone first):

```powershell
.\gradlew.bat installDebug
```

Or install the APK from the phone using Android’s normal package installer. Android 9 (API 28) or later is the current minimum. The debug APK is signed with a development key and is not a Play Store release.

No phone/emulator is attached in the development environment, so Android UI behaviour and actual Health Connect data cannot be claimed as device-tested until a device is connected.

## Health Connect and Realme Watch S2 verification

On the iQOO Neo 10R:

1. Pair the Watch S2 in the official realme Link app and allow it to sync.
2. Confirm that Health Connect is installed/available and that the watch has recent records in realme Link.
3. Open Kavin Health → **More** (top-right sync icon) → **Review permissions**. Grant only the types you want to test.
4. Review each metric independently. The diagnostic reads a bounded time range and shows record counts plus source package names when available.
5. A package named realme Link is evidence that records attributed to that app reached Health Connect. A phone/system package, another health app or no records does **not** prove watch export.
6. Repeat the test after a realme Link sync; record metric, timestamp, source package, permission result and count. Verify one metric at a time.

Expected current status: **not verified** until this physical-device test is run. Documentation that Link displays a metric is not evidence that it exports that metric to Health Connect.

## Food, workouts and coaching

- Food and nutrition values are reference estimates, not laboratory values. Portions are multipliers over one catalog serving.
- Personal food preferences and allergy strings filter meal suggestions; always check labels for allergens.
- Workouts are rule-based suggestions. Use a comfortable range, modify or stop if movement causes pain, dizziness or unusual breathlessness.
- The readiness score is a transparent lifestyle summary, not a validated medical or performance score.
- The coach reads local records and replies deterministically. It does not send records to a provider and cannot diagnose, prescribe or edit health records.

## Tests

Web:

```powershell
cd apps/web
npm run typecheck
npm test
npm run lint
npm run build
```

Android:

```powershell
cd apps/android
.\gradlew.bat testDebugUnitTest
.\gradlew.bat assembleDebug
```

Current automated web tests cover nutrition scaling and allergy/diet filters, workout constraints/recovery selection, and suppressing readiness/insights when data is insufficient.

## Free-tier plan

The source code, local development, Android APK build, local SQLite, GitHub repository and this deterministic coach require no paid account.

Later hosted services have free tiers subject to change and capacity/usage limits:

- Supabase Free: intended Postgres/Auth/Storage target, after the app is wired and RLS is tested.
- Vercel Hobby: intended personal web hosting target; current SQLite must first be replaced with durable Supabase storage.
- Free model tiers: optional future adapter, only with explicit consent. Free quotas/models may change; no paid fallback should be automatic.
- Android APK: distribute/install directly without paid Play Console registration.
- GitHub Actions: optional scheduled reports within the free allowance.
- GitHub Actions + Releases: public CI and downloadable Android debug APKs for tagged versions.

No paid plan, billing-enabled fallback or custom paid domain is required. Hosting/account eligibility and provider policies must be checked at deployment time. The app cannot be safely deployed with personal records until persistent storage, authentication and isolation are implemented and tested.

## Database and privacy

- Web local schema/migration: `apps/web/src/lib/db.ts`.
- Supabase initial RLS schema: `supabase/migrations/20261221170000_initial_health_os.sql`.
- JSON export: Settings → Export and delete, or `GET /api/export`.
- Export files contain personal information; keep them private.
- No Supabase service-role key or provider token belongs in frontend code or the public repository.
- `apps/web/.data`, `.env*`, local Android signing material, logs and backups must stay untracked.
- The Supabase migration enables owner-only RLS policies. It has not yet been applied to a live project or integration-tested.

## Environment variables

Copy `.env.example` to `apps/web/.env.local` only when needed. The current local build requires no API key.

Supabase placeholders are provided for the next integration phase. Never put a service-role key in `NEXT_PUBLIC_*` or mobile APK configuration. A shipped APK is inspectable; it may only contain a user-scoped publishable key, never a service key.

## Roadmap

| Phase | Status |
|---|---|
| 1 — Web + native Android foundation, design system, local logging, demo data, core analytics and tests | Implemented locally; web build, lint, typecheck, 14 unit tests, 16 browser checks and Android debug build pass |
| 2 — Supabase Auth, persisted cloud sync and RLS integration tests | Pending; migration exists, app is not connected |
| 3 — Health Connect provenance-aware ingestion, pagination, deletes and device verification | Diagnostic UI exists; ingestion/upload and Watch S2 verification pending |
| 4 — Nutrition database integrations, barcode/photo estimation with confirmation | Local catalog/logging works; external API/barcode/photo work pending |
| 5 — Expanded workout library, programming and native workout timers | Basic rule-based web/mobile sessions exist; full parity/history pending |
| 6 — Optional consent-based model adapter and advanced analytics/reports | Local deterministic coach exists; hosted model/agent adapters pending |
| 7 — Security review, durable free-tier deployment, signed release APK and recovery test | Pending; Android debug APK can be distributed through GitHub Releases |

## License

This project is licensed under the [MIT License](LICENSE). Health guidance and fitness/nutrition references remain non-medical and are provided as-is.
