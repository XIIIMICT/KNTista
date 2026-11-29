# syntax=docker/dockerfile:1.7
# Backend image. The build context is the REPOSITORY ROOT: Bun workspaces need
# package.json + bun.lock at the root, so this file is invoked as
# `docker build -f back/Dockerfile .` (also from compose.yaml and CI).
# Nothing here ever COPYs .env: secrets are injected at run time by Compose.
ARG BUN_VERSION=1.4.4

FROM oven/bun:${BUN_VERSION}-slim AS base
WORKDIR /app
# The generated Prisma client lives in back/generated/prisma (schema.prisma),
# never in node_modules. Migrations run in an explicit one-off job; keeping the
# CLI cache in /tmp means the unprivileged app never writes into node_modules.
ENV PRISMA_ENGINES_CACHE_DIR=/tmp/prisma-engines
# The app listens on PORT=3000 in every profile. EXPOSE documents the actual
# container port (AUDIT.md D-03); the host port is decided only in Compose.
EXPOSE 3000

# Dependency layer: workspace manifests only. Both workspace manifests are
# required for Bun to resolve the workspace graph; no source, no .env, no tg.
# --ignore-scripts keeps prisma generate out of install time: the client is
# generated explicitly in the build stage below, never in a package lifecycle
# hook that would depend on a developer's local .env.
FROM base AS deps
COPY package.json bun.lock ./
COPY back/package.json ./back/
COPY front/package.json ./front/
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts

# Production-only dependency layer, used by the final stage. The build stage
# above keeps dev tools (Nest CLI, TypeScript) for compilation only.
FROM base AS prod-deps
COPY package.json bun.lock ./
COPY back/package.json ./back/
COPY front/package.json ./front/
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production --ignore-scripts

FROM deps AS build
COPY --chown=bun:bun back ./back
# Prisma 7 resolves `env("DATABASE_URL")` from prisma.config.ts even for
# `generate`. A syntactically valid placeholder is enough; it is not a real
# credential and is discarded with this layer.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
RUN cd back && bun run -b prisma generate && bun run build

FROM build AS dev
WORKDIR /app/back
RUN chmod +x ./docker-entrypoint.sh && mkdir -p /tmp/prisma-engines
# Dev is unprivileged too (AUDIT.md D-02). Compose `develop.watch` syncs
# sources into /app/back, which is owned by bun in the build stage.
USER bun
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["bun", "run", "start:dev"]

FROM prod-deps AS prod
# Runtime receives compiled JS, the generated client, the Prisma schema and
# committed migrations. No .env, no source tree, no build tooling.
COPY --chown=bun:bun --from=build /app/back/dist ./back/dist
# The SWC Nest builder does not always copy non-TS assets. Copy the DOCX
# template explicitly so `ReportsService` can resolve it at runtime.
COPY --chown=bun:bun --from=build /app/back/src/activity/assets/report-template.docx ./back/dist/activity/assets/report-template.docx
COPY --chown=bun:bun --from=build /app/back/generated ./back/generated
COPY --chown=bun:bun --from=build /app/back/prisma ./back/prisma
COPY --chown=bun:bun --from=build /app/back/prisma.config.ts ./back/prisma.config.ts
COPY --chown=bun:bun --from=build /app/back/docker-entrypoint.sh ./back/docker-entrypoint.sh
COPY --chown=bun:bun --from=build /app/back/package.json ./back/package.json
RUN chmod +x ./back/docker-entrypoint.sh && mkdir -p /tmp/prisma-engines
USER bun
WORKDIR /app/back
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["bun", "run", "start:prod"]
