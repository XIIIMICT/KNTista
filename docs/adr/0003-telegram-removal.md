# ADR-0003: Remove the Telegram module (2026-11-29)

**Status:** Accepted (maintainer decision, 2026-11-29). Code-level completion
is a workstream TODO — verify the tree before claiming it is gone.

## Context

`AUDIT.md` §10 recorded that the `tg/` workspace was already empty (only a
`package.json` with no dependencies and no code), while Telegram-specific
references remained in six places. The modernization scope covers only
`back` and `front`; there is no Telegram bot to preserve, and the field
`User.tgId` is an unused identity artifact.

## Decision

Remove Telegram from the repository:

- root `package.json` workspaces become exactly `["back", "front"]`, and
  `bun.lock` is regenerated with `bun install` (no `tg@workspace:tg` entries);
- `tg/` and its `package.json` are deleted;
- both Dockerfiles stop copying `tg/package.json`;
- the Telegram rules in the former `lint-staged.config.ts` are removed with
  lint-staged itself (prek is the only hook runner);
- `User.tgId Int? @unique` is removed from `back/prisma/schema.prisma` via a
  committed Prisma migration — an applied production schema is never edited
  in place;
- no Telegram references remain in CI workflows (the audit found none).

## Consequences

- One fewer workspace and no stale lockfile entries; backend auth no longer
  carries a Telegram-specific user field.
- Removing the unique `tgId` column is a schema change: back up first, use
  `db:migrate:dev` to author it and `db:migrate` (`migrate deploy`) to apply it
  (`docs/RUNBOOKS.md`).
- Any external Telegram integration is a separate product decision and is not
  implied by this ADR.
- Historical references stay in `AUDIT.md`; that file is never rewritten.
