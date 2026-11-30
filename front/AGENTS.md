# front/ — frontend agent guide (level 2)

Root `AGENTS.md` is the entry point. Durable contracts: `docs/API.md`
(endpoints, generated types), `docs/ARCHITECTURE.md` (system and auth flow),
`docs/TESTING.md` (unit/e2e inventory), `docs/adr/` (decisions). Backend rules —
`back/AGENTS.md`. Generated API declarations live at
`src/shared/api/generated/openapi.d.ts`; regenerate with the canonical
`just openapi` command and **never edit that file by hand** (CI checks
freshness). It is compile-time-only: no runtime validation, no SDK.

## Stack & commands (from the repo root)

Next.js **16.4.6** App Router, React 19.3.1, ArcUI (uiarc.dev), TypeScript
**7.0.2**, Bun 1.4.4, oxlint/oxfmt, `bun test` (happy-dom) and Playwright.
Exact resolved versions are in `bun.lock`. Status note: `AUDIT.md` describes a
React Router scaffold; the App Router/ArcUI migration is a separate workstream.
Check the tree before claiming a route or component exists; do not claim a
green build from these docs alone.

| What                                | Command                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------- |
| Install / dev / prod build          | `bun install` · `bun run --cwd front dev` · `bun run --cwd front build` |
| Lint / lint check                   | `bun run --cwd front lint` · `bun run --cwd front lint:check`           |
| Format / format check               | `bun run --cwd front format` · `bun run --cwd front format:check`       |
| Typecheck (includes `next typegen`) | `bun run --cwd front typecheck`                                         |
| Unit tests / coverage               | `bun run --cwd front test` · `bun run --cwd front test:coverage`        |
| e2e (running stack required)        | `bun run --cwd front test:e2e` (`E2E_BASE_URL` where applicable)        |
| Regenerate typed API contract       | `just openapi` (backend export + `bun run --cwd front gen:openapi`)     |

`lint` applies `--fix`; CI uses `lint:check` / `format:check`. `format` may
rewrite line breaks in untouched files — inspect `git status`/`git diff` after
running it and restore unrelated empty diffs. `bunx`, never `npx`.

<!-- BEGIN:arc-agent-rules -->

## ArcUI rules (managed block — source: https://uiarc.dev/r/skills/arc/INSTRUCTIONS.md)

**Always**

1. Search for an existing Arc component/block before writing UI: Arc MCP
   (`https://uiarc.dev/api/mcp`, `search_components` / `get_component`; the
   first connection opens a browser sign-in) or `https://uiarc.dev/llms.txt`.
   Read `https://uiarc.dev/components/<id>/markdown` and its "When not to use"
   before using an item.
2. Use only documented props. Compose and wrap components; never fork or
   restyle internals, and never reconstruct Pro source.
3. One page container per app; blocks fill their column without a second
   gutter or max width. One `h1`, one primary button per surface (set
   `secondary`/`ghost` on the rest), one memorable detail per view.
4. Semantic tokens only (`--background`, `--surface`, `--surface-muted`,
   `--foreground`, `--text-secondary`, `--text-muted`, `--border`, `--accent`,
   `--success`, `--warning`, `--danger`, `--radius-*`, `--text-*`, `--space-*`).
   Accent marks active/selected/progress/emphasis; status colors only for real
   status and always with a label. Third-party logos keep their real colors.
5. Typography: Geist for headings ≥30px, Inter for the rest; weights 400/500
   only; sizes from the scale; `tabular-nums` for changing numbers. Nested
   corners are concentric (inner radius = outer radius - padding).
6. Motion from `@/components/arc/lib/motion-tokens`: `spring.smooth` for panels
   and state reporting, `spring.snappy` for presses, `spring.morph` for shared
   highlights. Animate transform/opacity in one continuous movement and give
   every animation a reduced-motion branch.
7. First render is server-safe (no `window`, `localStorage`, `Date.now()` or
   `Math.random()` output), and animated elements keep stable keys.
8. Every data region has loading (`skeleton`), empty (`empty-state`), error
   (inline `alert`) and in-place success states.
9. Check 390, 768, 1024 and 1440px: no sideways scroll; wide tables scroll
   inside their card; touch targets ≥44px.

**Never**

- Eyebrow labels/overlines above headings, all-caps or uppercase transforms.
- Em dashes in copy (use a period, comma, colon or parentheses) — this overrides
  the English prose convention for user-facing text.
- Hand-made focus rings, outlines or halos; any ring on pointer focus. Keyboard
  focus uses Arc's `:focus-visible` ring from `foundation.css`.
- Raw hex, Tailwind color classes, weights above 500, arbitrary font sizes.
- Decorative gradients, glows or colored shadows; icons in rounded tiles;
  nested decorative cards.
- A toast as the only confirmation of a foreground action.
- Motion that loops without meaning or replays on every scroll.

<!-- END:arc-agent-rules -->

## Next 16 App Router notes

- Server Components are the default. `"use client"` only where interaction or
  browser APIs are needed; never read `window`/`localStorage` during SSR.
- Auth/session checks belong in server loaders/layouts or a server-side proxy;
  the browser calls its own origin. Same-origin calls use
  `credentials: "same-origin"`; the proxy attaches the Bearer token from the
  HttpOnly cookie because the global Nest guard requires it.
- Route/handler typing comes from `next typegen` (part of `typecheck`) plus the
  generated `openapi.d.ts`. Do not duplicate backend response shapes by hand
  (`ModuleRow` in the audit was exactly that defect).
- Runtime env for the browser is exposed through a typed, explicit layer;
  `import.meta.env.VITE_*` belongs to the retired React Router/Vite scaffold.
  Keep secrets server-side only.
- `ErrorBoundary` and every user-facing string must be localized to Russian.
- Page structure: one page container, composable Arc blocks, a single primary
  action per surface; no parallel design vocabulary with HeroUI v2 leftovers.

## Auth flow (contract — see docs/ARCHITECTURE.md)

1. Backend first-party auth lives under `/api/v1/auth`: sign-up, sign-in
   (`{ accessToken, expiresIn }`) and `me` (`{ id, email, role }`); `me` and all
   business routes require `Authorization: Bearer <token>`. The old
   `/api/auth/*` routes no longer exist.
2. The browser only calls its own origin: `/api/auth/sign-in` posts credentials
   to `/api/v1/auth/sign-in` and stores the returned `accessToken` in the
   HttpOnly, SameSite=Lax cookie `kntista_access_token` (Secure only in
   production); `/api/auth/sign-out` clears it. The `/api/[...path]` proxy adds
   the Bearer header from that cookie; no token is ever exposed to client
   JavaScript.
3. Server helpers in `src/shared/auth/session.ts` (`getAccessToken`,
   `getCurrentUser`, `requireUser`) guard pages. A stale token redirects to
   `/sign-in`; failures surface an inline Russian error, never an empty table.
4. CI smoke boots the backend with `AUTH_ENABLED=false`, where no token exists
   and business routes are open. The guard probes one unauthenticated business
   route to detect that mode. A probe is used instead of
   `NEXT_PUBLIC_AUTH_ENABLED` because `NEXT_PUBLIC_*` values are inlined at
   build time and the CI front container does not receive that flag; the probe
   always reflects the runtime backend. The probe is server-only.
5. Roles (`USER`/`ADMIN`) are enforced on the backend; the frontend may hide
   controls but is never the authority.

## Russian UI strings

All labels, placeholders, toasts, error messages and document titles shown to
users are Russian. Keep them as literal strings near the component; exact
quotations in English docs are only a mapping aid. English remains the language
of identifiers, comments, commits and agent docs.

## Working rules

- Static checkers run on staged files at commit and the whole tree in CI
  (maintainer policy 2026-11-29; `docs/WORKFLOW.md`).
- Never hand-edit `openapi.d.ts`; regenerate and check the diff instead.
- `src/components/arc/button/button.tsx` carries a local security patch:
  `hasTextContent(children)` replaces regex tag-stripping that CodeQL flagged
  as `js/incomplete-multi-character-sanitization`. Preserve it on Arc upgrades.
- Installed Arc sources under `src/components/arc/` carry a one-line
  `@ts-nocheck`: their published types predate `exactOptionalPropertyTypes`.
  Do not remove the shim or edit Arc internals; re-evaluate on Arc upgrades.
- No debug artifacts, probes or secrets in commits. Update the matching `docs/`
  file in the same change when behavior changes.
