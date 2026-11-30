set dotenv-load := true

[windows]
set shell := ["powershell.exe", "-Command"]

# Запуск прод-стека (профиль prod): back и front.
prod:
    docker compose --profile prod up -d --build back front

# То же самое с явной пересборкой образов.
prod-build:
    docker compose --profile prod up --build -d back front

# dev-стек с hot-reload (compose --watch).
dev:
    docker compose --profile dev up --build --watch back-dev front-dev

# Установка зависимостей workspace (один lockfile, только bun).
deps:
    bun install

# Линтинг обеих частей с автофиксом.
lint:
    bun run --cwd back lint
    bun run --cwd front lint

# Проверка линтинга без изменений файлов (как в CI).
# just не допускает ':' в имени рецепта, поэтому here: lint-check ->
# bun run lint:check in both workspaces.
lint-check:
    bun run --cwd back lint:check
    bun run --cwd front lint:check

# Форматирование обеих частей (oxfmt).
format:
    bun run --cwd back format
    bun run --cwd front format

# Проверка форматирования без изменений файлов (как в CI).
# just не допускает ':' в имени рецепта -> format-check.
format-check:
    bun run --cwd back format:check
    bun run --cwd front format:check

# Проверка типов (back: tsc, front: next typegen + tsc).
typecheck:
    bun run --cwd back typecheck
    bun run --cwd front typecheck

# Юнит-тесты обеих частей (bun test).
test:
    bun run --cwd back test
    bun run --cwd front test

# e2e via Playwright: требуется уже запущенный стек (just dev / just prod).
e2e:
    bun run --cwd front test:e2e

# Инфраструктурные проверки: только через uv, не голый python.
infra-test:
    uv run --directory infra python -m unittest discover -s . -p 'test_*.py'

host-binds-check:
    uv run --directory infra python check_host_binds.py

# Применение миграций в БД: только prisma migrate deploy.
db-migrate:
    bun run --cwd back db:migrate

# Загрузка тестовых данных (только для dev, не для прода).
db-seed:
    bun run --cwd back db:seed

# Экспорт OpenAPI из бэкенда и регенерация TS-типов для фронтенда.
openapi:
    bun run --cwd back openapi:export
    bun run --cwd front gen:openapi

# Установка git-хуков prek (husky/lint-staged удалены).
hooks-install:
    prek install

# Обновление официальных NestJS agent skills в .agents/skills.
skills-update:
    bunx @nestjs/skills@latest add --agent agents
