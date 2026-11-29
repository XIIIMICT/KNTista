# Workflow (environment, quality, CI, conventions)

Durable standards for KNTista. Hot-path facts live in `AGENTS.md`,
`back/AGENTS.md` and `front/AGENTS.md`; this file is the detail behind them.
When behavior changes, update this file in the same change.

**Status note (2026-11-29):** the CI job contract below matches the committed
`.github/workflows/*.yaml` files; they are the source of truth for job names.
Verify a workflow actually ran before claiming a gate is active. Branch
protection is always a **GitHub-side setting** — a job named `CI required` is
not a required check by itself.

## Environment

1. `cp .env.example .env` (root — single source of configuration). With
   `AUTH_ENABLED=true`, set `JWT_SECRET` to at least 32 random characters
   (`openssl rand -base64 32`) and list browser origins in `CORS_ORIGINS`.
   The `AUTH_ENABLED=false` mode needs no secret and is CI-only.
2. `bun install` (root workspace install; no `npm`/`npx`).
3. `bun run --cwd back db:gen` (Prisma client is generated, not committed) and
   `just db-migrate` for schema. `just db-migrate` maps to
   `bun run --cwd back db:migrate` → `prisma migrate deploy`.
4. `just dev` (compose `dev` profile, hot reload) or `just prod` (compose `prod`
   profile). Backend listens on `PORT=3000`; PostgreSQL 17 is reached through
   the compose network in containers and via `.env` from the host.
5. `bun run --cwd back db:seed` inserts **development** data only. Never run a
   force-seed against production — the historical seeder deleted events with
   `SEED_FORCE=true` (AUDIT §5.3 DB-09).

## Quality gates (what we check before delivery)

| Side | Lint | Format | Typecheck | Tests |
|---|---|---|---|---|
| back | `bun run --cwd back lint` / `lint:check` | `bun run --cwd back format` / `format:check` | `bun run --cwd back typecheck` | `bun run --cwd back test` |
| front | `bun run --cwd front lint` / `lint:check` | `bun run --cwd front format` / `format:check` | `bun run --cwd front typecheck` | `bun run --cwd front test` |
| e2e | — | — | — | `bun run --cwd front test:e2e` (stack required) |

`lint` / `format` apply fixes; the `*:check` and CI forms do not. Aggregators:
`bun run lint` / `lint:check`, `bun run format` / `format:check`,
`bun run typecheck`, `bun run test`, `bun run build`, plus `just lint`,
`just typecheck`, `just test`, `just e2e`. Just's grammar forbids `:` in recipe
names, so the check aliases are `just lint-check` / `just format-check` — they
call the canonical `lint:check` / `format:check` scripts. The OpenAPI freshness
gate is `just openapi` locally and `gen:openapi --check` in CI (`docs/API.md`).

Coverage floors are **TODO / not confirmed** for this repository. The audit
recommended ≥70% on business logic; do not quote it as a passing gate until a
named CI step enforces it (`docs/TESTING.md`).

## CI job contract (current, 2026-11-29)

`.github/workflows/ci.yaml` is the single CI entry point: PRs and pushes to
`main`/`dev`, manual dispatch, and reusable release checks. There are **no path
filters** that could leave the aggregate check pending.

| Job | What |
|---|---|
| `config` | actionlint, both compose config checks, and the host-bind guard |
| `back` | pinned Bun, `db:gen`, `lint:check`, `format:check`, `typecheck`, `bun test` + coverage, `openapi:export`; hermetic with `AUTH_ENABLED=false` and no JWT secret |
| `front` | pinned Bun, `next typegen`, `lint:check`, `format:check`, `typecheck`, `bun test`, `gen:openapi --check` against the committed `openapi.d.ts` |
| `secrets` | gitleaks over full history; only the committed synthetic placeholders in `.env.example` (`POSTGRES_PASSWORD`, `JWT_SECRET`, `SEED_ADMIN_PASSWORD`, `E2E_TEST_PASSWORD`) are scoped out (`.gitleaks.toml`), no other findings are allowlisted away |
| `production` | needs `config`+`back`+`front`; builds images once, boots the isolated stack, runs Playwright smoke |
| `CI required` | aggregate gate: `jq -e 'all(...result == "success")'` over `needs` |

Configure **`CI required`** as the required status check in GitHub branch
protection. A passing local suite is not evidence that branch protection is
enabled, and a workflow that is not on the default branch cannot run scheduled
jobs yet.

### Nightly (report-only)

Nightly heavy audits are scheduled with `workflow_dispatch` as an alternative
entry: e.g. `17 3 * * *` (03:17 UTC). They are **not** part of `CI required`:
every job name is prefixed `Nightly`, and no nightly result can shadow the
exact `CI required` check. Scheduled runs execute only from the default branch.

- Dependency/security audits (`bun audit` and equivalents) are **report-only**:
  exit codes and JSON go to artifacts and the step summary, never into a
  blocking gate. Promoting one requires triaging a clean baseline and an
  explicit maintainer decision.
- Reports use short retention (7 days) and the isolated stack is removed even
  on failure. No CI → mail/chat/Alertmanager route is claimed: none is wired.
- A night that has not actually run cannot be reported as green.

## Pre-commit (prek) and hook policy

Husky and lint-staged were **removed**; prek is the only hook runner. Root
`prek.toml` is `orphan = true` and carries builtin hygiene hooks; `back/` and
`front/` own their checker hooks (`back/prek.toml`, `front/prek.toml` in the
respective workstreams). Install with `prek install` (`just hooks-install`).

**Hook policy (maintainer decision 2026-11-29):** every static checker runs on
**staged files** at commit and on the **whole tree** in CI; there is no
`manual` stage in any `prek.toml`. If a hook rewrites a file, re-check the diff
and stage the fix explicitly.

### Line endings and encoding

`.gitattributes` sets `* text=auto eol=lf` and marks binary assets as binary;
prek strips CRLF and BOMs. Write files as **UTF-8 without BOM** using file
tools — PowerShell `Set-Content -Encoding UTF8` adds a BOM. Cyrillic does not
survive the PowerShell pipeline: edit Russian text with `read`/`edit`/`write`,
never shell text replacement.

## Branches and commits (git-flow-lite)

```
main   ← prod; squash-merge from dev, release tag vX.Y.Z
dev    ← integration; one logical task per feature branch
feat/* / fix/* / docs/*  ← from dev, granular conventional commits
```

1. Check `git status` and branch before any git operation. Never discard
   foreign or untracked work; no commit/push without an explicit request.
2. `type(scope): short English summary` + body `Why` / `What` / `Verified`
   (header ≤ ~72 chars, body 3–10 lines). Types: feat/fix/refactor/docs/test/chore.
3. Feature → `dev`: only after green gates and maintainer confirmation, via
   `git merge --no-ff` (keep granular history). `dev → main`: squash at a
   release boundary with explicit approval.
4. Agent docs are updated at merge time; a new landmine is written down
   immediately in the matching per-area `AGENTS.md`.

## Languages

| What | Language |
|---|---|
| Identifiers, code comments, docstrings | EN |
| Commits, agent docs (`AGENTS.md`, `docs/*`) | EN |
| User-facing strings (UI, toasts, Russian error details, document titles) | RU |

Exact Russian quotations stay in English prose where they map docs to the UI.
ArcUI copy avoids em dashes (`front/AGENTS.md`).

## Definition of done

- [ ] `lint:check` + `format:check` + typecheck + tests green in both workspaces
- [ ] CI green (`CI required`) for the pushed branch/PR
- [ ] login → data → `.docx` verified by hand where tests cannot see it
- [ ] matching `AGENTS.md` + `docs/` file updated in the same change
- [ ] no debug artifacts, secrets, or generated files in the diff
- [ ] no monitoring artifacts — out of scope by user decision 2026-11-29

## Documentation discipline

One fact, one canonical home: per-area `AGENTS.md` for hot-path landmines,
`docs/` for durable specifications, `docs/adr/` for decisions. `AUDIT.md` is
historical and is never edited. Honest status vocabulary is mandatory:
**Covered** (named test exists), **Recorded** (historical run only), **TODO**
(deferred, must not be claimed as passed), **Assumption** (unverified).
