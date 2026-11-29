# Testing

Canonical home for the component-to-test map, status vocabulary and commands.
Toolchain conventions and CI job names live in `docs/WORKFLOW.md`; hot-path
notes in `back/AGENTS.md` and `front/AGENTS.md`. `AUDIT.md` is historical.

## Status vocabulary

| Label | Meaning |
|---|---|
| **Covered** | A named test exists in the repository and is discovered by the runner |
| **Recorded** | A historical run is documented; it is not re-run here and may be stale |
| **Drilled (local)** | A controlled local drill ran on disposable resources, not target hardware |
| **TODO** | Deferred or owned by another workstream; must not be claimed as passed |
| **Assumption** | Unverified target/claim; confirm against code before using it |

`AUDIT.md` (2026-11-29) recorded **zero tests** in the repository and a failing
frontend lint job. Tests are a separate workstream; named tests now exist in the
tree and the statuses below reflect that inventory, not a CI result. Nothing
becomes **Covered** until a named test file exists and is discovered by
`bun test` or Playwright. A green local run is never evidence of CI or branch
protection.

## 1. Component-to-test map (target inventory)

### Backend (`bun test`, Bun 1.4.4)

| Component | Test home | Status |
|---|---|---|
| `event-date.utils.ts` — `isEventActiveInCurrentMonth`, `isEventWithinRange` | `back/src/activity/event-date.utils.test.ts` | **Covered** |
| `ReportsService` — month names in `ru-RU`, fresh `PizZip`, deleted-module fallback, participant magic values | `back/src/activity/reports.service.test.ts` | **Covered** |
| `BaseService` / `BaseController` — soft vs hard delete, ordering route, `allowUnknown` rejection | `back/src/activity/base.service.test.ts`, `controllers.integration.test.ts` | **Covered** |
| `app.config.ts` — 32-byte `JWT_SECRET` when auth is on, no secret when `AUTH_ENABLED=false` | `back/src/app.config.test.ts` | **Covered** |
| `AdminPolicy` — only `ADMIN` may mutate, `USER`/null denied | `back/src/auth/policies.test.ts` | **Covered** |
| `CredentialsService` — duplicate email 409, wrong password and unknown email indistinguishable | `back/src/auth/credentials.service.test.ts` | **Covered** |
| Auth HTTP flow — sign-in → Bearer `me` → protected read/mutation, 401, 5/min sign-in throttle, helmet headers | Live backend on 2026-11-29 with seeded admin; sign-up endpoint itself was NOT exercised | **Recorded** (manual) |
| Exception filter — stable Russian envelope, Prisma codes, no leaked internals | `back/src/activity/controllers.integration.test.ts` | **Covered** |
| Prisma migrations — deploy from empty DB | `prisma migrate deploy` applied to local Postgres 17 on 2026-11-29; drift test still TODO | **Recorded** |
| Joi DTOs — `participantsCount` integer/range, string length limits, unknown fields | `back/src/activity/dto/validation.test.ts` | **Covered** |

### Frontend (`bun test` + happy-dom)

| Component | Test home | Status |
|---|---|---|
| API client / generated contract — cookie forwarded, typed response, error handling | `__tests__/` next to the client | TODO |
| Auth flow — HttpOnly `kntista_access_token` cookie, Bearer proxy, sign-in validation, redirect, role-based hiding | `__tests__/` | TODO |
| Data region states — skeleton / empty / inline error / success | component `__tests__/` | TODO |
| ArcUI composition — one primary button, semantic tokens, reduced-motion branch | component `__tests__/` + manual review | TODO |

### Browser smoke (Playwright, needs a running stack)

`front/e2e/` with a deterministic `smoke` project, Chromium, `workers: 1`,
`E2E_BASE_URL` selecting the origin. Playwright does **not** read `.env`:
export `E2E_BASE_URL` (CI uses `http://127.0.0.1:15000`) and
`E2E_TEST_PASSWORD` (CI generates it per run) before invoking the suite.
Discovery is guarded by `front/e2e/check-smoke-discovery.mjs`, so a renamed or
missing spec fails CI instead of silently shrinking the suite.

Implemented on 2026-11-29: `health.spec.ts` (frontend health JSON) and
`smoke.spec.ts` (localized root surface, sign-in form). Status: **Covered** for
those three checks. Still **TODO**: authenticated CRUD, event range list,
`.docx` download, and the 390/768/1024/1440px matrix. Probe files
(`*-probe*`, `probe/`) are excluded from discovery and Git.

## 2. Commands

From the repository root (toolchain: `bun` / `bunx`, `docker`, `just`, `rg`):

```sh
# Backend: check forms (CI-equivalent)
bun run --cwd back lint:check
bun run --cwd back format:check
bun run --cwd back typecheck
bun run --cwd back test
bun run --cwd back test:coverage

# Frontend: check forms (CI-equivalent)
bun run --cwd front lint:check
bun run --cwd front format:check
bun run --cwd front typecheck          # includes next typegen
bun run --cwd front test
bun run --cwd front test:coverage

# Contract freshness
just openapi
git diff --exit-code -- front/src/shared/api/generated/openapi.d.ts

# Browser smoke (running dev/prod stack required)
just dev
bun run --cwd front test:e2e
```

`lint` / `format` without `:check` apply fixes and are for local work only.
Coverage thresholds are **TODO** (audit recommendation ≥70% business logic,
not an enforced gate). Integration tests must use a disposable database; never
point a test at a production or shared development instance.

## 3. e2e contract

- The stack must be prepared (schema deployed, dev seed, backend reachable)
  before Playwright runs; the suite never starts infrastructure itself.
- A missing login control or access-token cookie is a **failure**, never a
  silent skip. CI boots the backend with `AUTH_ENABLED=false`, so the suite
  probes an open business route to detect that mode rather than assuming a
  token exists (`front/AGENTS.md`).
- Tests assert visible Russian labels and a real downloaded `.docx`, not just
  HTTP 200. Screenshots/probes are debug artifacts and are not committed.
- CI runs the same project against an isolated stack; local and CI discovery
  must come from one committed Playwright config.
- Screen-reader verification is not claimed; ArcUI keyboard focus and the
  responsive width checks are the agreed manual/automated coverage.
