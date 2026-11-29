# KNTista

Internal trade-union (профбюро) reporting system: reference books, events and
monthly `.docx` reports. **The user interface is in Russian.**

This README is the human entry point. Agents should read
[`AGENTS.md`](AGENTS.md) and follow the routing table to `back/AGENTS.md`,
`front/AGENTS.md` and [`docs/`](docs/WORKFLOW.md).

## Quickstart

```sh
cp .env.example .env
bun install
bun run db:migrate
bun run dev          # or: just dev
```

`bun run db:migrate` deploys committed Prisma migrations
(`bun run --cwd back db:migrate` / `just db-migrate` is the canonical direct
form if a root script is not yet present). Do not use `prisma db push` outside
local development. First user/admin setup is documented in
[`docs/RUNBOOKS.md`](docs/RUNBOOKS.md).

## Where to look

- [Workflow, CI and conventions](docs/WORKFLOW.md)
- [Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) ·
  [Testing](docs/TESTING.md) · [Runbooks](docs/RUNBOOKS.md)
- [Decisions](docs/adr/0001-stack-modernization.md)
- [AUDIT.md](AUDIT.md) — historical 2026-11-29 audit, kept unchanged

Monitoring is out of scope by user decision 2026-11-29
([ADR-0002](docs/adr/0002-no-monitoring.md)).
