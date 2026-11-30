# AGENTS.md — KNTista (level 1: repository entry point)

Read this, then **only the guide for the area you are touching**. Each fact has
one canonical home: hot-path landmines live in the per-area `AGENTS.md`, durable
contracts in `docs/`. Do not duplicate algorithms, schemas or API contracts here.

## What it is

KNTista is an internal trade-union (профбюро) reporting system: reference books
(modules, event types, responsible persons, locations), events with date ranges,
and monthly `.docx` reports generated from a template. The product is Russian;
user-facing strings are Russian (see «Languages»). `AUDIT.md` is the historical
2026-11-29 audit and is kept unchanged — read it for defects and their IDs, do
not edit it.

Stack (exact pins where fixed): Bun **1.4.4** workspaces [`back`, `front`];
`back/` NestJS **12.6.x** with first-party `@nestjs/authentication` +
`@nestjs/authorization` (bearer JWT, no sessions) on `@nestjs/platform-node`
(`NodeAdapter`), Prisma **7.10.1** (`@prisma/adapter-pg`), `@nestjs/throttler`
+ `helmet`, PostgreSQL **17** (backend listens on `PORT=3000`);
`front/` Next.js **16.4.6** App Router + React 19.3.1 + ArcUI (uiarc.dev);
TypeScript **5.9.3** in `back`, **7.0.2** in `front`; oxlint/oxfmt instead of
ESLint/Prettier; `bun test` + Playwright; prek instead of husky/lint-staged.
Exact resolved versions live in `bun.lock`.

| Area | Guide (level 2) | Specifications (level 3) |
|---|---|---|
| Backend, Prisma, auth, reports | `back/AGENTS.md` | `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/RUNBOOKS.md` |
| Frontend, ArcUI, auth UI | `front/AGENTS.md` | `docs/API.md`, `docs/ARCHITECTURE.md` |
| Process, CI, gates, hooks | — | `docs/WORKFLOW.md`, `docs/TESTING.md` |
| Decisions / status | — | `docs/adr/`, `AUDIT.md` (historical) |

## Canonical commands (from the repo root)

Use these exact commands. Root scripts delegate to the workspaces; never invent
a variant ("just one more flag") when a canonical command exists.

| What | Command |
|---|---|
| Install dependencies | `bun install` (no `npm`/`npx`) |
| Prepare env | `cp .env.example .env`; set `JWT_SECRET` (≥32 chars) when `AUTH_ENABLED=true` |
| Lint (fix) / lint check | `bun run lint` · `bun run lint:check` |
| Format / format check | `bun run format` · `bun run format:check` |
| Typecheck / tests / build | `bun run typecheck` · `bun run test` · `bun run build` |
| Backend direct | `bun run --cwd back lint` · `format` · `typecheck` · `test` · `build` |
| Frontend direct | `bun run --cwd front lint` · `format` · `typecheck` · `test` · `build` |
| Dev stack (hot reload) | `just dev` → `docker compose --profile dev up --build --watch back-dev front-dev` |
| Prod stack | `just prod` → `docker compose --profile prod up -d --build back front` |
| Schema: deploy / dev / generate | `bun run --cwd back db:migrate` · `db:migrate:dev` · `db:gen` |
| Seed | `bun run --cwd back db:seed` (dev data only; never on prod) |
| OpenAPI → TS types | `just openapi` (backend export, then `bun run --cwd front gen:openapi`) |
| e2e (running stack required) | `bun run --cwd front test:e2e` |
| Install git hooks | `prek install` (`just hooks-install`) |

`bun run --cwd back db:migrate` runs `prisma migrate deploy` only: production
schema changes are migrations, never `prisma db push` (see `docs/RUNBOOKS.md`).
Just's grammar forbids `:` in recipe names, so `just lint-check` /
`just format-check` wrap the canonical `lint:check` / `format:check` scripts.

## Tool policy

- Use commands exactly as written. **If a tool is missing, stop and ask for
  installation; never substitute an equivalent.** `bunx`, never `npx`.
- **Required:** `bun` 1.4.4, `docker`, `git`, `just`, `prek`, `uv`, `rg`.
  Use `uv run` for Python (never bare `python`/`python3`), `bun` for JS/TS
  (never `node`/`npx`; `bunx` instead), and `rg` for search (never `grep`).
  Use built-in `read`/`glob` for files and `gh` to inspect Actions
  (`gh run list`, `gh run view --log-failed`) instead of guessing CI state.
- **Cyrillic does not survive the PowerShell pipeline.** Edit Russian files with
  `read`/`edit`/`write`, not shell text replacement; re-read garbled shell output
  before "fixing" it.
- No throwaway helper scripts when one command or built-in tool suffices.
- MCP: `.mcp.json` (Claude/other clients) declares Arc, Prisma, next-devtools,
  browsermcp; `opencode.json` declares the same servers in OpenCode V2
  `mcp.servers` shape. Arc's first connect opens a browser sign-in; if a server
  is unavailable, say so and ask rather than fetching docs by a different route.

## Agent skills

The official NestJS agent skills are committed in `.agents/skills/` (the
`agents` target, read by Codex, Cursor and OpenCode). `.claude/skills/` is
deliberately not stored: it would be an identical duplicate. Agents load a
skill when the task matches; do not paste its content into other docs.

- Update them with `just skills-update` (`bunx @nestjs/skills@latest add
  --agent agents`), then commit the resulting diff.
- The documentation index for the framework is
  https://docs.nestjs.com/llms.txt; fetch the one chapter you need as markdown
  (`https://docs.nestjs.com/<chapter>.md`), not `llms-full.txt`.

## Git, commits, decisions

- Check `git status` and branch before any git operation. Never discard foreign
  or untracked work. **No commit or push without an explicit request.**
- Root `.gitignore` is deny-all with explicit whitelists (`back/`, `front/`,
  `docs/`, `infra/`, `.github/`, root tooling including `.gitleaks.toml`); a new
  root file must be whitelisted or it will silently stay untracked.
- One logical task per branch: `feat/<short>`, `fix/<short>`, `docs/<short>` from
  current `dev`; merge back with `git merge --no-ff`; `dev → main` squash only.
- Conventional `type(scope): short English summary` + body Why / What / Verified.
- **When in doubt, ask the maintainer.** Ambiguous product/config/process
  decisions → stop; safe reversible technical choices may proceed if documented.
- **Hook policy (maintainer decision 2026-11-29):** every static checker runs on
  **staged files** at commit and the **whole tree** in CI; no `manual` stage in
  any `prek.toml`. Husky and lint-staged were removed; prek is the only hook
  runner. Root `prek.toml` is `orphan = true`; `back/` and `front/` own theirs.
- **Auth stack switch (maintainer decision 2026-11-29):** Better Auth was
  replaced by first-party `@nestjs/authentication` + `@nestjs/authorization`
  (bearer JWT, no sessions) and `@nestjs/platform-node` (`NodeAdapter`); see
  ADR-0004. `JWT_SECRET` replaces the old auth secret.
- **Monitoring is OUT OF SCOPE (user decision 2026-11-29).** Do not create
  monitoring docs, dashboards, exporters, or alert rules; do not claim they exist.
- **Languages:** code comments, docs, agent docs and commits — English;
  user-facing strings (UI labels, errors, toasts) — Russian. Exact Russian
  quotations stay in English prose where they map docs to the UI.

## Definition of done

- [ ] lint + format check + typecheck + tests green in both workspaces (`just ...`)
- [ ] CI green (`CI required`) for the pushed branch/PR — branch protection is a
      **GitHub-side setting** and cannot be asserted from this repository
- [ ] behavior verified by hand where tests cannot see it (login → data → .docx)
- [ ] the matching `AGENTS.md` + `docs/` file updated in the same change
- [ ] no debug artifacts, generated files or secrets in the diff

## Documentation

- `docs/WORKFLOW.md` — environment, quality gates, CI job contract, nightly
  report-only policy, branches/commits, hook policy.
- `docs/ARCHITECTURE.md` — component diagram, request flow, data model, API map,
  auth, deployment topology (no monitoring).
- `docs/TESTING.md` — component-to-test map, status vocabulary, e2e contract.
- `docs/API.md` — endpoints, error envelope, OpenAPI generation/freshness.
- `docs/RUNBOOKS.md` — migration, backup and restore procedures.
- `docs/adr/` — decisions: 0001 stack modernization, 0002 no monitoring,
  0003 Telegram removal, 0004 first-party auth and NodeAdapter.
- `AUDIT.md` — historical audit, never edited (defect IDs N-/DB-/S-/R-/B-/D-/C-).

**When behavior changes — update the matching file in `docs/`.** That is a
requirement, not a wish: docs are the source of context for future agents.
