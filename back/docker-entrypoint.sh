#!/usr/bin/env sh
set -e

# Migrations are an EXPLICIT operator step, not a container startup side effect.
#   host:  bun run --cwd back db:migrate
#   image: docker compose -f infra/compose.migrate.yaml run --rm migrate
# This keeps the runtime image read-only-friendly: the Prisma CLI never needs to
# write engines into node_modules while the unprivileged app process is starting.
# The generated client lives in /app/back/generated/prisma (schema.prisma).
exec "$@"
