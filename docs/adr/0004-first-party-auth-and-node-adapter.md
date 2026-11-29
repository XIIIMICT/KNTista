# ADR-0004: First-party NestJS auth and NodeAdapter (2026-11-29)

**Status:** Accepted (maintainer decision, user approval 2026-11-29). Code-level
completion is a workstream state to verify against the tree; this ADR records
the chosen target, not a claim that every runtime check has passed.

## Context

ADR-0001 modernized the stack but left the backend on a third-party auth
library (Better Auth) and the Express platform adapter. During the 2026-11-29
work the official NestJS agent skills were consulted for authentication and
authorization. They recommended the first-party packages
`@nestjs/authentication` and `@nestjs/authorization` together with
`@nestjs/platform-node` (`NodeAdapter`) instead of a community auth wrapper on
Express. The user approved that recommendation on 2026-11-29.

The historical audit (`AUDIT.md` §5.1) had already found the old auth schema
broken: session rows could not be created, roles were declared but not
enforced, and two Prisma pools were in use. A bearer-only internal API has no
need for session or account tables.

## Decision

- Replace Better Auth with first-party **`@nestjs/authentication`** and
  **`@nestjs/authorization`**: bearer JWT only (HS256, 15-minute access tokens,
  issuer `kntista`, audience `kntista-web`), no refresh tokens, no session
  store.
- Bootstrap with **`new NodeAdapter()`** from `@nestjs/platform-node`; do not
  reintroduce `@nestjs/platform-express` or Express-specific session and body
  parser middleware.
- Own the identity table in the application. `User` becomes
  `{ id, email, name?, passwordHash, emailVerified, role USER|ADMIN, createdAt,
  updatedAt }`; the `Session`, `Account` and `Verification` models are removed
  by a committed migration, never by editing an applied migration.
- Configuration changes with the stack: drop `BETTER_AUTH_SECRET`,
  `BETTER_AUTH_URL` and `BETTER_AUTH_TRUSTED_ORIGINS`; add `JWT_SECRET`
  (≥32 bytes for HS256), `CORS_ORIGINS`, `SEED_ADMIN_EMAIL` and
  `SEED_ADMIN_PASSWORD`. `JWT_SECRET` is required only when `AUTH_ENABLED=true`;
  the auth-disabled mode is for hermetic CI stands, never production.
- Add `@nestjs/throttler` (100/min global, 5/min sign-in, per user when signed
  in and per IP otherwise) and `helmet()` to `main.ts`.
- Authorization is deny-by-default: reads use `@Can.Anyone()`, mutations
  `@Can(AdminPolicy, "manage")`, and `@Public()` is limited to sign-up,
  sign-in and health. The frontend keeps the access token in an HttpOnly
  `kntista_access_token` cookie and its Next proxy attaches the Bearer header.
- Endpoint surface: `POST /api/v1/auth/sign-up`, `POST /api/v1/auth/sign-in`,
  `GET /api/v1/auth/me`; the legacy `/api/auth/*` routes are removed.

## Alternatives considered

- Keep Better Auth and repair its schema: rejected — the official NestJS agent
  skills recommend the first-party packages; the audit's session/role defects
  would still need custom wiring, and the app only needs bearer tokens.
- Keep the Express adapter: rejected — the first-party auth setup pairs with
  `@nestjs/platform-node`, and Express session/parser middleware is unnecessary
  for a stateless API.
- Keep session cookies sent directly to Nest: rejected — the browser talks only
  to its own Next origin; the HttpOnly cookie stays at the proxy boundary.

## Consequences

- No session, account or verification tables: JWTs are stateless. The
  `JwtBearerProvider` reloads the user from `UsersRepository` on every request,
  so role changes and deletions take effect immediately.
- A short or padded `JWT_SECRET` silently changes the signing key; generate it
  with `openssl rand -base64 32` and keep it out of the repository.
- Routes without a policy decorator are denied. New endpoints must choose
  `@Can.Anyone()`, `@Can(AdminPolicy, "manage")` or `@Public()` deliberately.
- CI (`ci.yaml`, `nightly.yaml`, `infra/compose.ci.yaml`) runs with
  `AUTH_ENABLED=false` and no secret; business routes are open on that isolated
  stand only.
- Generated OpenAPI declarations and the frontend contract must be regenerated
  after the endpoint change (`just openapi`); never hand-edit `openapi.d.ts`.
- Runtime checks (login → data → `.docx`, cookie-to-Bearer proxy, and
  deny-by-default on every route) are **not** asserted as passed here. They
  remain **Assumption** until a named test or a manual drill confirms them
  (`docs/TESTING.md`). No monitoring artifacts are part of this decision
  (ADR-0002).
