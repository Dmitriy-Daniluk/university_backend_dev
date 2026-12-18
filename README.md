# Система управления проектами

Система управления проектами с веб-интерфейсом и REST API.

## Структура проекта

- `cmd/app/main.ts` - основной файл приложения
- `internal/controllers/` - контроллеры для всех сущностей
- `internal/database/` - репозитории для всех сущностей
- `internal/models/` - модели для всех сущностей
- `public/` - веб-интерфейс
- `db/init.sql` - инициализация базы данных
- `scripts/migrate.js` - скрипт миграций

## Запуск приложения

Для запуска приложения с использованием Docker:

```bash
# Сборка и запуск контейнеров
docker-compose up --build

# Остановка контейнеров
docker-compose down
```

После запуска приложение будет доступно по адресу:
- Веб-интерфейс: http://localhost:3000
- API: http://localhost:3000/api/v1

## База данных

- Хост: localhost
- Порт: 5432
- Имя базы: myapp
- Пользователь: postgres
- Пароль: password

## Основные функции

- Управление пользователями
- Управление клиентами
- Управление проектами
- Управление задачами
- Управление календарными событиями
- Управление лидами
- Управление транзакциями

## API эндпоинты

Все API эндпоинты доступны по адресу `/api/v1/`:
- GET `/users` - получение списка пользователей
- GET `/clients` - получение списка клиентов
- GET `/projects` - получение списка проектов
- GET `/tasks` - получение списка задач
- GET `/calendar` - получение календарных событий
- GET `/leads` - получение лидов
- GET `/transactions` - получение транзакций

Каждая сущность имеет полный набор CRUD операций.

## ЛР 7 — сервисный слой и CRUD REST API

### Что сделано

Проект Lab 6 (контроллеры вызывали репозитории напрямую) дополнен сервисным слоем:

1. **T1 — Полный CRUD сущности (Project)**:
   - `POST /api/v1/projects` — создание (валидация: `client_id` и `title` обязательны)
   - `GET /api/v1/projects/:id` — получение по ID (404, если не найдено)
   - `GET /api/v1/projects` — список (пагинация `?limit=&offset=`)
   - `PUT /api/v1/projects/:id` — частичное обновление
   - `DELETE /api/v1/projects/:id` — удаление (409, если у проекта есть задачи)

2. **T2 — Операция изменения состояния (Task)**:
   - `POST /api/v1/tasks` — создание задачи
   - `GET /api/v1/tasks/:id` — получение по ID
   - `POST /api/v1/tasks/:id/complete` — перевод задачи в статус `Done` (409, если уже выполнена)

3. **T3 — Бизнес-правила** (≥3):
   - `start_time` задачи не может быть в прошлом
   - `end_time` задачи не может быть раньше `start_time`
   - Проект нельзя удалить, если у него есть задачи
   - Повторное завершение задачи (статус `Done`) — ошибка `409 Conflict`
   - Создание задачи для несуществующего проекта — `404 Not Found`

4. **T4 — Внедрение зависимостей (DI)**:
   - Сервисы (`ProjectService`, `TaskService`) получают репозитории и часы (`IClock`) через конструктор
   - Репозитории и часы создаются в `cmd/app/main.ts` и передаются в сервисы
   - Часы — интерфейс `IClock`, в продакшене `SystemClock`, в тестах — фиксированная дата

5. **T5 — DTO-типы**:
   - `internal/dto/project.dto.ts` — `CreateProjectRequest`, `UpdateProjectRequest`, `ProjectResponse`
   - `internal/dto/task.dto.ts` — `CreateTaskRequest`, `TaskResponse`
   - Входящие данные валидируются перед обработкой; исходящие — сериализуются

6. **T6 — Централизованная обработка ошибок**:
   - `internal/domain/errors.ts` — `ErrNotFound`, `ErrInvalidInput`, `ErrConflict`, `ErrInternal`
   - `internal/middleware/error-handler.ts` — маппинг:
     - `ErrNotFound` → `404`, `ErrInvalidInput` → `400`, `ErrConflict` → `409`, `ErrInternal` → `500`
   - Формат ошибки: `{"status":"error","error":"<Code>","message":"<текст>"}`

7. **T7 — Unit-тесты**:
   - `tests/unit/task.service.test.ts` — 10 тестов:
     - создание задачи (успех, валидация, past start_time, bad project)
     - завершение задачи (успех, повторное завершение → conflict, not found)
     - получение задачи (успех, not found)
   - Репозитории и часы — мок-объекты (in-memory), база не требуется
   - Запуск: `npm test`

### Запуск и проверка

```bash
# Сборка и запуск
docker compose up --build

# Проверка (П1–П9)
curl http://localhost:8080/api/v1/health
curl -X POST http://localhost:8080/api/v1/projects -H "Content-Type: application/json" -d '{"client_id":"1","title":"LR7 Project"}'
curl http://localhost:8080/api/v1/projects/11
curl -X POST http://localhost:8080/api/v1/tasks -H "Content-Type: application/json" -d '{"project_id":"11","title":"LR7 Task","start_time":"2027-01-15T10:00:00Z"}'
curl -X POST http://localhost:8080/api/v1/tasks/10/complete
curl -X POST http://localhost:8080/api/v1/tasks/10/complete   # 409
curl -X DELETE http://localhost:8080/api/v1/projects/11       # 409 (есть задачи)

# Unit-тесты
npm test
```

### Структура (новое для ЛР 7)

```
internal/
  dto/                  — DTO-типы (T5)
    project.dto.ts
    task.dto.ts
  domain/
    errors.ts           — доменные ошибки (T6)
  services/             — сервисный слой (T1–T3)
    project.service.ts
    task.service.ts
  middleware/
    error-handler.ts    — централизованная обработка ошибок (T6)
  utils/
    clock.ts            — IClock + SystemClock (T4)
tests/
  unit/
    task.service.test.ts — unit-тесты с моками (T7)
```

## ЛР 8 — Валидация и обработка ошибок

**Полный отчёт:** [Lab8_Report.md](Lab8_Report.md) — цель, теория, что реализовано (В1–В8), изменения в коде, тестирование, как запустить офлайн, выводы, **ответы на все 8 контрольных вопросов**.

### Что сделано

1. **В1 — Declarative-валидация (DTO)**:
   - `internal/validation/rules.ts` — декларативные правила: `required`, `isString`, `isNumber`, `isBoolean`, `isDate`, `isUuid`, `maxLength`, `min`, `max`, `oneOf`, `crossField`, `unknownFields`
   - `internal/validation/dtos.ts` — DTO-валидация для всех create/update операций (14 DTO): обязательные поля, типы, диапазоны, длины, UUID, даты
   - `internal/middleware/validate-body.middleware.ts` — middleware `validateBody(dto)`: проверяет тело запроса по правилам DTO; ошибки — `400 VALIDATION_ERROR` с деталями `[{field, issue}]`
   - `internal/middleware/validate-query.middleware.ts` — `validateQuery` (limit/offset) и `validateIdParam` (id в URL): в схеме все таблицы — `INTEGER` serial PK (см. `db/migrations/001_initial.sql`), поэтому `:id` должен быть положительным целым числом; не-целое → `400 VALIDATION_ERROR`
   - `internal/middleware/json-body.middleware.ts` — `jsonBody()`: парсит JSON с `limit: 1mb`; битый JSON → `400 MALFORMED_JSON`

2. **В2 — Кросс-поля (cross-field rules)**:
   - `CreateTaskDto` и `CreateCalendarEventDto` — правило `crossField`: `end_time > start_time`, отдельное сообщение «должен быть позже start_time»
   - Проверка выполняется на этапе валидации (до контроллера), не в бизнес-логике

3. **В3 — Единый формат ошибок**:
   - `internal/middleware/error-handler.ts` — `errorHandler` и `notFoundHandler`
   - Тело ошибки: `{error: {code, message, details?, requestId, timestamp}}`
   - Коды: `VALIDATION_ERROR`, `MALFORMED_JSON`, `NOT_FOUND`, `CONFLICT`, `INVALID_INPUT`, `INTERNAL_ERROR`

4. **В4 — Структурированная обработка malformed JSON**:
   - `jsonBody()` перехватывает ошибки парсинга → `400 MALFORMED_JSON` с деталями
   - Неизвестные поля в теле → `400 MALFORMED_JSON` (поле в `details`)

5. **В5 — Все ошибки через `next(err)`**:
   - Контроллеры не формируют `res.status(4xx)` для бизнес-ошибок — только `next(err)`
   - Доменные ошибки (`ErrNotFound`, `ErrAlreadyExists`, `ErrConflict`, `ErrInvalidInput`) маппятся в `errorHandler`
   - `errorHandler` — единственный место, где ошибка → HTTP-ответ

6. **В6 — 500 без утечки**:
   - `500 INTERNAL_ERROR` — сообщение «Внутренняя ошибка сервера» (общее, без причины)
   - Полная ошибка + stack пишутся в лог (winston) с `requestId`

7. **В7 — X-Request-Id**:
   - `internal/middleware/request-id.middleware.ts` — `requestId` на каждом запросе
   - Если клиент прислал `X-Request-Id` (строка 1–128) — используется, иначе генерируется `crypto.randomUUID()`
   - Заголовок `X-Request-Id` возвращается в каждом ответе; `requestId` попадает в тело ошибки и в логи

8. **В8 — HTTP-тесты без БД (≥4)**:
   - `tests/lr8.validation.errors.test.ts` — 10 тестов (supertest, без pg):
     - V1: пустое тело → 400 с деталями по полям
     - V1: невалидные типы → 400 со всеми ошибками
     - V4: битый JSON → 400 MALFORMED_JSON
     - V1: неизвестное поле → 400 MALFORMED_JSON
     - V2: end_time ≤ start_time → 400 с сообщением о диапазоне
     - V6: неизвестный маршрут → 404 NOT_FOUND
     - V6: не-celoe :id → 400 VALIDATION_ERROR (схема: INTEGER id)
     - V7: X-Request-Id генерируется / передаётся
     - V7: 500 INTERNAL_ERROR без утечки stack

### OpenAPI — схема ошибок

```yaml
components:
  schemas:
    Error:
      type: object
      required: [error]
      properties:
        error:
          type: object
          required: [code, message, requestId, timestamp]
          properties:
            code:
              type: string
              enum: [VALIDATION_ERROR, MALFORMED_JSON, NOT_FOUND, CONFLICT, INVALID_INPUT, INTERNAL_ERROR]
            message:
              type: string
            details:
              type: array
              items:
                type: object
                required: [field, issue]
                properties:
                  field:
                    type: string
                  issue:
                    type: string
            requestId:
              type: string
            timestamp:
              type: string
              format: date-time
    FieldIssue:
      type: object
      required: [field, issue]
      properties:
        field:
          type: string
        issue:
          type: string
```

Ответы ошибок для всех эндпоинтов:

```yaml
responses:
  '400':
    description: Ошибка валидации (VALIDATION_ERROR / MALFORMED_JSON)
    content:
      application/json:
        schema:
          $ref: '#/components/schemas/Error'
  '404':
    description: Ресурс не найден (NOT_FOUND)
    content:
      application/json:
        schema:
          $ref: '#/components/schemas/Error'
  '409':
    description: Конфликт (CONFLICT)
    content:
      application/json:
        schema:
          $ref: '#/components/schemas/Error'
  '500':
    description: Внутренняя ошибка сервера (INTERNAL_ERROR)
    content:
      application/json:
        schema:
          $ref: '#/components/schemas/Error'
```

### Структура (новое для ЛР 8)

```
internal/
  validation/
    rules.ts            — декларативные правила валидации (В1)
    dtos.ts             — DTO-валидация для всех сущностей (В1, В2)
  middleware/
    request-id.middleware.ts   — X-Request-Id (В7)
    validate-body.middleware.ts — валидация тела (В1, В4)
    validate-query.middleware.ts — валидация query/params (В1)
    json-body.middleware.ts    — парсинг JSON с ошибками (В4)
    error-handler.ts           — единый обработчик ошибок (В3, В5, В6)
tests/
  lr8.validation.errors.test.ts — HTTP-тесты без БД (В8)
```

### Скриншоты

| # | Файл | Содержимое |
|---|---|---|
| 1 | `screenshots/01-health-check.png` | Health check: 200 OK |
| 2 | `screenshots/02-users-list.png` | `GET /api/v1/users?limit=3` — 200, 3 пользователя |
| 3 | `screenshots/03-validation-error.png` | `GET /api/v1/users/abc` — 400 VALIDATION_ERROR |

### Запуск и проверка (ЛР 8)

```bash
# Сборка
npm run build

# HTTP-тесты без БД
npx jest tests/lr8.validation.errors.test.ts

# Проверка (П1–П9)
curl -X POST http://localhost:8080/api/v1/users -H "Content-Type: application/json" -d '{}'
# → 400 VALIDATION_ERROR с details

curl -X POST http://localhost:8080/api/v1/clients -H "Content-Type: application/json" -d '{"name":'
# → 400 MALFORMED_JSON

curl -X POST http://localhost:8080/api/v1/leads -H "Content-Type: application/json" -d '{"unexpected": true}'
# → 400 MALFORMED_JSON (неожиданное поле)

curl http://localhost:8080/api/v1/unknown
# → 404 NOT_FOUND

curl -H "X-Request-Id: test-123" http://localhost:8080/api/v1/unknown
# → заголовок X-Request-Id: test-123 в ответе
```

## ЛР 9 — Аутентификация и авторизация (JWT + RBAC)

**Полный отчёт:** [Lab9_Report.md](Lab9_Report.md) — цель, матрица доступа, коды ошибок, фрагменты кода, тестирование, P1–P9, выводы.

### Что сделано

1. **А1 — JWT_SECRET + JWT_TTL (env)**:
   - `.env` / `.env.example` / `docker-compose.yml`: `JWT_SECRET` (секрет HS256), `JWT_TTL=1h`
   - `internal/config/config.ts`: `config.jwtSecret`, `config.jwtTtl`

2. **А2 — POST /api/v1/auth/register**:
   - Тело: `{email, password (≥8), full_name}` — валидация `RegisterUserDto`
   - Уникальный email → `409 CONFLICT`
   - Пароль хешируется `bcrypt` (cost 10), в ответе `201` без password / password_hash
   - Роль по умолчанию: `user`

3. **А3 — POST /api/v1/auth/login**:
   - Тело: `{email, password}` — валидация `LoginUserDto`
   - Успех → `200 {accessToken, tokenType: 'Bearer', expiresIn, user}`
   - Ошибка → `401 UNAUTHORIZED` «Неверный email или пароль» (единое сообщение, нет enumeration)

4. **А4 — Bearer middleware**:
   - `internal/middleware/auth.middleware.ts` → `requireAuth(authService)`
   - Заголовок `Authorization: Bearer <jwt>`; битая подпись / expired → `401`
   - Успех: `req.userId` (sub) и `req.role` доступны контроллеру

5. **А5 — Публичные vs защищённые**:
   - Публичные: `/health`, `/api/v1/auth/register`, `/api/v1/auth/login`
   - Всё остальное `/api/v1/*` — только с валидным Bearer-токеном → иначе `401`

6. **А6 — RBAC (admin-only)**:
   - `requireRole(authService, 'admin')` — `403 FORBIDDEN` для роли `user`
   - `POST /api/v1/clients` — только admin
   - `POST /api/v1/users` — только admin

7. **А7 — Ownership (владелец ресурса)**:
   - `clients.user_id`, `leads.user_id`, `calendar_events.user_id`
   - `GET /:id` и `DELETE /:id` — `403 FORBIDDEN`, если `user_id` ≠ `req.userId`
   - Admin bypass: `role === 'admin'` — доступ к любому ресурсу
   - `users`: `GET/PUT/DELETE /:id` — только себя или admin

8. **А8 — HTTP-тесты (≥4)**:
   - `tests/lr9.auth.test.ts` — 10 тестов:
     - register 201 (без password), дубликат 409
     - login: неверный пароль 401, верный 200 + токен (3 части JWT)
     - без Authorization → 401, битый Bearer → 401
     - POST /clients как user → 403, как admin → 201
     - чужой клиент → 403, admin bypass → 200

### Матрица доступа

| Ресурс | user | admin |
|--------|------|-------|
| `POST /auth/register` | ✅ | ✅ |
| `POST /auth/login` | ✅ | ✅ |
| `GET /users` | ✅ | ✅ |
| `GET /users/:id` | ✅ (только себя) | ✅ (любой) |
| `POST /users` | ❌ 403 | ✅ |
| `PUT /users/:id` | ✅ (только себя) | ✅ (любой) |
| `DELETE /users/:id` | ✅ (только себя) | ✅ (любой) |
| `GET /clients` | ✅ | ✅ |
| `GET /clients/:id` | ✅ (свой) | ✅ (любой) |
| `POST /clients` | ❌ 403 | ✅ |
| `DELETE /clients/:id` | ✅ (свой) | ✅ (любой) |
| `GET/POST/PUT/DELETE /projects` | ✅ | ✅ |
| `GET/POST/DELETE /tasks` | ✅ | ✅ |
| `GET/POST/DELETE /transactions` | ✅ | ✅ |
| `GET /calendar-events` | ✅ | ✅ |
| `GET /calendar-events/:id` | ✅ (своё) | ✅ (любое) |
| `POST /calendar-events` | ✅ | ✅ |
| `DELETE /calendar-events/:id` | ✅ (своё) | ✅ (любое) |
| `GET /leads` | ✅ | ✅ |
| `GET /leads/:id` | ✅ (свой) | ✅ (любой) |
| `POST /leads` | ✅ | ✅ |
| `DELETE /leads/:id` | ✅ (свой) | ✅ (любой) |

### Коды ошибок (ЛР 9)

| Код | HTTP | Когда |
|-----|------|-------|
| `UNAUTHORIZED` | 401 | нет токена / битый / expired / неверный пароль |
| `FORBIDDEN` | 403 | не та роль / чужой ресурс |
| `CONFLICT` | 409 | дубликат email при register |
| `VALIDATION_ERROR` | 400 | невалидное тело (password < 8, нет email) |

### OpenAPI — bearerAuth

```yaml
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: JWT access token (HS256, TTL 1h)

security:
  - bearerAuth: []

paths:
  /api/v1/auth/register:
    post:
      security: []  # public
      responses:
        '201': {description: Пользователь создан}
        '409': {description: CONFLICT — email занят}
        '400': {description: VALIDATION_ERROR}
  /api/v1/auth/login:
    post:
      security: []  # public
      responses:
        '200': {description: accessToken + tokenType + expiresIn + user}
        '401': {description: UNAUTHORIZED — неверный email или пароль}
  /api/v1/clients:
    post:
      security:
        - bearerAuth: []
      responses:
        '201': {description: Клиент создан (admin)}
        '401': {description: UNAUTHORIZED}
        '403': {description: FORBIDDEN — требуется роль admin}
```

### Структура (новое для ЛР 9)

```
db/migrations/
  003_auth.sql            — role column + bcrypt-хэши для seed-пользователей
internal/
  domain/
    errors.ts             — +ErrUnauthorized (401), ErrForbidden (403)
  services/
    auth.service.ts       — register, login, verifyToken, issueToken (bcrypt + JWT)
  controllers/
    auth.controller.ts    — POST /auth/register (201), POST /auth/login (200)
  middleware/
    auth.middleware.ts    — requireAuth (Bearer → 401), requireRole (RBAC → 403)
  validation/
    dtos.ts               — +RegisterUserDto, +LoginUserDto
tests/
  lr9.auth.test.ts        — 10 HTTP-тестов (А8)
```

### Запуск и проверка (ЛР 9)

```bash
# Сборка
npm run build

# HTTP-тесты (нужна БД)
npx jest tests/lr9.auth.test.ts

# Проверка P1–P9
# P1: register → 201
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@lr9.ru","password":"password123","full_name":"Test"}'
# → 201 {"id":4,"email":"test@lr9.ru","full_name":"Test","role":"user"}

# P2: дубликат → 409
# → 409 CONFLICT

# P3: login неверный пароль → 401
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@lr9.ru","password":"wrongpass99"}'
# → 401 "Неверный email или пароль"

# P4: login верный → 200 + токен
# → 200 {"accessToken":"eyJ...","tokenType":"Bearer","expiresIn":"1h","user":{...}}

# P5: без Authorization → 401
curl http://localhost:3001/api/v1/users
# → 401 UNAUTHORIZED

# P6: битый Bearer → 401
curl http://localhost:3001/api/v1/users -H "Authorization: Bearer abc.def.ghi"
# → 401 UNAUTHORIZED

# P7: admin-op как user → 403
# → 403 FORBIDDEN "Недостаточно прав: требуется роль admin"

# P8: admin-op как admin → 201
# → 201

# P9: чужой ресурс → 403
# → 403 FORBIDDEN "Это чужой ресурс"
```

### Скриншоты

| # | Файл | Содержимое |
|---|---|---|
| 1 | `screenshots/01-p1-register-201.png` | P1: register → 201, без password |
| 2 | `screenshots/02-p5-no-auth-401.png` | P5: без Authorization → 401 |
| 3 | `screenshots/03-p7-admin-as-user-403.png` | P7: POST /clients как user → 403 |
| 4 | `screenshots/04-p9-foreign-resource-403.png` | P9: чужой клиент → 403 |

## ЛР 10 — Тестирование, наблюдаемость и сборка проекта

### Архитектура и стек

**Стек:** Node.js 18+, TypeScript, Express 4, PostgreSQL 15, TypeORM, JWT (jsonwebtoken), bcrypt, winston, Jest + Supertest, Docker.

**Архитектура (слои):**

```
cmd/app/main.ts          — точка входа: middleware pipeline + маршрутизация
internal/
  controllers/           — HTTP-слой: парсинг запроса, вызов сервиса, формат ответа
  services/              — бизнес-логика: правила, статусы, ownership (Т3 ЛР7, А2–А7 ЛР9)
  database/              — репозитории: SQL-запросы (pg Pool), CRUD
  domain/                — доменные ошибки (ErrNotFound, ErrConflict, ErrUnauthorized, ...)
  validation/            — декларативные DTO-правила (В1–В2 ЛР8)
  middleware/            — request-id, auth, RBAC, validateBody, errorHandler (В3–В7)
  config/                — конфигурация из env
  models/                — типы данных (User, Client, Project, Task, ...)
  dto/                   — DTO-схемы (запросы/ответы)
  utils/                 — IClock, logger (winston)
db/migrations/           — SQL-миграции (001_initial, 002_..., 003_auth)
tests/                   — unit + integration + E2E тесты
openapi.yaml             — OpenAPI 3.0.3 спецификация API
```

**Middleware pipeline (порядок):**
1. `requestId` — генерация/принятие X-Request-Id, access log (method, path, status, latency_ms, userId)
2. `jsonBody` — парсинг JSON, MALFORMED_JSON → 400
3. `express.static` — статика (public/)
4. Роуты (public: `/health`, `/auth/*`; protected: requireAuth + requireRole)
5. `notFoundHandler` — 404 NOT_FOUND
6. `errorHandler` — единый обработчик ошибок (В5: единственный путь ошибка → HTTP)

### Переменные окружения

| Переменная | Описание | По умолчанию | Обязательна |
|---|---|---|---|
| `HTTP_PORT` | Порт HTTP-сервера | `8080` | Нет |
| `DB_HOST` | Хост PostgreSQL | `localhost` | Нет |
| `DB_PORT` | Порт PostgreSQL | `5432` | Нет |
| `DB_USER` | Пользователь БД | `postgres` | Нет |
| `DB_PASSWORD` | Пароль БД | `postgres` | Нет |
| `DB_NAME` | Имя базы данных | `project_db` | Нет |
| `DB_MAX_CONNS` | Макс. соединений в пуле | `10` | Нет |
| `DATABASE_URL` | Альтернативный способ: полная connection string | — | Нет |
| `JWT_SECRET` | Секрет JWT (HS256) | `dev-secret-change-in-production` | **Да** (в prod) |
| `JWT_TTL` | Время жизни токена | `1h` | Нет |
| `APP_NAME` | Имя приложения (лог) | `Freelance System API` | Нет |
| `APP_ENV` | Окружение (development/production) | `development` | Нет |

> ⚠️ `JWT_SECRET` **обязателен** в production. В development используется значение по умолчанию.

### Тестирование

| Тип | Файл | Описание | Тестов |
|---|---|---|---|
| Unit | `tests/unit/task.service.test.ts` | Бизнес-логика TaskService (моки, без БД) | 8 |
| Unit | `tests/unit/validation.test.ts` | DTO-валидация (без БД, без HTTP) | 9 |
| Integration | `tests/integration.test.ts` | HTTP-интеграция (register, login, CRUD) | — |
| Integration | `tests/lr8.validation.errors.test.ts` | Валидация и ошибки (без БД) | 10 |
| Integration | `tests/lr9.auth.test.ts` | Аутентификация и RBAC (нужна БД) | 10 |
| E2E | `tests/e2e.test.ts` | Сквозной сценарий: register → login → create → read → conflict → delete | 10 |

**Запуск всех тестов:**
```bash
npm test
```

**Запуск отдельных тестов:**
```bash
npx jest tests/unit/                  # только unit-тесты
npx jest tests/e2e.test.ts            # только E2E (нужна БД)
npx jest tests/lr8.validation.errors.test.ts  # валидация (без БД)
npx jest tests/lr9.auth.test.ts       # аутентификация (нужна БД)
```

### Наблюдаемость (observability)

**Access log** — каждый запрос логируется (winston):
```json
{"method":"POST","path":"/api/v1/tasks","status":201,"latency_ms":12.34,"requestId":"uuid","userId":1}
```
- `requestId` — сквозной идентификатор (X-Request-Id)
- `latency_ms` — время выполнения запроса (мс)
- `userId` — ID пользователя (если запрос авторизован)
- `Authorization` и пароли в логи **не попадают**

**Health check** — `GET /api/v1/health`:
- `200 {"status":"UP","db":"UP"}` — приложение и БД доступны
- `503 {"status":"DOWN","db":"DOWN"}` — БД недоступна

**Docker healthcheck** — в `docker-compose.yml`:
- `db` — `pg_isready` (интервал 5s, retries 10)
- `app` — `wget -qO- http://localhost:3000/api/v1/health` (интервал 10s, retries 5)
- `app` зависит от `migrate` (condition: service_completed_successfully)
- `migrate` зависит от `db` (condition: service_healthy)

### OpenAPI

Полная спецификация API: [`openapi.yaml`](openapi.yaml) — все эндпоинты, DTO, bearerAuth, коды ошибок.

Проверка валидностью:
```bash
# Валидация OpenAPI-спецификации
npx @redocly/cli lint openapi.yaml
```

### Сборка и деплой

```bash
# Сборка
npm run build

# Запуск (Docker)
docker-compose up --build

# Запуск (локально, нужна БД)
npm run dev
```

### Проверка (П1–П5)

```bash
# П1: health check — 200 UP/UP
curl http://localhost:3000/api/v1/health
# → {"status":"UP","db":"UP"}

# П2: health check при недоступной БД — 503 DOWN/DOWN
# (остановить БД, повторить запрос)
curl http://localhost:3000/api/v1/health
# → {"status":"DOWN","db":"DOWN"}

# П3: access log — latency_ms и requestId в логах
curl http://localhost:3000/api/v1/health
# (проверить вывод winston: method, path, status, latency_ms, requestId)

# П4: E2E-тест — сквозной сценарий
npx jest tests/e2e.test.ts
# → 10 тестов, включая 409 CONFLICT и 404 NOT_FOUND после DELETE

# П5: OpenAPI — валидация спецификации
npx @redocly/cli lint openapi.yaml
# → 0 errors, 0 warnings
```

### Структура (новое для ЛР 10)

```
openapi.yaml                     — OpenAPI 3.0.3 спецификация (F6)
tests/
  e2e.test.ts                    — сквозной E2E-тест (F4)
  unit/
    validation.test.ts           — unit-тесты DTO-валидации (F5)
docker-compose.yml               — healthcheck для db и app (F3)
internal/
  controllers/
    health.controller.ts         — 200 UP/UP, 503 DOWN/DOWN (F1)
  middleware/
    request-id.middleware.ts     — access log с latency_ms, userId (F2)
README.md                        — документация: env, архитектура, тесты (F7)
```