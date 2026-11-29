# Architecture

Canonical system description for KNTista. Hot-path landmines live in
`back/AGENTS.md` and `front/AGENTS.md`; endpoint details in `docs/API.md`;
process in `docs/WORKFLOW.md`. **Status note (2026-11-29):** this describes the
modernization target. Where the code still matches the historical audit
(`AUDIT.md`), the item is marked TODO / Assumption — verify the tree before
claiming behavior.

## Components

```mermaid
graph TD
    U[User · Russian UI] -->|HTTPS| F[Next.js 16 App Router + ArcUI]
    F -->|same-origin, kntista_access_token cookie| P[Next server proxy / auth routes]
    P -->|/api/v1/* + Authorization: Bearer| B[NestJS 12 API · NodeAdapter]
    B --> H[helmet + CORS allowlist + throttler]
    B --> G[Authentication guard → Authorization guard]
    G --> A[First-party @nestjs/authentication / @nestjs/authorization]
    B --> M[Modules / Events / References services]
    B --> R[Reports service]
    A --> Urepo[UsersRepository]
    M --> PR[Prisma 7.10 client / adapter-pg]
    Urepo --> PR
    PR --> DB[(PostgreSQL 17)]
    R --> T[report-template.docx + docxtemplater / PizZip]
    F --> TPL[Downloaded .docx report]
```

Monitoring is **not** part of this diagram: it is out of scope by user decision
2026-11-29 (ADR-0002). Do not add dashboards, exporters or alert paths here.

## Request flow

1. Browser renders a server-first Next 16 page (ArcUI components, Russian
   strings). Protected data is fetched through the app's own origin, where the
   HttpOnly `kntista_access_token` cookie travels with the same-origin request.
2. Next routes `/api/v1/*` to the NestJS backend; the server proxy turns that
   cookie into `Authorization: Bearer <accessToken>`. The first-party
   authentication guard resolves the user (reloaded from `UsersRepository` on
   every request) before the authorization guard checks the route policy. No
   unauthenticated business fetch is valid when `AUTH_ENABLED=true` — the
   audit's original `home.tsx` did exactly that and received 401.
3. Nest runs on `@nestjs/platform-node` (`NodeAdapter`, not Express) with
   `helmet()`, a CORS allowlist and `@nestjs/throttler`; it validates input with
   Joi, applies the global prefix `/api/v1`, maps errors through one exception
   filter, and delegates to a service.
4. Services use one generated Prisma client with the `pg` driver adapter. Query
   predicates (including `isDeleted`) belong in Prisma `where`, not in JS
   filters over whole tables.
5. Reports are rendered from a template with a **fresh** `PizZip` per request;
   the resulting `.docx` is streamed back to the browser.

## Data model (Prisma, PostgreSQL 17)

| Model | Role | Invariants / landmines |
|---|---|---|
| `User` | app-owned email/password identity, display name, role | fields: `id`, `email` (unique), optional `name`, `passwordHash` (only `UsersRepository` reads it), `emailVerified`, `role USER\|ADMIN` default `USER`, `createdAt`, `updatedAt`; no `Session`/`Account`/`Verification` and no `tgId` (ADR-0003, ADR-0004) |
| `Module` | numbered reference book | `number` SmallInt needs a uniqueness guarantee; `isDeleted` soft delete |
| `EventType`, `ResponsiblePerson` | reference books | unique names, `isDeleted` soft delete |
| `Location` | place of an event | unique `(name, isOffline)`; lookup must use both fields |
| `Event` | event with `startDates[]`, optional `endDate` | FK indexes required; date math must use interval intersection; audit fields TODO; no soft delete (inconsistent with references) |

Schema changes are migrations only (`docs/RUNBOOKS.md`). Generated client under
`back/generated/prisma/` is gitignored; regenerate with `db:gen`.

## API map (target — full contract in `docs/API.md`)

| Area | Routes |
|---|---|
| Modules | search, event stats, create, update, reorder, delete by id, delete unused |
| Event types / responsible persons | the same CRUD without reordering |
| Locations | CRUD + event stats |
| Events | range list, create, update, batch delete |
| Reports | `GET /reports/:year/:month` → `.docx` |
| Auth | `POST /api/v1/auth/sign-up`, `POST /api/v1/auth/sign-in`, `GET /api/v1/auth/me` (Bearer JWT; legacy `/api/auth/*` removed) |
| Health / docs | health/readiness TODO; Swagger under `/docs` (protect in production) |

Route declaration order matters: a parameterized `DELETE /:id` declared before
`DELETE /unused` swallows the latter (AUDIT N-01).

## Authentication

- First-party `@nestjs/authentication` + `@nestjs/authorization`: bearer JWT
  (HS256, 15-minute access tokens, issuer `kntista`, audience `kntista-web`, no
  refresh tokens). `JwtBearerProvider.validate` reloads the user on every
  request, so role changes and deletions apply immediately. One shared Prisma
  client (two pools were historical defect DB-07).
- Deny-by-default authorization: reads use `@Can.Anyone()`, mutations
  `@Can(AdminPolicy, "manage")`; `@Public()` is limited to sign-up/sign-in and
  health. The `USER`/`ADMIN` enum alone grants nothing (AUDIT §5.1c historical).
- `JWT_SECRET` (≥32 bytes for HS256) and `CORS_ORIGINS` are required when
  `AUTH_ENABLED=true`. With `AUTH_ENABLED=false` the auth modules are not
  mounted and business routes are open — a CI-only mode, never production.
- `helmet()`, an explicit CORS allowlist with `credentials: true` for the
  same-origin Next proxy, and `@nestjs/throttler` (100/min global, 5/min
  sign-in with `Retry-After-SignIn` header; per user when authenticated, per IP otherwise). Swagger at `/docs`
  must not be an unauthenticated backdoor in production.
- Stable error envelope in Russian, request id, no exception or Prisma details
  exposed to the client (`docs/API.md`).
- Frontend hides controls by role for UX only; the backend is the authority.
  The browser's cookie and the proxy flow are described in `front/AGENTS.md`.

## Deployment topology (no monitoring)

```
Browser ── HTTPS ── reverse proxy (operator-owned)
                        │
        ┌───────────────┴────────────────┐
        │ compose network                │
        │  front (Next 16)  :3000-ish    │
        │  back  (Nest 12)  PORT=3000    │
        │  postgres:17      internal     │
        └────────────────────────────────┘
```

- `compose.yaml` has `dev` / `prod` profiles; `just dev` uses `--watch`,
  `just prod` starts the production services. Host port publication and TLS
  termination belong to the operator's reverse proxy; verify the actual port
  mapping in `compose.yaml` before documenting a host URL.
- `.env` at the root is the single configuration source; containers reach
  PostgreSQL by service name, host-side scripts via `.env`.
- Migrations and seed are explicit deployment steps, never container startup
  side effects (`docs/RUNBOOKS.md`).
- Backups are the operator's responsibility; no backup sidecar is asserted.
- Telegram workspace and its `tgId` field are removed (ADR-0003).

## Explicitly not claimed

- No SLO, error-budget owner, read/write ratio or p99 numbers: these are open
  questions in `AUDIT.md` §11 and remain **Assumption**.
- No monitoring stack, dashboards, alert rules or log pipeline: out of scope
  (ADR-0002).
- No claim that CI, branch protection or nightly runs are active — see
  `docs/WORKFLOW.md`.
- The auth-switch runtime checks (login → data → `.docx`, cookie-to-Bearer
  proxy, deny-by-default on every route) were **not** verified by hand in this
  change. Treat them as **Assumption** until a named test or a manual drill
  confirms them (`docs/TESTING.md`).
