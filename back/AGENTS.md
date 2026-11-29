# back/ — backend agent guide (level 2)

The root `AGENTS.md` is the entry point. This file owns **backend-wide** facts.
Durable detail lives in `docs/ARCHITECTURE.md`, `docs/API.md`,
`docs/RUNBOOKS.md`, `docs/TESTING.md`, `docs/adr/`. `AUDIT.md` is the historical
2026-11-29 audit (defect IDs below refer to it); it is never edited.

## Stack & commands (from the repo root)

NestJS **12.6.x** on `@nestjs/platform-node` (`NodeAdapter`, not Express) with
first-party `@nestjs/authentication` + `@nestjs/authorization` (bearer JWT, no
sessions), `@nestjs/throttler` + `helmet`, Prisma **7.10.1** via
`@prisma/adapter-pg`, Joi + `nestjs-joi`, `@nestjs/swagger`, `docxtemplater`

- `pizzip`, TypeScript **5.9.3**, Bun 1.4.4.
  The Prisma client is generated to `back/generated/prisma` (gitignored) by
  `db:gen` — never hand-edit generated output.

| What                      | Command                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------- |
| Prepare env               | `cp .env.example .env`; `JWT_SECRET` (≥32 chars) required only when `AUTH_ENABLED=true` |
| Lint / lint check         | `bun run --cwd back lint` · `bun run --cwd back lint:check`                             |
| Format / format check     | `bun run --cwd back format` · `bun run --cwd back format:check`                         |
| Typecheck / tests / build | `bun run --cwd back typecheck` · `test` · `build`                                       |
| Coverage                  | `bun run --cwd back test:coverage`                                                      |
| Generate Prisma client    | `bun run --cwd back db:gen`                                                             |
| Deploy migrations (prod)  | `bun run --cwd back db:migrate` (`prisma migrate deploy`)                               |
| Dev migration / seed      | `bun run --cwd back db:migrate:dev` · `db:seed`                                         |
| Export OpenAPI document   | `bun run --cwd back openapi:export` (then `just openapi`)                               |

`lint` applies `--fix`, `lint:check` does not; CI uses the check forms. Do not
add `--fix` to a CI command.

## Database rules (Prisma agent guide)

Source: https://www.prisma.io/blog/agents-md-for-databases and
https://www.prisma.io/llms.txt. Keep connection strings in environment
variables only, never in source, fixtures or commits.

- For scratch/reproduction work, provision a throwaway database with
  `bunx create-db@latest --json` (project policy: `bunx`, never `npx`). Show the
  user its `claimUrl` and `deletionDate`; use its `connectionString` as
  `DATABASE_URL` for that task only, never overwriting the repo `.env`.
  Our checked-in equivalent for hermetic smoke runs is
  `infra/compose.ci.yaml`: synthetic credentials, loopback ports, no volumes,
  torn down with `down --volumes --remove-orphans`.
- Never run `prisma migrate reset`, drop a schema/table or delete data without
  explicit confirmation. The only exception is a throwaway database created for
  the current task; even there, surface Prisma's guardrail prompt to the user
  instead of setting `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION` yourself.
- Before proposing a migration, apply the full history to a fresh throwaway DB
  and run the tests against it. An empty database cannot prove data-dependent
  cases, so a human still reviews the SQL.
- Prefer `--json` output where a CLI offers it (Prisma 7 `version --json`);
  parse fields rather than scraping terminal formatting.
- Production schema changes are applied ONCE per deploy by the explicit one-off
  job (`just db-migrate` on the host, or `infra/compose.migrate.yaml` with the
  deployed image). Do not run migrations from the app container entrypoint:
  the app runs as `bun` and must never write into `node_modules`.
  The generated client goes to `back/generated/prisma` (see `schema.prisma`),
  not into `node_modules`.

## Module map

- `src/main.ts` — bootstrap with `new NodeAdapter()` (not Express): global
  prefix `/api/v1` with URI versioning, `helmet()`, CORS allowlist, exception
  filter, Swagger, shutdown hooks (verify current code before claiming any of
  them are present).
- `src/app.module.ts`, `src/app.config.ts` — DI graph and env validation; config
  is read **once** through `ConfigService`, never at module load time. Auth
  modules mount only when `AUTH_ENABLED=true`.
- `src/auth/` — first-party auth: `auth.module.ts`, `auth.controller.ts`
  (`POST sign-up`, `POST sign-in` throttled 5/min, `GET me`),
  `jwt-auth.provider.ts` (`JwtBearerProvider` reloads the user each request),
  `credentials.service.ts` + `users.repository.ts` (the only files that see
  `passwordHash`), `policies.ts` (`AdminPolicy.manage`), `user.ts`, `auth.dto.ts`.
- `src/throttling.module.ts` — `@nestjs/throttler`: 100/min global, 5/min
  sign-in; keys on user id when signed in, IP otherwise.
- `src/prisma.service.ts` — `PrismaClient` lifecycle (`$connect`/`$disconnect`).
- `src/seed/` — seed data and idempotent seeder (dev only).
- `src/activity/` — `activity.module.ts`; abstract `base.controller.ts` /
  `base.service.ts` / `base-references.*`; concrete `modules`, `event-types`,
  `responsible-persons`, `locations`, `events`, `reports` controllers/services;
  `event-date.utils.ts`; `dto/*.dto.ts`; `assets/report-template.docx`.
- `src/openapi-export.ts` — in-process schema export consumed by the frontend
  generator (see `docs/API.md`).
- `prisma/schema.prisma`, `prisma/migrations/` — schema and the **only** way to
  change production schema. Generated client and `dist/` are gitignored.

Tests live in `back/tests/` and/or `__tests__/` next to the code
(`docs/TESTING.md` owns the current inventory). No debug files in commits.

## Landmines (from AUDIT.md §4–7; verify a fix before claiming it)

1. **HS256 key must be at least 32 bytes** (`JWT_SECRET`): the conditional Joi
   schema requires it only when `AUTH_ENABLED=true`; generate with
   `openssl rand -base64 32`. Never pad or hash a short key — tokens would be
   signed with a different key. The app owns the `User` table (`id`, `email`,
   optional `name`, `passwordHash`, `emailVerified`, `role USER|ADMIN`,
   `createdAt`, `updatedAt`); the historical `Session`/`Account`/`Verification`
   models are gone (ADR-0004).
2. **Authorization is deny-by-default** (§5.1c historical): the `USER`/`ADMIN`
   enum alone grants nothing. `AuthorizationModule.forRoot()` denies any route
   without a policy decorator: reads use `@Can.Anyone()`, mutations
   `@Can(AdminPolicy, "manage")`; `@Public()` is only for sign-up/sign-in and
   health. Check the decorator before assuming a route is open or protected.
3. **Date math in `event-date.utils.ts`** (§7.1–7.2):
   `isEventActiveInCurrentMonth` must check both bounds
   (`current >= start && (end == null || current <= end)`); the historical
   version forgot the lower bound for future events.
   `isEventWithinRange` must use **interval intersection**
   (`start <= rangeEnd && (end == null || end >= rangeStart)`), otherwise
   multi-month events disappear from intermediate monthly reports. Add a
   regression test for both before changing them.
4. **Report generation** (§7.4): month names must come from a fixed reference
   date (`new Date(2020, month, 1)` with `ru-RU` locale), not from "today" plus
   `setMonth()` (29 Nov overflows into March). Keep one canonical month-name
   list. Build a fresh `PizZip(templateBuffer)` per render — a shared zip is
   mutated by `docxtemplater` and races across requests. Resolve the template
   path explicitly, handle events referencing soft-deleted modules (fallback
   group), and document the magic participant counts (`-1`/`0`) in the DTO.
5. **Soft delete is inconsistent** (§5.3 DB-05, §7.5 B-06): references use
   `isDeleted`, events are hard-deleted. Any query that must exclude deleted
   rows has to do so explicitly, and report grouping must tolerate a deleted
   module. `deleteOne` should report `mode: "soft" | "hard"`, not a misleading
   `isDeleted: false`.
6. **Joi validation still needs review** (§4): `JoiPipe` is configured with
   `allowUnknown: false` in `app.module.ts` (verify after upgrades); never rely
   on a framework default and never spread request bodies into Prisma calls.
   Use `.integer().min(-1).max(32767)` for `participantsCount` (SmallInt), add
   string length limits, and never detect errors by comparing message strings.
7. **One exception filter, no leaked internals** (§4 N-04, §6.2 S-06): map
   Prisma `P2002`/`P2003`/`P2025` centrally to a stable Russian error envelope;
   log the exception server-side, return `{ code, message }` (with a request
   id) to the client. Never `InternalServerErrorException(e)` with a raw error.
8. **Addressing is `/api/v1`** (§4 N-02/N-03): global prefix plus URI
   versioning applies to first-party routes including `/api/v1/auth`; Swagger
   is mounted at `/docs` (protect or proxy in production). No root-level
   duplicates and no legacy `/api/auth/*` routes remain.
9. **Migrations only** (§5.2): `prisma/migrations/` is committed and deployed
   with `prisma migrate deploy`. `prisma db push` stays a **local dev-only**
   tool; it must never be in an entrypoint or a prod job. Rolling back means a
   forward migration or a reviewed restore, not editing an applied migration.
10. **Config must be single-source** (§4 N-07/N-08, §6.2 S-01/S-02):
    `appConfig()` is loaded through `ConfigModule`/`ConfigService`, not called
    twice at import time. The conditional Joi schema makes `JWT_SECRET`
    required only when `AUTH_ENABLED=true`; `CORS_ORIGINS` feeds the allowlist.
    Production must still fail loudly on a missing secret.
11. **HTTP hardening and rate limits** (§4 N-09/N-10, §6.2 S-03/S-04/S-05):
    `helmet()` and `enableCors({ origin: [...], credentials: true })` are set in
    `main.ts`; `credentials: true` is for the same-origin Next proxy, not
    cross-site session cookies. Limits live in `throttling.module.ts` (100/min
    global, 5/min sign-in); extend them to new mutating endpoints rather than
    assuming a framework default.
12. **Prisma/query cost** (§5.3 DB-01–DB-09, §7.3): add indexes on Event FKs
    (`moduleId`, `locationId`, `eventTypeId`, `responsiblePersonId`) — Prisma
    does not create them. `Module.number` needs a uniqueness guarantee;
    events need audit fields (`createdAt`/`updatedAt`) and SQL-side filtering
    or pagination instead of loading the whole archive into memory. `tgId` is
    removed with the Telegram module (ADR-0003); force-seed must never delete
    user data (`SEED_FORCE=true` is dev-only).
13. **Lifecycle** (§4 N-05/N-06/N-11): `enableShutdownHooks()` so `$disconnect()`
    runs on SIGTERM; health/readiness endpoints for Compose; structured logs
    with a request id. CodeQL and CI do not assert any of these yet — check
    `docs/TESTING.md` status before claiming them.
14. **Two TypeScript versions by design:** `back` stays on TS 5.9.3 because
    Nest 12 peer ranges do not yet support TS 7; `front` uses TS 7.0.2. Do not
    "align" them without checking `bun.lock` and peer ranges (ADR-0001).
15. **NodeAdapter, not Express** (ADR-0004): bootstrap uses
    `NestFactory.create(AppModule, new NodeAdapter())`. Do not reintroduce
    `@nestjs/platform-express`, Express session stores or `bodyParser: false`
    middleware; use Nest guards/pipes and the Node request object instead.
16. **Auth-disabled mode is CI-only** (`AUTH_ENABLED=false`): authentication and
    authorization modules are not mounted, so there is no bearer guard, no
    `@CurrentUser` and no token; business routes are open on the throwaway CI
    stand. Never enable this in production. The frontend detects the mode with
    a server-only probe (see `front/AGENTS.md`).

**One home per fact.** Exact endpoint list and error envelope — `docs/API.md`;
schema and request flow — `docs/ARCHITECTURE.md`; migration/backup procedure —
`docs/RUNBOOKS.md`; test inventory and status vocabulary — `docs/TESTING.md`.
Record a newly found landmine here immediately, then move durable detail into
the matching `docs/` file in the same change.
