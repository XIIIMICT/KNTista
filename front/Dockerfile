# syntax=docker/dockerfile:1.7
# Frontend image. Build context is the REPOSITORY ROOT (Bun workspaces):
# `docker build -f front/Dockerfile .`. No .env is ever copied into a layer.
ARG BUN_VERSION=1.4.4

FROM oven/bun:${BUN_VERSION}-slim AS base
WORKDIR /app
EXPOSE 3000
ENV NEXT_TELEMETRY_DISABLED=1

# Only workspace manifests: Bun needs both to resolve the root lockfile.
FROM base AS deps
COPY package.json bun.lock ./
COPY back/package.json ./back/
COPY front/package.json ./front/
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts

FROM deps AS dev
WORKDIR /app/front
ENV CHOKIDAR_USEPOLLING=true \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# Explicit unprivileged user in dev as well (AUDIT.md D-02). Next dev is the
# process itself; no shell entrypoint and no .env file inside the image.
USER bun
ENTRYPOINT ["bun", "run", "dev", "--hostname", "0.0.0.0", "--port", "3000"]

FROM deps AS build
COPY --chown=bun:bun front ./front
# next.config.ts sets `output: "standalone"`. Runtime configuration comes from
# Compose env, never from a build-time .env (which would be baked into JS).
RUN bun run --cwd front build

FROM oven/bun:${BUN_VERSION}-slim AS prod
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
EXPOSE 3000
# The standalone server needs exactly these three trees next to server.js.
# Bun runs the compiled Next server; the image stays on one runtime from build
# to production. `bun` already exists in this image and owns the copied files.
# In a Bun workspace the standalone tracer emits `front/server.js` plus a
# shared root node_modules, so the server must start from that sub-directory.
COPY --chown=bun:bun --from=build /app/front/.next/standalone ./
COPY --chown=bun:bun --from=build /app/front/.next/static ./front/.next/static
COPY --chown=bun:bun --from=build /app/front/public ./front/public
USER bun
CMD ["bun", "front/server.js"]
