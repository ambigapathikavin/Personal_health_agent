# Kavin Life OS target architecture

**Status:** target, not a claim about current production wiring  
**Product decisions locked:** Web + Android; Hermes orchestrator; Supabase/PostgreSQL source of truth; premium dark health-tech UI; private single-user initial usage.

## Target

```text
Realme Watch S2
  └─ realme Link, only to the extent it actually exports data
       └─ Android Health Connect (user-granted record permissions)
            └─ Android companion: read, provenance, incremental sync
                 └─ authenticated ingestion API ──────────────┐
                                                              │
Next.js web ── Supabase Auth ── narrowly scoped data API ─────┤
                                                              ▼
                                                   Supabase PostgreSQL
                                                   one owner-scoped source
                                                              │
                                       server-only Hermes adapter
                                      ├─ read-only health tools
                                      ├─ proposal tools, approval required
                                      └─ persisted conversations/context
                                                              │
                            Hermes Agent (loopback/private network; never public unauthenticated)
```

## Boundaries and invariants

- **Supabase is the shared source of truth.** Web and Android must use the same authenticated user identity and owner-scoped records. Local stores are caches/offline queues only after an explicit sync design exists.
- **Auth and RLS are mandatory before hosting real records.** Every request derives the user from a verified auth session; never trust a client-supplied `user_id`. Validate ownership in server code and in PostgreSQL RLS.
- **Hermes is not given SQL or service-role access.** The app's server-side adapter exposes a small allowlist of validated tools. Reads return bounded, summarized data. Mutations create proposals; applying one requires explicit authenticated user approval and revalidation.
- **Hermes is private.** Keep it on loopback/private networking or an authenticated tunnel. The web client must call the app backend, never Hermes directly. Store provider/API credentials only in server-side secret storage.
- **Data provenance is required.** Keep metric, unit, observed time, source app/package/device, import cursor/external ID, estimate/demo status and sync status. Missing data stays missing.
- **Wearable support is evidence-based.** A Health Connect permission is not proof of Watch S2 support. Verify each record type with realme Link and record origin on the iQOO Neo 10R.
- **Proposals are separate from facts.** AI-generated meal/workout/schedule/goal suggestions are drafts until the user accepts them.
- **Initial deployment stays private.** No shared public service with real health data until authentication, RLS, durable storage, secret management and security tests pass.

## Existing-repository mapping

| Current area | Target role |
| --- | --- |
| `apps/web` | Next.js command center and authenticated server-side data/AI API |
| `apps/android` | Compose companion, Health Connect permissions/reads, notification and sync client |
| `supabase/migrations` | PostgreSQL schema evolution; reviewed and tested migrations |
| `apps/web/src/lib/data.ts` and SQLite | Current local-only implementation; later replaced behind an explicit repository interface |
| `apps/web/src/lib/coach.ts` | Current deterministic fallback/local coach; not Hermes |
| `apps/web/src/components/charts.tsx` | Existing Recharts charts; keep initially, revisit ECharts only with a specific product need |
| `docs/` | Audit, threat model, integration contract, operational runbooks and milestone status |

## Integration contracts to implement in later phases

### Authenticated app backend

- Verify Supabase JWT server-side and obtain the subject from the verified token.
- Read/write only records belonging to that subject; RLS remains a second enforcement layer.
- Apply request schemas, bounded time ranges, pagination and rate limits.
- Keep service-role credentials out of browser and Android clients. Prefer user-scoped access or narrowly scoped Edge Functions.

### Hermes adapter (Phase 4)

- Hide Hermes transport behind an app-owned interface such as `healthAssistant.respond(...)`, `healthAssistant.health()`, and `healthAssistant.propose(...)`.
- Determine the installed/supported Hermes server protocol before coding transport. Version observed locally: 0.22.5. The installed CLI documents a JSON-RPC/WebSocket backend server; a public or OpenAI-compatible chat route has not been verified.
- Authenticate requests from the app backend to a private Hermes endpoint; enforce timeout, limited retry, request/response size, cancellation, correlation IDs and safe error mapping.
- Use Hermes reusable skills as procedural instructions, not as a replacement for server-side authorization.
- Hermes v0.22.5 CLI supports skills and MCP management locally; app integration must still use a documented server protocol and must not assume MCP or skill files automatically become app APIs.
- Persist conversation records in Supabase with RLS. Minimize health context sent to Hermes and avoid persistent model memory unless separately approved.
- Expose named tools only: read-only summary/history tools and proposal-only write tools. Never expose arbitrary SQL.
- Stream only if the verified Hermes protocol supports it safely; otherwise use bounded request/response.
- When Hermes is unavailable, give a clear unavailable state and optionally route to the existing local deterministic coach without implying model-backed answers.

### Android Health Connect (Phase 5)

- Request only needed record permissions at runtime, with a user-visible rationale.
- Read bounded time windows and use Health Connect change tokens where available for incremental sync.
- Deduplicate using origin + record ID/hash; handle token expiry/full resync and revoked permissions.
- Use WorkManager constraints/backoff for background work, while keeping user-visible foreground sync.
- Upload through an authenticated ingestion endpoint; never place Supabase service-role secrets in the APK.
- Report metric-by-metric permission, observed source, last record time, last successful sync and errors.

## Deployment and secret policy

- Vercel for the web server only after auth and durable Supabase integration are complete.
- Supabase URL and public anon key may be client configuration only alongside strict RLS; service-role and Hermes credentials remain server-only.
- Keep Hermes private behind an authenticated backend-to-Hermes connector; never open its listener publicly without auth.
- Android release signing keys and production API credentials are secret-managed and excluded from Git.
