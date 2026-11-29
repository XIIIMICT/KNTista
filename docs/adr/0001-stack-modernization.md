# ADR-0001: Stack modernization (2026-11-29)

**Status:** Accepted (maintainer decision, 2026-11-29). Implementation is split
across workstreams; this ADR records the chosen target, not a claim that every
item is already merged.

## Context

`AUDIT.md` found a working modular monolith with a broken auth schema, no
migrations, no tests, a failing frontend lint job and a React Router scaffold
on the frontend. The stack itself was judged adequate (audit §0 and §2), so the
decision was to modernize within the same ecosystem rather than replace it.

## Decision

- **Backend:** NestJS **12.6.x** on `@nestjs/platform-node` (`NodeAdapter`),
  first-party `@nestjs/authentication` + `@nestjs/authorization` (bearer JWT,
  no sessions), `@nestjs/throttler` + `helmet`, Prisma **7.10.1** with
  `@prisma/adapter-pg`, PostgreSQL **17**, TypeScript **5.9.3**. The switch
  away from Better Auth is recorded separately in ADR-0004.
- **Frontend:** Next.js **16.4.6** App Router, React 19.3.1, ArcUI (uiarc.dev)
  as the component system, TypeScript **7.0.2**.
- **Toolchain:** Bun **1.4.4** workspaces [`back`, `front`] with one `bun.lock`;
  `oxlint` + `oxfmt` replace ESLint + Prettier; `bun test` + Playwright for
  tests; **prek** replaces husky + lint-staged.
- **API contract:** one in-process OpenAPI export generating
  `front/src/shared/api/generated/openapi.d.ts`, checked for freshness in CI.
- **Quality:** a single CI entry point with an aggregate `CI required` job and
  separate report-only nightly audits.
- **Scope boundaries:** monitoring is out of scope (ADR-0002); the Telegram
  workspace is removed (ADR-0003); first-party auth replaces the older auth
  library (ADR-0004); `AUDIT.md` stays historical and unchanged.

### Why TypeScript is split: 5.9.3 (back) vs 7.0.2 (front)

Nest 12 and its decorator/CLI toolchain declare peer ranges that do not yet
include TypeScript 7, while the Next 16 / React 19 frontend uses TS 7.0.2.
Forcing one version would either break Nest peer resolution or hold the
frontend back. The split is deliberate, pinned in each workspace's
`package.json`, and must not be "aligned" without checking `bun.lock` and the
actual peer ranges.

## Alternatives considered

- Stay on Nest 11 / Prisma 6 / React Router 7: rejected — it preserves the
  audit's broken auth scaffold and mixed HeroUI v2 + Tailwind v4 setup.
- Migrate to microservices: rejected — the audit judged a modular monolith
  sufficient for one trade-union office; no load evidence justifies it.
- Keep ESLint/Prettier and husky/lint-staged: rejected — oxlint/oxfmt are
  already present in both workspaces and prek gives one hook model with
  staged-files/commit and whole-tree/CI checks.
- One TypeScript version everywhere: rejected for the peer-range reason above.

## Consequences

- `bun install` is the only dependency operation; `bunx`, never `npx`.
- Generated Prisma client and generated OpenAPI declarations are gitignored /
  committed respectively: client generated locally, declaration committed and
  freshness-checked.
- Route, schema and auth fixes from `AUDIT.md` remain separate implementation
  tasks; this ADR does not mark them as done.
- No SLO/error-budget target is adopted; the audit's numbers are assumptions.
- Branch protection (`CI required`) is configured in GitHub settings, not by
  this repository.
