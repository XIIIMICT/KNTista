# Runbooks (schema, backup, restore)

Operator procedures for KNTista. Schema rules and data-model landmines:
`back/AGENTS.md` and `docs/ARCHITECTURE.md`. `AUDIT.md` is historical.
**There is no monitoring section**: monitoring is out of scope by user decision
2026-11-29 (ADR-0002). Do not add alerting, dashboards or exporters here.

## 1. Schema changes

Production schema history is `back/prisma/migrations/`. Rules:

- New change: `bun run --cwd back db:migrate:dev` (`prisma migrate dev`), commit
  the generated migration, then `bun run --cwd back db:gen` and regenerate the
  frontend contract (`just openapi`).
- Deploy: `just db-migrate` → `bun run --cwd back db:migrate` →
  `prisma migrate deploy`. It applies only committed migrations and is safe to
  re-run.
- `prisma db push` is **local dev only**. Never put it in an entrypoint, a prod
  job or a deployment script (AUDIT §5.2).
- Never edit an applied migration. A correction is a new forward migration; a
  rollback is a forward fix or a reviewed restore from backup.
- Take a backup before any migration that rewrites data or drops a column.
  Coordinate a maintenance window for locks; stop app workers when required.
- The first-party auth migration makes `User` app-owned (`passwordHash`,
  `emailVerified`, `role`) and drops `Session`/`Account`/`Verification`
  (ADR-0004). Back up first; the switch removes tables, not just columns.

Pre-deploy checklist:

1. `git status` clean, correct branch, migration committed.
2. Backup completed and verified (`pg_restore --list` works on the dump).
3. Target database URL confirmed (host, database, role). No password in logs.
4. `JWT_SECRET` is present and ≥32 characters when `AUTH_ENABLED=true`
   (`openssl rand -base64 32`); `CORS_ORIGINS` lists the browser origins. Never
   commit the secret; the `AUTH_ENABLED=false` mode is CI-only.
5. After deploy: `prisma migrate status` shows all migrations applied; a
   login → data → `.docx` smoke passes. This check is **TODO** until performed
   on the target host; do not report it as passed from CI alone.

## 2. PostgreSQL backup

The operator owns PostgreSQL 17; no backup sidecar is asserted by this repo.
Canonical logical backup (custom format, from a host with `pg_dump`):

```sh
# Credentials come from the environment / .env; never inline a password.
pg_dump -Fc -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" \
  -f "kntista-$(date +%Y%m%d).dump"
```

- Verify the dump immediately: `pg_restore --list <dump> | head` and check the
  exit status. Keep dumps off the database host and off the repo.
- Retention and schedule are an **operator decision / TODO**. The audit's
  RPO ≤24 h / RTO ≤4 h figures were an explicit *assumption*, not an approved
  target (AUDIT §11); do not present them as policy.
- Back up before migrations, force-seeds, and upgrades. Development seed data
  is reproducible; user event data is not.

## 3. Restore (disposable target first)

Never restore over a live database without an explicit maintainer decision.

1. Provision an **empty disposable** database (never the production name).
2. Restore into it:
   ```sh
   pg_restore -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$RESTORE_DB" \
     --clean --if-exists --no-owner "<dump>"
   ```
3. Verify row counts for `Event`, `Module`, `Users` and a sample monthly
   report; then run `just db-migrate` to confirm the schema is at head.
4. Rehearse the same steps on the operator's target host before trusting them.
   Status of that rehearsal: **TODO**, not recorded as passed.
5. For a production restore: stop writers, take a final pre-restore dump,
   restore, verify, restart, and run the login → data → `.docx` smoke. Record
   the timestamp and dump fingerprint in the change log.

## 4. Seed safety

`bun run --cwd back db:seed` loads development data. `SEED_FORCE=true` could
delete user events (AUDIT §5.3 DB-09): restrict it to disposable local
databases, never run it on prod, and re-check the target database URL before
every invocation. Never store real user data in a seed fixture.

## 5. Explicitly out of scope

No monitor/alert/backup-daemon configuration, no health-dashboard wiring, and
no claims about a nightly backup job. Where this runbook says "operator", the
owner has not yet been appointed in the repository (AUDIT §11 open question).
