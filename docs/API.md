# API contract

Canonical home for endpoints, error envelope and OpenAPI freshness. Backend
implementation notes live in `back/AGENTS.md`; architecture in
`docs/ARCHITECTURE.md`. **Status (2026-11-29):** target contract after the
`/api/v1` modernization. Verify the running app before claiming a route works;
the historical audit found inconsistent addressing and no global prefix.

## Base addressing

- Global Nest prefix **`/api/v1`** with URI versioning covers first-party
  routes, including auth. The legacy `/api/auth/*` routes are gone (ADR-0004);
  Swagger is mounted under `/docs` and must be protected or proxied in
  production.
- The browser calls its own origin; Next proxies server-side and converts the
  HttpOnly `kntista_access_token` cookie into
  `Authorization: Bearer <accessToken>`. There are no session cookies.
- JSON except the report endpoint, which returns a `.docx` file with an
  explicit `Content-Disposition` and downloadable, non-empty body.

## Transport and protection

- Adapter: `@nestjs/platform-node` `NodeAdapter` (not Express), so there is no
  Express session or `bodyParser: false` workaround (`docs/ARCHITECTURE.md`).
- `helmet()` on every response; CORS allowlist from `CORS_ORIGINS` with
  `credentials: true` for the same-origin Next proxy only.
- `@nestjs/throttler`: 100 requests per 60 s globally, 5 per 60 s on
  `POST /auth/sign-in`; the tracker keys on user id when authenticated and on
  IP otherwise.

## Endpoints (target map)

| Group | Route (under `/api/v1`) | Notes |
|---|---|---|
| Auth (under `/api/v1`) | `POST /auth/sign-up` → `201 {id, email, role}`, `POST /auth/sign-in` → `200 {accessToken, expiresIn}`, `GET /auth/me` (Bearer) → `{id, email, role}` | First-party bearer JWT; sign-up/sign-in public (sign-in 5/min), `me` and all business routes require a token |
| Modules | `GET /modules`, `GET /modules/event-stats`, `POST /modules/new`, `PUT /modules/:id`, `PUT /modules` (reorder), `DELETE /modules/:id`, `DELETE /modules/unused` | Declare static `unused` **before** `:id` (AUDIT N-01) |
| Event types | same CRUD as modules without reordering | `isDeleted` soft delete |
| Responsible persons | same CRUD as modules without reordering | `isDeleted` soft delete |
| Locations | `GET /locations`, `GET /locations/event-stats`, `POST /locations/new`, `PUT /locations/:id`, `DELETE /locations/:id`, `DELETE /locations/unused` | unique `(name, isOffline)`; lookup uses both fields |
| Events | `GET /events` (range), `POST /events/new`, `PUT /events/:id`, `DELETE /events` (batch by ids) | date predicates use interval intersection; pagination TODO |
| Reports | `GET /reports/:year/:month` | `.docx` stream; month name from a fixed reference date |
| Health | `/health` (unversioned liveness), `/api/v1/health` | Both implemented; Compose/ CI use `/health`. Readiness (`/ready`) is TODO and is not claimed. |

## Error envelope

One Nest exception filter maps all failures to:

```json
{
  "code": "stable_machine_readable_code",
  "message": "Сообщение для пользователя на русском языке",
  "requestId": "<opaque id>"
}
```

Rules: `code` is stable and machine-readable; `message` is Russian and safe to
show; `requestId` correlates with server logs. Prisma `P2002`/`P2003`/`P2025`
become 409/400/404 as appropriate. No stack trace, SQL, file path, Prisma
payload or user input is echoed. Validation errors (Joi) are 400 with Russian
details; unauthenticated 401, forbidden 403, not found 404, conflict 409,
payload too large 413. Never `InternalServerErrorException(e)` with the raw
error object (AUDIT §6.2 S-06).

`JoiPipe` is configured with `allowUnknown: false` in `app.module.ts` (verify
after upgrades); regardless, never spread a request body into a Prisma
`create`/`update` (AUDIT §4).

## OpenAPI → TypeScript contract

1. `bun run --cwd back openapi:export` emits the document **in-process** from
   the Nest app (no running server, no database).
2. `just openapi` runs that export and then
   `bun run --cwd front gen:openapi` to write
   `front/src/shared/api/generated/openapi.d.ts`.
3. CI runs `gen:openapi --check` (fails if the committed declaration is stale).
   Regenerate with `just openapi`; **never hand-edit the generated file**.

The generated types are compile-time only: no runtime validation and no client
SDK. Runtime validation stays in Joi on the backend; a frontend adapter must
not replace it with a `as SomeDto` cast. Exact Swagger plugin/metadata state is
a workstream TODO (AUDIT §2).
