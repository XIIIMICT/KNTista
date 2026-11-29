# Аудит проекта KNTista

**Дата:** 2026-11-29  
**Объект:** монорепозиторий `D:\Personal\KNTista` (workspace-пакеты `back`, `front`, `tg`, инфраструктура)  
**Метод:** статический разбор всех исходных файлов + запуск `typecheck`, `eslint`, `build`, изучение установленных зависимостей (better-auth, nestjs-better-auth, nestjs-joi) и сгенерированного Prisma-клиента.  
**Ограничение:** аудит не модифицировал исходники; локально были восстановлены только `node_modules` (зависимости), `build/`, `dist/` пересобраны. Рабочие изменения пользователя (`git status`) сохранены без изменений.

---

## 0. Резюме

**Вердикт по стеку:** выбор стека в целом удачный и адекватный задаче «внутренняя система отчётности профбюро»: NestJS 11 + PostgreSQL 17 + Prisma 7 + Better Auth + React Router 7 — это рабочий **модульный монолит**, который можно довести до прода без миграции на микросервисы. Менять стек не нужно.

**Вердикт по реализации:** код написан аккуратно, с абстракциями, DTO, Swagger-аннотациями и продуманной Docker/CI-обвязкой — видно, что автор понимает NestJS. Но система **в текущем виде не работает как продукт**: сломана авторизация на уровне схемы БД, у фронтенда нет входа в систему, а единственная страница обращается к защищённому эндпоинту без сессии. Плюс полностью отсутствуют тесты и миграции.

### Оценочная таблица

| Аспект | Оценка | Комментарий |
|---|---|---|
| Выбор стека | 8/10 | Современный, согласованный, избыточный разве что в части HMR/webpack |
| Архитектура | 6/10 | Хорошая база (абстрактные BaseController/BaseService), но «модульность» фиктивная: один `ActivityModule` на 6 контроллеров |
| TypeScript (back) | 5/10 | `strict` выключен, много `as`-приведений и «conditional type theatre» |
| TypeScript (front) | 6/10 | `strict: true`, но ESLint падает с 4 ошибками |
| NestJS | 6/10 | Корректный DI, но нет exception filter, health-check, graceful shutdown, global prefix |
| Prisma / БД | 4/10 | Критические пропуски в auth-моделях, нет миграций, нет индексов по FK |
| Авторизация / безопасность | 3/10 | Регистрация и логин сломаны, роли не работают, CORS/`allowUnknown` растяжимые |
| Валидация | 6/10 | Joi применён грамотно, но с дефектами (нет `.integer()`, `allowUnknown: true`) |
| Бизнес-логика | 5/10 | Есть как минимум 3 реальных логических бага в датах и отчётах |
| Фронтенд | 3/10 | Это скаффолд: 1 страница, без авторизации, без загрузчиков/тестов |
| DevOps / CI | 5/10 | Хорошие workflows, но `.env` в Docker-слоях, lint красный, нет тестов |
| Тестируемость | 1/10 | **Ноль тестов** в репозитории |

### Критические находки (P0)

1. **Регистрация пользователя физически не может завершиться** — `User.password` и `User.role` обязательны в Prisma, а Better Auth их не передаёт.
2. **Логин не может создать сессию** — у `Session`, `Account`, `Verification` нет `@default` для `id`, а Better Auth не генерирует `id` сам.
3. **Фронтенд не может получить данные** — global `AuthGuard` закрывает все контроллеры, а `home.tsx` делает fetch без сессии → 401.
4. **Нет способа получить сессию через UI** — нет страницы логина, нет вызовов `/api/auth/*`, при этом `AUTH_ENABLED=true` по умолчанию.
5. **Боевая БД создаётся через `prisma db push`** — миграций нет, откат и версионирование схемы отсутствуют.

---

## 1. Фактическая структура проекта

### 1.1. Workspace'ы

| Пакет | Состояние | Стек |
|---|---|---|
| `back` | Наиболее готов | NestJS 11, Prisma 7 (`@prisma/adapter-pg`), Better Auth 1.4, `@thallesp/nestjs-better-auth` 2.2, Joi + `nestjs-joi`, `@nestjs/swagger`, `docxtemplater` + `pizzip` |
| `front` | Скаффолд | React 19, React Router 7 (framework mode, SSR), HeroUI 2.8, Tailwind CSS 4, Vite 7, Better Auth (client) |
| `tg` | **Пустой** | Только `package.json` без зависимостей и кода |

### 1.2. Backend-структура

```
back/src/
├── main.ts, app.module.ts, app.config.ts, auth.ts
├── prisma.service.ts, generate-metadata.ts (мёртвый код)
├── seed/{seed.ts, seed-data.ts}
└── activity/
    ├── activity.module.ts
    ├── base.controller.ts, base.service.ts          ← абстрактные CRUD-базы
    ├── base-references.controller.ts, base-references.service.ts
    ├── {modules,event-types,responsible-persons,locations,events,reports}.{controller,service}.ts
    ├── event-date.utils.ts
    ├── dto/*.dto.ts
    └── assets/report-template.docx
```

**Эндпоинты (фактические):**

| Ресурс | Методы |
|---|---|
| `/modules` | GET (search), GET `/event-stats`, POST `/new`, PUT `/:id`, PUT (порядок), DELETE `/:id`, DELETE `/unused` |
| `/event-types`, `/responsible-persons` | те же CRUD, что и `/modules`, кроме ordering |
| `/locations` | GET, GET `/event-stats`, POST `/new`, PUT `/:id`, DELETE `/:id`, DELETE `/unused` |
| `/events` | GET (диапазон), POST `/new`, PUT `/:id`, DELETE (batch по `ids`) |
| `/reports/:year/:month` | GET → `.docx` поток |
| `/api/auth/*` | Better Auth (регистрация, логин, сессии) — регистрируется пакетом |

### 1.3. Диаграмма (как есть)

```mermaid
graph TD
    Browser[Браузер / React Router SSR] -->|"fetch без cookie"| API[NestJS API]
    Browser -->|/api/auth| Auth[Better Auth + AuthModule]
    API --> Guard[APP_GUARD: AuthGuard]
    Guard --> Auth
    API --> Modules[ModulesService]
    API --> Events[EventsService]
    API --> Reports[ReportsService]
    Modules --> Prisma[PrismaService]
    Events --> Prisma
    Reports --> Events
    Reports --> Docx[docxtemplater + report-template.docx]
    Auth --> AuthPrisma[отдельный PrismaClient]
    Prisma --> PG[(PostgreSQL 17)]
    AuthPrisma --> PG
```

---

## 2. Оценка выбранного стека по компонентам

| Компонент | Вердикт | Обоснование / что поправить |
|---|---|---|
| **Bun workspaces + bun.lock** | Хорошо | Один lockfile на монорепо. Но `back/package.json` имеет `postinstall: prisma generate` — установка зависит от `.env`. В CI из-за этого делают `mv .env.example .env`. Лучше: генерировать клиент явно в `db:gen` / Docker-слое, а не в `postinstall`. |
| **NestJS 11** | Хорошо | Актуальная мажорная версия, DI и декораторы используются грамотно. |
| **Prisma 7 + driver adapter (`@prisma/adapter-pg`)** | Хорошо, но требует проверки зрелости | Новый генератор `prisma-client` с `output = ../generated/prisma` — правильно, клиент не коммитится и генерируется в Docker. Но `@prisma/client` остался в `dependencies` хотя код импортирует только сгенерированный клиент; уточнить, нужен ли он для `prismaAdapter` (типы). |
| **Better Auth** | Хороший выбор | Поддерживает email/password, сессии, Prisma-адаптер. **Но схема БД не соответствует ожидаемой модели** — см. §5.1. |
| **`nestjs-joi` + Joi** | Приемлемо | Глобальный `APP_PIPE` подключён верно. Альтернатива — `zod` + `nestjs-zod` дала бы генерацию DTO/типов из одной схемы. Минус текущего подхода: `allowUnknown: true` по умолчанию (см. §4). |
| **`@nestjs/swagger`** | Частично | Swagger подключён, ноSwagger-плагин **не включён** в `nest-cli.json` (`builder: swc`, без `plugins`), а файл `src/generate-metadata.ts` — мёртвый код с путём `apps/<name>/tsconfig.app.json` из Nx-шаблона. Все `@ApiProperty` пишутся вручную и дублируют Joi-схемы. |
| **docxtemplater + PizZip** | Хорошо (для задачи) | Шаблон `.docx` в assets — правильный подход для отчётности. Есть нюансы производительности и потокобезопасности — см. §7.4. |
| **React Router 7 framework mode + SSR** | Хорошо | Современный выбор. Но HeroUI **v2.8** изначально рассчитан на Tailwind v3, а здесь Tailwind v4 — сборка проходит, однако это смешанная конфигурация (`@plugin "./hero.ts"`), требующая внимания при обновлении. |
| **Docker Compose profiles `dev`/`prod`** | Хорошо | Аккуратные `extends` + `!override`, watch-режим. Есть недочёты — см. §9.1. |
| **GitHub Actions** | Приемлемо | Есть lint/typecheck/build/CodeQL/Docker. Но lint-джоб **красный** и нет тестов — см. §9.2. |

**Итог по стеку:** менять ничего не надо. Все проблемы ниже — проблемы конфигурации и реализации, а не выбора технологий.

---

## 3. Использование TypeScript

### 3.1. Backend: `strict` фактически выключен

`back/tsconfig.json` включает только `strictNullChecks`. Явно отключены:

```json
"noImplicitAny": false,
"strictBindCallApply": false,
"noFallthroughCasesInSwitch": false
```

Не заданы `strictFunctionTypes`, `strictPropertyInitialization`, `noUnusedLocals`, `noUnusedParameters`, `exactOptionalPropertyTypes`. `tsconfig.build.json` просто extends — те же послабления и в проде.

**Последствия:**
- Поля DTO объявлены без инициализации (`name: string;`) — это легально только потому, что нет `strictPropertyInitialization`.
- Неявные `any` допустимы: `catch (e)` в `reports.controller.ts` — не типизирован, в отличие от аккуратных `catch (e: unknown)` в других контроллерах.

**Рекомендация:** включить `"strict": true`, затем точечно отключить конкретные правила только там, где действительно нужно (например `exactOptionalPropertyTypes`), и устранить ошибки. Это поднимет качество сразу на всех DTO.

### 3.2. «Conditional type theatre» в `base.service.ts` / `base-references.service.ts`

```ts
export interface BaseModelDelegate {
    findFirst: (args?: unknown) => PromiseLike<unknown>;
    ...
}
export type FindFirstArgs<M extends BaseModelDelegate> = M extends { findFirst: (args?: infer A) => unknown } ? A : never;
...
const result = (await this.model.findFirst(findArgs)) as { id?: string } | null;
```

Файл содержит ~20 строк вывода типов через `infer`, после чего почти каждый вызов всё равно приводится вручную через `as ...`. Фактически:
- `unknown` в сигнатурах delegates означает, что TypeScript **не проверяет** аргументы запросов;
- `PromiseLike` используется, чтобы подменить реальные Prisma-промисы;
- `as UpdateManyArgs<M>`, `as DeleteManyArgs<M>` и т.п. в 8 местах обнуляют выгоду от generic-типизации;
- `FindFirstResult<M>` вообще не используется по назначению.

Это создаёт **иллюзию типизации**: код компилируется, но ошибки в `where`/`select` не ловятся.

**Рекомендация (по приоритету):**
1. Использовать сгенерированные Prisma-типы напрямую: `Prisma.ModuleDelegate`, `Prisma.EventDelegate` и т.д. (доступны из `generated/prisma`).
2. Или вообще убрать generic-надстройку и оставить базовый сервис только с общими методами, принимающими уже типизированные `delegate` от конкретного сервиса.
3. Минимально — заменить `unknown` на `Prisma.*Args` и убрать `PromiseLike`.

### 3.3. Расхождения типов и runtime-валидации

| Место | Проблема |
|---|---|
| `dto/locations.dto.ts:28` | `LocationsUpdateBodyDto.name: string` (обязательный в TS), но `@JoiSchema(Joi.string().optional())` — **тип лжёт**. Из-за отсутствия `strictPropertyInitialization` компилятор молчит. |
| `dto/events.dto.ts` | `EventsCreateBodyDto` вручную дублирует вложенные схемы; декораторы `IdOrNameDto` для вложенных полей **не используются** — валидация идёт только по inline-схемам. Легко расходиться. |
| `dto/*.dto.ts` | `@ApiProperty()` без `type` для вложенных DTO → Swagger показывает `object` без структуры. |
| `back/src/generate-metadata.ts` | Мёртвый файл; Swagger-плагин не подключён в `nest-cli.json`. |
| `front/app/routes/home.tsx:16` | `type ModuleRow` дублирует форму ответа бэкенда вручную; нет общего контракта. |

**Рекомендация:** сделать один источник истины для контрактов — либо `packages/shared` с DTO/Zod-схемами, либо генерировать TypeScript-клиент из OpenAPI (`openapi-typescript` + `openapi-fetch`). Это уберёт дублирование и даст фронтенду типизированный API.

### 3.4. Frontend: `strict: true`, но ESLint красный

`front/tsconfig.json` настроен хорошо (`strict`, `verbatimModuleSyntax`, `noEmit`, path alias `@/*`). При запуске `bun run lint` (ESLint `--fix`) получаем **4 ошибки**, не исправляемые автоматически:

```
home.tsx:23:7  error  Unsafe assignment of an `any` value
home.tsx:23:22 error  Unsafe call of an `any` typed value
home.tsx:23:59 error  Unsafe member access .replace on an `any` value
home.tsx:30:5  error  Unsafe return of a value of type `Promise<any>`
```

Причина: `import.meta.env.VITE_API_URL` и `response.json()` не типизированы для ESLint-парсера. **CI-джоб `Lint front` сейчас падает** (проверено локально).

**Рекомендация:** добавить `app/env.d.ts` с `interface ImportMetaEnv { readonly VITE_API_URL: string }` и типизировать ответ: `return (await response.json()) as ModuleRow[];` (лучше — через shared-тип / runtime-валидацию).

---

## 4. Использование возможностей NestJS

### Что сделано хорошо

- Правильный DI: `PrismaService extends PrismaClient` с `OnModuleInit`/`OnModuleDestroy` (`$connect`/`$disconnect`).
- Абстрактные `BaseController<T>` и `BaseService<M>` реально убирают дублирование CRUD у 5 контроллеров.
- Глобальный `JoiPipeModule` подключён корректно (`APP_PIPE`).
- Swagger подключён в `main.ts`, есть примеры ответов и описания операций.
- Условное подключение `AuthModule` через `forRootAsync` + `ConfigService`.
- HMR через webpack + `RunScriptWebpackPlugin` для dev-режима.

### Проблемы

| ID | Проблема | Файл | Влияние |
|---|---|---|---|
| N-01 | **Ordering bug:** `@Delete(":id")` объявлен **до** `@Delete("unused")`. Express/Nest регистрирует маршруты в порядке объявления, поэтому `DELETE /modules/unused` попадает в `:id` → Joi-валидация UUID падает с 400. | `base.controller.ts:53,61` | Функция «удалить неиспользуемые» недоступна у всех 5 ресурсов |
| N-02 | Нет `app.setGlobalPrefix("api")`. Swagger висит на `/docs`, Better Auth — на `/api/auth`, остальные ручки — на корне. | `main.ts` | Несогласованная адресация |
| N-03 | Нет версионирования API (`VersioningType.URI`). | `main.ts` | Первый же breaking change потребует миграции клиентов |
| N-04 | Нет кастомного exception filter: Prisma-коды `P2002`/`P2003`/`P2025` маппятся вручную в каждом контроллере через `typeof e === "object" && "code" in e`. | `base-references.controller.ts`, `locations.controller.ts`, `events.controller.ts` | Дублирование, утечка внутренних ошибок через `InternalServerErrorException(e)` |
| N-05 | Нет структурированного логирования (Logger/Winston/Pino), нет request-id. | весь `src` | Невозможно расследовать инциденты |
| N-06 | Нет `app.enableShutdownHooks()` — SIGTERM не дождётся `$disconnect()` воркера. | `main.ts` | Потеря соединений при деплое |
| N-07 | `appConfig()` вызывается дважды: один раз как `load: [appConfig]`, второй раз напрямую на этапе объявления модуля (`const isAuthEnabled = appConfig().authEnabled`). Конфиг читает `process.env` и валидируется вне DI-контейнера. | `app.module.ts:16`, `app.config.ts` | Двойная валидация, неочевидный порядок инициализации, сложно тестировать |
| N-08 | `AUTH_ENABLED=false` всё равно требует `BETTER_AUTH_SECRET` и один из URL (Joi `.required()` + `.or(...)` unconditional). | `app.config.ts:17-22` | Нельзя реально выключить auth, не передав фиктивные секреты |
| N-09 | `app.enableCors()` без аргументов — любые origin. | `main.ts:19` | Слишком широко для внутренней системы; нужно явно перечислить источники + `credentials` |
| N-10 | `bodyParser: false` глобально (нужно для better-auth middleware), но ответственность за парсинг тела для остальных роутов делегируется пакету. Это работает, но хрупко при добавлении других middleware. | `main.ts:16` | Риск «тело не распарсено» при обновлении пакета |
| N-11 | Нет health-check эндпоинта (`/health`), readiness/liveness. Compose проверяет только Postgres. | `main.ts`, `compose.yaml` | Оркестратор не понимает готовность приложения |
| N-12 | Нет ограничения частоты запросов (rate limit), нет `helmet`. | `main.ts` | Открытые мутации (`POST /new`, `DELETE`) без защиты |
| N-13 | `generate-metadata.ts` не используется; `nest-cli.json` не подключает Swagger plugin. | `src/generate-metadata.ts` | Мёртвый код, вводящий в заблуждение |
| N-14 | `src/activity/activity.module.ts` содержит 6 контроллеров и 6 сервисов в одном модуле; `PrismaService` объявлен в нём же. | `activity.module.ts` | Это монолит, а не модульная архитектура. Для текущего масштаба допустимо, но при росте — разделить на `Modules`, `Events`, `Reports` фичи с общим `DatabaseModule`. |

### Отдельно про валидацию

- `JoiPipe` по умолчанию использует `allowUnknown: true` (`nestjs-joi/internal/joi.pipe.js:22-25`). Неизвестные поля из запросов **проходят**. Пока контроллеры деструктурируют только нужные поля — ущерб минимален, но это маленький шанс для mass-assignment при добавлении `...body` в сервисы.
- `Joi.number().min(-1)` для `participantsCount` (`dto/events.dto.ts:103,185`) разрешает **дроби** (1.5, -0.5), хотя в Prisma `participantsCount Int @db.SmallInt` → ошибка БД и `500` вместо корректной `400`. Нужно `.integer().min(-1).max(32767)`.
- Нет ограничений длины строк (`Joi.string().max(...)`) — строки не ограничены по длине.
- В `EventsController.insert` ошибка определяется **по тексту сообщения** (`e.message === "Some of required fields are undefined"`) — хрупкий anti-pattern. Нужен доменный exception (`BadRequestException` в сервисе или кастомный тип).

---

## 5. Prisma и база данных

### 5.1. Критично: схемы Better Auth не совпадают с ожидаемой моделью

Проверено по исходникам `better-auth@1.4.18` и сгенерированным типам.

**a) `User.password` и `User.role` обязательны, но не передаются при регистрации**

`prisma/schema.prisma:20-21`:
```prisma
password String
role     UserRoles
```

Сгенерированный `UserCreateInput` (`generated/prisma/models/User.ts:342`):
```ts
password: string   // обязателен
role: $Enums.UserRoles  // обязателен
```

Better Auth при sign-up (`dist/api/routes/sign-up.mjs:173-180`) передаёт только `email`, `name`, `image`, `emailVerified` и `parseUserInput(...)` — **`password` и `role` не передаются**. Пароль сохраняется отдельно в `Account` с `providerId: "credential"` (`sign-up.mjs:189-194`).

**Результат:** любой `POST /api/auth/sign-up/email` → `P2012 Missing required argument` → `FAILED_TO_CREATE_USER`. Регистрация невозможна.

**Fix:**
```prisma
model User {
  ...
  password String?  // лучше удалить — Better Auth хранит хэш в Account
  role     UserRoles @default(USER)
}
```
Если роль нужна как business-поле — добавить `user: { additionalFields: { role: { type: "string", defaultValue: "USER" } } }` в `createAuth()` и подключить admin-плагин для управления ролями.

**b) У `Session`, `Account`, `Verification` нет default для `id`**

`schema.prisma:93,109,129` — `id String @id` без `@default`. Сгенерированный `SessionCreateInput` (`generated/prisma/models/Session.ts:267-276`) требует `id: string`. Better Auth в `internal-adapter.mjs:137-148` формирует данные сессии **без поля `id`** (генерирует только `token`). Аналогично для `Account`/`Verification`.

**Результат:** логин создаёт пользователя, но не может создать сессию → вход невозможен.

**Fix:**
```prisma
id String @id @default(uuid()) @db.Uuid
```
для `Session`, `Account`, `Verification` (тип колонки лучше привести к единому `Uuid`).

**c) Роль `ADMIN` есть, но не используется**

`enum UserRoles { USER ADMIN }` есть, но в коде нет ни одного `@Roles(...)`, ни `admin` plugin Better Auth. Guard проверяет `session.user.role` только если metadata `ROLES` выставлено. То есть авторизация «всё или ничего»: любой залогиненный пользователь может удалять модули, события и генерировать отчёты.

### 5.2. Нет миграций

`back/prisma/migrations/` **не существует**. `docker-entrypoint.sh` делает:
```sh
if [ -d "./prisma/migrations" ] && [ "$(ls -A ./prisma/migrations)" ]; then
    prisma migrate deploy
else
    prisma db push
fi
```
То есть всегда `db push`. На проде это означает:
- нет истории изменений схемы;
- нет контролируемого apply/rollback;
- `db push` может привести к потере данных при изменении типов;
- seed и схема не версионированы относительно друг друга.

**Рекомендация:** сгенерировать первую миграцию (`prisma migrate dev --name init`), закоммитить `prisma/migrations`, в entrypoint оставить только `migrate deploy`. `db push` — только для локального dev.

### 5.3. Другие проблемы схемы

| ID | Проблема | Комментарий |
|---|---|---|
| DB-01 | Нет индексов по внешним ключам `Event.moduleId`, `locationId`, `eventTypeId`, `responsiblePersonId` | Prisma/Postgres **не создаёт** индексы на FK автоматически. `BaseService.deleteOne` делает `findFirst` по каждому FK → seq scan. Добавить `@@index([...])`. |
| DB-02 | `Module.number Int @db.SmallInt` без `@@unique` | `updateNumbers()` проверяет только `< 100`, но параллельные вызовы могут создать дубли номеров. |
| DB-03 | `Event` не имеет `createdAt`/`updatedAt`/`isDeleted` | Для отчётности профбюро нужна трассируемость: кто/когда изменил событие. Сейчас истории нет. |
| DB-04 | `Event.startDates DateTime[] @db.Date` | Scalar list + `@db.Date` даёт UTC-полночь; при локальном времени с отрицательным offset дата может «уехать» на предыдущий день/месяц в `event-date.utils.ts`. Нужно явно работать с UTC или хранить даты как `String YYYY-MM-DD` / отдельную таблицу. |
| DB-05 | `Location` имеет soft-delete, но `Event` — нет | Удаление события физическое (`deleteMany`), удаление справочника — мягкое (`isDeleted`). Разная семантика усложняет аудит. |
| DB-06 | `User.tgId Int? @unique` | Остаток от Telegram-модуля; подлежит удалению вместе с пакетом `tg`. |
| DB-07 | Два независимых `PrismaClient` | `PrismaService` (для бизнес-логики) и `new PrismaClient({ adapter })` внутри `createAuth()` — два пула соединений к одной БД. Лучше создать один адаптер/client и инжектить его в Better Auth. |
| DB-08 | `seed.ts` читает `process.env.DATABASE_URL` напрямую | В обход `ConfigService`; при запуске через `bun run db:seed` файл `.env` подгружается флагом `--env-file`, но при запуске из Docker — уже через окружение. Работает, но не единообразно. |
| DB-09 | Seed идемпотентен только по «есть ли данные» | `hasSeedData` проверяет любые строки; `SEED_FORCE=true` делает `deleteMany` всех events → **потеря пользовательских данных**. Для прода нужен безопасный вариант: `upsert` по естественным ключам, force-seed только в dev. |

---

## 6. Авторизация и безопасность

### 6.1. Как это работает на самом деле

`@thallesp/nestjs-better-auth@2.2.5` регистрирует `APP_GUARD` глобально (проверено в `dist/index.mjs:344-349`). Guard:
- получает сессию через `auth.api.getSession({ headers })`;
- если нет `@Public()` / `@OptionalAuth()` → бросает `UNAUTHORIZED`;
- если выставлен `@Roles()` → проверяет `session.user.role`.

**Следствие:** **все** CRUD-эндпоинты закрыты при `AUTH_ENABLED=true`. При этом:

- `front/app/routes/home.tsx:26` делает `fetch("/modules/event-stats")` без cookie и без `credentials: "include"` → **гарантированный 401**;
- на фронте нет ни формы логина, ни вызовов `/api/auth/sign-in/email`, ни `authClient`;
- `better-auth` добавлен в `front/package.json`, но не используется в коде;
- README.md пустой — инструкции, как получить доступ к системе, нет.

**Это главный функциональный разрыв между бэкендом и фронтендом.**

### 6.2. Прочие вопросы безопасности

| ID | Проблема | Рекомендация |
|---|---|---|
| S-01 | `AUTH_ENABLED` читается на этапе загрузки модуля вне DI (`app.module.ts:16`) | Перевести в `forRootAsync`-фабрику или `ConfigService` + `FactoryProvider`, чтобы конфиг был один раз и тестируем. |
| S-02 | При `AUTH_ENABLED=false` Joi всё равно требует secret и URL | Сделать схемы условными: `when("authEnabled", { is: true, then: required() })`. |
| S-03 | `BETTER_AUTH_TRUSTED_ORIGINS` не описан в `.env.example`; `trustedOrigins` может быть `undefined` | Добавить в `.env.example`, явно перечислить origin'а. |
| S-04 | `enableCors()` без параметров | `app.enableCors({ origin: [...], credentials: true, methods: [...] })` + `sameSite` cookies. |
| S-05 | Нет rate limiting на `/api/auth/sign-in` и мутирующих ручках | `@nestjs/throttler` (например 100 req/min на IP, 5 на логин). |
| S-06 | Internal errors отдаются клиенту как `InternalServerErrorException(e)` | Логировать `e` серверу, клиенту — стабильный `{ code, message }` через exception filter. |
| S-07 | Swagger `/docs` открыт без аутентификации | Для внутренней системы — или под тот же guard, или вынести за reverse-proxy. |
| S-08 | Нет проверки `Content-Type`/размера тела для docx/JSON | Добавить `bodyParser` limits. |

---

## 7. Бизнес-логика и реальные баги

### 7.1. `isEventActiveInCurrentMonth` — неверная логика

`back/src/activity/event-date.utils.ts:29-38`:
```ts
return (currentMonth >= startMonth && endDate == null)
    || (endMonth !== null && currentMonth <= endMonth);
```

Вторая ветка **не проверяет нижнюю границу**. Событие, которое начнётся в будущем (например, start = январь 2027, end = март 2027), при `now = ноябрь 2026` считается «активным в текущем месяце» → счётчики в `/modules/event-stats` и `/locations/event-stats` завышены.

**Fix:**
```ts
return currentMonth >= startMonth && (endMonth === null || currentMonth <= endMonth);
```

### 7.2. `isEventWithinRange` теряет многомесячные события

`event-date.utils.ts:12-27`: событие учитывается, только если `earliestStart >= rangeStart && earliestStart <= rangeEnd && endDate <= rangeEnd`. Для отчёта за февраль (`startDate = 01.02`, `endDate = 28.02`) событие «20.01 — 05.03», которое реально проходило в феврале, **не попадёт в отчёт вообще**.

Для отчётности нужна семантика **пересечения интервалов**:
```ts
earliestStart <= rangeEnd && (endDate == null || endDate >= rangeStart)
```

### 7.3. `EventsService.findAll` загружает ВСЕ события в память

`events.service.ts:76-104`: `prisma.event.findMany({ include: ... })` без `where`, затем `.filter()` в JS. При росте архива это станет узким местом. Нужно фильтровать на уровне SQL (`where: { OR: [...] }` по массиву дат) или как минимум добавить пагинацию.

### 7.4. `ReportsService` — проблемы генерации

| ID | Проблема | Детали |
|---|---|---|
| R-01 | **Название месяца может быть неверным** | `reports.service.ts:22-25`: `date.setMonth(month)` на «сегодняшней» дате. 29 ноября 2026 → `setMonth(1)` даёт 29 февраля → переполнение в **1 марта** → `MONTHS[1] === "март"` (и `MONTHS[2]` тоже "март"). Баг зависит от текущего числа месяца. Fix: `new Date(2020, month, 1).toLocaleString("ru-RU", { month: "long" })`. |
| R-02 | Дублирование названий месяцев | `reports.controller.ts:8-21` задаёт `MONTH_NAMES` (с заглавной) отдельно от `MONTHS` в сервисе (со строчной). Два источника истины. |
| R-03 | Разделяемый `PizZip` между запросами | `this.zip` создаётся один раз в конструкторе и переиспользуется в `getDoc()`. `docxtemplater` мутирует состояние zip при рендере → риск гонок при параллельных запросах. Кэшировать нужно `Buffer` шаблона, а `new PizZip(buffer)` создавать на каждый рендер. |
| R-04 | Шаблон читается на импорте модуля | `reports.service.ts:16-20` бросает `Error` при старте приложения, если файл не найден. Пути ищутся относительно `process.cwd()` и `__dirname` — хрупко при изменении рабочей директории. Лучше явно резолвить через `import.meta.url` / injected path. |
| R-05 | Синхронная генерация в request handler | `doc.renderAsync()` + `generate()` блокируют event loop. Для отчётов в.docx это пока терпимо, но при росте — очередь (BullMQ) + фоновые задачи. |
| R-06 | `modulesWithRows[event.moduleId].rows.push(...)` без проверки | `reports.service.ts:86`: если событие ссылается на мягко удалённый модуль (он не попал в `modulesService.search()`), будет `TypeError` → 500. Нужна проверка / fallback «Прочее». |
| R-07 | `emptyRow` через `Proxy` | `reports.service.ts:100-107`: магический прокси, возвращающий `""` для любого ключа. Работает, но нет type-безопасности и малоочевидно для поддержки. Лучше явный объект с теми же ключами. |
| R-08 | Magic numbers `-1`/`0` для participants | `mapParticipantsCount` кодирует «Все желающие вуза/факультета» в числах. Эти значения не описаны в DTO/Swagger — контракт неочевиден. Лучше enum/строка. |

### 7.5. Прочее

| ID | Проблема | Детали |
|---|---|---|
| B-01 | `ModulesService.updateNumbers()` мутирует входной массив | `ids.push(...notPassedIds...)` (line 69) — side-effect в параметре метода. |
| B-02 | `throw new Error()` без сообщения при >100 модулей | `modules.service.ts:72-74` → клиент получит 500 с пустым сообщением вместо 400. |
| B-03 | Автосоздание справочников внутри `EventsService` | `resolveEventTypeId`/`resolveLocationId` создают новые записи «на лету», но `resolveModuleId`/`resolveResponsiblePersonId` — нет. Непоследовательная семантика импорта. Вся цепочка create + insert не обёрнута в `$transaction` → при ошибке остаются «осиротевшие» справочники. |
| B-04 | `BaseService.getIdByName` унаследован `LocationsService` | Ищет только по `name`, игнорируя `isOffline`, хотя уникальность составная `@@unique([name, isOffline])`. При одинаковом названии онлайн/офлайн-площадок результат неопределён. |
| B-05 | Возврат `{ insertedOrRestored: null }` при дубликате | API не сообщает, **почему** не вставил (уже активен vs конфликт). Клиенту невозможно дать внятный UX. |
| B-06 | `deleteOne` возвращает `isDeleted: false` при мягком удалении | `base.service.ts:147`: `{ id, isDeleted: false, isMarkedAsDeleted: true }` — семантика поля вводит в заблуждение. Лучше `{ deleted: true, mode: "soft" \| "hard" }`. |

---

## 8. Фронтенд (фактическое состояние)

Это **скаффолд**, а не приложение:

- 1 роут (`routes.ts` → `home.tsx`), 1 таблица модулей.
- Нет роутов для событий, справочников, отчётов, пользователей.
- Нет интеграции с Better Auth: `authClient` не создан, нет sign-in/sign-up, нет защиты роутов.
- Нет layer для API: `fetch` прямо в `useEffect`, без `loader`, без `react-router` data APIs, без retry, без кэша.
- `ModuleRow` дублирует тип ответа бэкенда вручную.
- Нет unit/E2E тестов.
- `joi` в `dependencies` не используется в коде (вероятно, остаток).
- Бандер: чанк `home-*.js` = **423 kB** (gzip 108 kB) — практически весь HeroUI тяется на одну страницу. Стоит посмотреть tree-shaking/импорты.
- `@heroui/react@2.8.8` + Tailwind v4 + `@plugin "./hero.ts"` — сборка проходит, но это «смешанная» конфигурация; при обновлении HeroUI до v3 API плагина поменяется.
- `vite.config.ts` содержит хак `alias: { "react-dom/server": "react-dom/server.node" }` для prod — рабочий, но требует комментария, почему.
- `ErrorBoundary` в `root.tsx` — дефолтный шаблон React Router на английском, не локализован.
- `home.tsx` явно говорит «Данные берутся из бэкенда, без авторизации» — это **не соответствует реальности** (см. §6.1).

**Рекомендуемый следующий шаг для фронта:** сделать тонкий слой `app/lib/api.client.ts` (typed fetch с cookie `credentials: "include"`), `app/routes/login.tsx`, `<AuthGuard>`/loader-проверку сессии, и только потом строить CRUD-экраны.

---

## 9. Инфраструктура, Docker, CI

### 9.1. Docker

| ID | Проблема | Детали |
|---|---|---|
| D-01 | **`.env` копируется в build-контекст и в образ** | `back/Dockerfile:20` и `front/Dockerfile:20` делают `COPY .env ./`. `.dockerignore` исключает `.env.template`, но **не исключает `.env`**. Секреты (`BETTER_AUTH_SECRET`, пароли БД) остаются в промежуточных слоях образа, даже если в финальный stage не попадают. Fix: добавить `.env` в `.dockerignore`; для Vite-переменных передавать `ARG VITE_API_URL` явно. |
| D-02 | Dev-стадии запускаются от root | `# USER bun` закомментирован в обоих Dockerfile. Для dev — не критично, но единообразие лучше. |
| D-03 | `EXPOSE 5000` в `back/Dockerfile`, а приложение слушает `PORT=3000` | Compose пробрасывает `5000:3000` — работает, но `EXPOSE` вводит в заблуждение. Привести к одному порту. |
| D-04 | `front` зависит от `back` с `condition: service_started` | `service_started` не ждёт готовности API. Первый запрос с фронта может получить connection refused. Добавить healthcheck у `back` и `condition: service_healthy`. |
| D-05 | Entrypoint при каждом старте делает `migrate`/`db push` и seed | `RUN_SEED=false` только в dev; в проде `RUN_SEED` не задан → **seed выполнится при каждом рестарте контейнера**. Сейчас seed идемпотентен по факту наличия данных, но при `SEED_FORCE=true` в окружении — удалит все события. Вынести миграции/seed в отдельный job/шаг деплоя. |
| D-06 | Нет backup-стратегии для Postgres | VOLUME есть, бэкапов/точек восстановления нет. Для отчётности — критично. |

### 9.2. CI/CD

| ID | Проблема | Детали |
|---|---|---|
| C-01 | **`Lint front` падает** | `bun run lint` = `eslint --fix .`; 4 ошибки `no-unsafe-*` не исправляются автофиксом (проверено). PR красный. |
| C-02 | Lint в CI запускается с `--fix` | CI не должен модифицировать код; использовать `eslint .` без `--fix`, а `lint-staged` оставить для pre-commit. |
| C-03 | **Нет тестов ни в одном пакете** | Нет `test`-скриптов, нет spec-файлов, нет шага в CI. Для системы, которая генерирует официальную отчётность, это самый большой риск после auth. |
| C-04 | `dependabot.yaml` игнорирует minor и patch | `update-types: ["version-update:semver-minor", "version-update:semver-patch"]` — безопасные обновления не приходят вообще. Убрать ignore или оставить только major. |
| C-05 | Workflow'ы делают `mv .env.example .env` | Работает, но маскирует проблему `postinstall → prisma generate`. Лучше сделать конфиг опциональным для install/build. |
| C-06 | `docker.yaml` → job `compose` поднимает прод-профиль с фейковым `.env` | Это smoke-test, но он не проверяет реальную готовность API (нет healthcheck'а, см. D-04). |
| C-07 | CodeQL настроен, но без шага сборки | Для JS/TS это допустимо (analyze работает на исходниках), оставить как есть. |

### 9.3. Что хорошо

- Аккуратные `profiles: [prod]` / `!override [dev]` в `compose.yaml`.
- `healthcheck` для Postgres, `depends_on` с условиями.
- Отдельные multi-stage Dockerfile'ы с кэшированием `bun install`.
- Husky + lint-staged, Prettier с `organize-imports` в обоих пакетах.
- CodeQL, Dependabot, сборка multi-arch образов в GHCR.

---

## 10. Telegram-модуль: что осталось и что удалить

Пакет `tg/` уже пустой (только `package.json` без зависимостей), но ссылки остались в 6 местах:

| Файл | Что удалить |
|---|---|
| `package.json:6` | `"tg"` из массива `workspaces` → `["front", "back"]` |
| `lint-staged.config.ts:14-19` | Два правила для `tg/**` |
| `back/Dockerfile:10` | `COPY tg/package.json ./tg/` |
| `front/Dockerfile:10` | `COPY tg/package.json ./tg/` |
| `bun.lock` | Перегенерировать `bun install` после правки workspace'ов (записи `tg@workspace:tg`) |
| `back/prisma/schema.prisma:17` | `tgId Int? @unique` — поле пользователя, специфичное для Telegram (потребует миграции) |
| `.github/workflows/*` | Прямых ссылок на `tg` нет — ничего менять не нужно |

Удаление низкорисковое: зависимостей в `tg/package.json` нет, кода нет. **В текущем запросе я этого не делал** — только зафиксировал в аудите, как вы и просили («пока что аудит»).

---

## 11. Приоритизированный план действий

### P0 — блокирующие (до любой дальнейшей разработки)

1. Починить auth-схему Prisma: `@default(uuid())` для `Session/Account/Verification.id`; убрать `password` из `User` или сделать optional; `role` с `@default(USER)` + `additionalFields` в Better Auth. **Критерий:** успешный `sign-up` → `sign-in` → `GET /modules/event-stats` с cookie возвращает 200.
2. Сделать первую миграцию (`prisma migrate dev --name init`), закоммитить, в entrypoint — только `migrate deploy`. **Критерий:** `prisma migrate status` показывает все миграции применены; `db push` в проде не используется.
3. Сделать минимальный вход на фронте: `authClient`, `login.tsx`, `credentials: "include"`, loader проверки сессии. **Критерий:** пользователь может залогиниться и увидеть таблицу модулей.
4. Починить `isEventActiveInCurrentMonth` и `isEventWithinRange` + покрыть тестами на даты. **Критерий:** будущие события не учитываются; многомесячное событие попадает в отчёт за промежуточный месяц.
5. Починить CI: убрать `--fix` из lint, исправить 4 `no-unsafe-*`. **Критерий:** `bun run lint` в `front` и `back` — зелёный.

### P1 — до прода

6. Включить `strict: true` в `back/tsconfig.json`, устранить ошибки. Убрать `as`-приведения в `base*.service.ts` в пользу Prisma-типов.
7. Переписать маппинг ошибок Prisma в единый exception filter; убрать сравнение по строкам сообщений.
8. Добавить `setGlobalPrefix("api")`, версионирование, `enableShutdownHooks()`, healthcheck, `helmet`, `@nestjs/throttler`.
9. Убрать `.env` из Docker build context; healthcheck для `back`; вынести seed/migrate из entrypoint в отдельный шаг; backup БД.
10. Добавить тесты: unit для `event-date.utils`, `ReportsService`, `BaseService`; e2e для CRUD + auth + report; smoke для docx (сравнение текста/таблиц). Цель — ≥70% coverage на бизнес-логике.
11. Починить `ReportsService`: месяцы через `new Date(2020, m, 1)`, свежий `PizZip` на рендер, защита от событий с удалённым модулем, вынести `MONTH_NAMES` в одно место.
12. Включить роли: admin-плагин Better Auth, `@Roles("ADMIN")` на мутирующие ручки, seeded администратор.

### P2 — качество и рост

13. Общий contracts-пакет (Zod/OpenAPI → типы) между `back` и `front`.
14. Разделить `ActivityModule` на feature-модули (`ModulesModule`, `EventsModule`, `ReportsModule`, `DatabaseModule`).
15. Пагинация и фильтрация событий на уровне SQL, индексы по FK, аудит-поля `createdAt/updatedAt` у `Event`.
16. Очередь генерации отчётов (BullMQ + Redis) и кэш шаблона.
17. Удалить Telegram-артефакты (см. §10) и мёртвый `generate-metadata.ts`.
18. Заполнить README: назначение, локальный запуск, как получить первого пользователя/админа, как читать отчёт.

### Открытые вопросы (нужны для финальных решений по SLO/инфраструктуре)

В духе `senior-backend` — до выбора архитектурных оптимизаций нужно ответить:

1. **Read/write ratio и p99 QPS на год вперёд?** (Ориентир: отчётность ⇒ редкие записи, частые чтения. Если <50 RPS — текущего монолита хватит с большим запасом.)
2. **Тенанси?** (Один вуз/одно профбюро или несколько? Сейчас — single-tenant, в схеме нет `tenantId`.)
3. **Уровень чувствительности данных?** (ФИО ответственных, email — это PII; нужен ли GDPR/152-ФЗ режим?)
4. **Синхронно или асинхронно по умолчанию?** (Сейчас всё синхронно; генерация docx — кандидат в очередь.)
5. **RPO/RTO?** (Для отчётности принимаю ориентир RPO ≤ 24ч, RTO ≤ 4ч — но это **предположение**, нужно подтвердить.)
6. **SLO и владелец error budget?** (Предлагаю p99 < 600 ms для CRUD, < 3 s для генерации отчёта, доступность 99.5% в учебное время — тоже подлежит подтверждению.)
7. **Кто отвечает за администрирование БД и бэкапы?**

---

## 12. Приложение: что запускалось и результаты

| Команда | Результат |
|---|---|
| `bun install --frozen-lockfile` | Успешно (исходно `node_modules` был частично битым) |
| `bun run typecheck` (back) | ✅ 0 ошибок |
| `bun run typecheck` (front) | ✅ 0 ошибок |
| `bun run build` (back) | ✅ `nest build`, 31 файл, 0 ошибок |
| `bun run build` (front) | ✅ client + SSR, клиентский чанк home 423 kB |
| `bun run -b eslint .` (back) | ✅ 0 ошибок |
| `bun run lint` (front, как в CI) | ❌ 4 ошибки `no-unsafe-*` |
| Наличие тестов | ❌ `*.spec.*` / `*.test.*` не найдено |
| Наличие миграций | ❌ `back/prisma/migrations/` отсутствует |

**Итог:** код собирается и проходит тайпчек, но **не проходит CI-линт** и **не работает сценарий «войти → получить данные → сформировать отчёт»** из-за описанных выше дефектов авторизации и логики дат.

---

*Документ подготовлен на основе состояния репозитория на 2026-11-29. Рабочие изменения пользователя не трогались.*
