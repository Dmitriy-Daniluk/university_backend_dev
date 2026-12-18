# ARCHITECTURE — Система управления деятельностью фрилансера

## 1. Архитектура приложения

**Проект:** Freelance Management API — серверная часть системы управления проектной и финансовой деятельностью фрилансера.

**Стек:** Node.js 18+, TypeScript, Express 4, PostgreSQL 15, pg Pool, JWT (jsonwebtoken), bcrypt, winston, Jest + Supertest, Docker + docker-compose.

**Система построена по слоистой (3-tier) архитектуре монолита:**

```
┌─────────────────────────────────────────────────────────────────┐
│  HTTP Layer (Express)                                           │
│  cmd/app/main.ts — middleware pipeline + маршрутизация          │
│  internal/middleware/ — request-id, auth, RBAC, validation,     │
│                          errorHandler                           │
│  internal/controllers/ — 9 HTTP-контроллеров                    │
├─────────────────────────────────────────────────────────────────┤
│  Service Layer (бизнес-логика)                                  │
│  internal/services/ — TaskService, UserService, ClientService,  │
│  ProjectService, CalendarEventService, LeadService,             │
│  TransactionService, AuthService                                │
│  internal/domain/ — доменные ошибки                             │
│  internal/validation/ — DTO-правила (declarative)               │
├─────────────────────────────────────────────────────────────────┤
│  Data Access Layer (репозитории)                                │
│  internal/database/ — UserRepository, ClientRepository,          │
│  ProjectRepository, TaskRepository, CalendarEventRepository,    │
│  LeadRepository, TransactionRepository                          │
│  (pg Pool, параметризованные SQL-запросы)                       │
├─────────────────────────────────────────────────────────────────┤
│  PostgreSQL 15                                                  │
│  7 таблиц: users, clients, projects, tasks, calendar_events,    │
│  leads, transactions                                            │
│  Миграции: SQL-скрипты (001_initial.sql, 003_auth.sql)          │
└─────────────────────────────────────────────────────────────────┘
```

### 1.1. Модель ролей

В системе две роли (поле `users.role`, VARCHAR(20), DEFAULT 'user'):

| Роль | Права |
|---|---|
| `user` (Фрилансер) | Полный CRUD своих ресурсов: клиенты, проекты, задачи, события календаря, лиды, транзакции. Чтение своих сущностей. Создание клиентов (через admin). |
| `admin` (Администратор) | Все права `user` + управление пользователями (POST/PUT/DELETE /users) + создание клиентов (POST /clients) + bypass ownership-проверки на всех ресурсах. |

**Принцип least privilege:** публичные маршруты — только `/health`, `/auth/register`, `/auth/login`. Все остальные — `requireAuth` (JWT) + при необходимости `requireRole('admin')`. Ownership-проверки выполняются в контроллерах: ресурс принадлежит `req.userId` или запрашивающий — `admin`.

### 1.2. Модель использования (use cases)

**Фрилансер (user):**

1. **Регистрация** — POST /auth/register → 201, пароль хранится как bcrypt-hash.
2. **Аутентификация** — POST /auth/login → 200, JWT (HS256, payload `{sub, role}`, TTL из JWT_TTL).
3. **Управление клиентами** — POST /clients (admin-only), GET /clients, GET /clients/:id, DELETE /clients/:id. Ownership: клиент принадлежит `user_id` из JWT.
4. **Управление проектами** — CRUD /projects. Связь: `projects.client_id → clients.id`. Billing types: Hourly / Fixed. Статусы: Lead → In_Progress → Review → Completed / Cancelled.
5. **Управление задачами** — CRUD /tasks + POST /tasks/:id/complete. Бизнес-правила (TaskService): проект должен существовать (404), start_time не в прошлом (400), end_time > start_time (400), повторное завершение → 409 CONFLICT.
6. **Календарь** — CRUD /calendar-events. Связи: user_id, client_id, project_id. События: Scheduled / Completed / Cancelled.
7. **Лиды** — CRUD /leads. Воронка: New → Qualified → Converted / Rejected.
8. **Финансы** — CRUD /transactions. Типы: Income / Expense. Статусы: Pending / Paid / Overdue.

**Администратор (admin):**

1. Все use cases фрилансера.
2. **Управление пользователями** — POST /users (создание), PUT /users/:id, DELETE /users/:id.
3. **Bypass ownership** — доступ к чужим ресурсам без ограничения.

### 1.3. Диаграмма C4 — Container (уровень 2)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         Freelance Management API (System Boundary)         │
│                                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ Health Check │  │ Auth         │  │ Users        │  │ Clients      │  │
│  │ (200/503)    │  │ (JWT)        │  │ (CRUD)       │  │ (CRUD)       │  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  │
│         │                 │                 │                 │           │
│  ┌──────┴───────┐  ┌──────┴───────┐  ┌──────┴───────┐  ┌──────┴───────┐  │
│  │ Projects     │  │ Tasks        │  │ Calendar     │  │ Leads        │  │
│  │ (CRUD)       │  │ (CRUD+done)  │  │ Events       │  │ (CRUD)       │  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  │
│         │                 │                 │                 │           │
│  ┌──────┴───────┐  ┌──────┴──────────────────────┐  ┌────────┴────────┐  │
│  │ Transactions │  │ Service Layer (business)    │  │ Middleware      │  │
│  │ (CRUD)       │  │ + Domain + Validation       │  │ (auth,RBAC,     │  │
│  └──────┬───────┘  └──────────────┬──────────────┘  │  error,logging) │  │
│         │                         │                 └─────────────────┘  │
│  ┌──────┴─────────────────────────┴──────────────┐                       │
│  │ Repository Layer (pg Pool, SQL)               │                       │
│  └──────────────────────┬────────────────────────┘                       │
└─────────────────────────┼─────────────────────────────────────────────────┘
                          │ SQL (TCP)
              ┌───────────┴──────────────┐
              │  PostgreSQL 15           │
              │  7 tables + indexes      │
              └──────────────────────────┘

  [Фрилансер] ──HTTPS──▶ /auth, /users, /clients, /projects, /tasks, ...
  [Администратор] ──HTTPS──▶ все выше + /users (admin-only)
```

**Ключевые взаимодействия:**

| Откуда | Куда | Протокол | Назначение |
|---|---|---|---|
| Клиент (браузер/curl) | Auth Controller | HTTPS, JSON, Bearer JWT | register, login |
| Клиент | Все контроллеры | HTTPS, JSON, Bearer JWT | CRUD сущностей |
| Middleware | Auth Service | in-process | JWT-валидация, RBAC |
| Service Layer | Repository Layer | in-process, TypeScript | бизнес-вызовы → SQL |
| Repository Layer | PostgreSQL | TCP, SQL | параметризованные запросы |
| Health Check | PostgreSQL | TCP, `SELECT 1` | проверка доступности БД |

---

## 2. Сущности предметной области (ERD)

**Соответствует реальным миграциям:** `db/migrations/001_initial.sql` + `db/migrations/003_auth.sql`.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  users                                                                      │
│  ─────────────────────────────────────────────────────────────────────────  │
│  id              SERIAL PRIMARY KEY                                         │
│  email           VARCHAR(255) UNIQUE NOT NULL                               │
│  password_hash   VARCHAR(255) NOT NULL  (bcrypt cost=10)                    │
│  full_name       VARCHAR(255) NOT NULL                                      │
│  hourly_rate     DECIMAL(10,2)                                              │
│  monthly_expenses DECIMAL(10,2)                                             │
│  max_daily_hours INTEGER                                                    │
│  role            VARCHAR(20) NOT NULL DEFAULT 'user'  (003_auth)            │
│  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP                        │
│  ─────────────────────────────────────────────────────────────────────────  │
│  INDEX: idx_users_role (role)                                              │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │ 1
                               │
                               │ N
              ┌────────────────┴──────────────────────────────────────────────┐
              │  clients                                                      │
              │  ───────────────────────────────────────────────────────────  │
              │  id              SERIAL PRIMARY KEY                           │
              │  user_id         INTEGER REFERENCES users(id)                 │
              │  name            VARCHAR(255) NOT NULL                        │
              │  contact_info    TEXT                                         │
              │  source_channel  VARCHAR(100)                                 │
              │  trust_rating    INTEGER                                      │
              │  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP          │
              │  ───────────────────────────────────────────────────────────  │
              │  INDEX: idx_clients_user_id (user_id)                        │
              └──────────────────────┬────────────────────────────────────────┘
                                     │ 1
                                     │
                                     │ N
              ┌──────────────────────┴────────────────────────────────────────┐
              │  projects                                                     │
              │  ───────────────────────────────────────────────────────────  │
              │  id              SERIAL PRIMARY KEY                           │
              │  client_id       INTEGER REFERENCES clients(id)               │
              │  title           VARCHAR(255) NOT NULL                        │
              │  description     TEXT                                         │
              │  billing_type    VARCHAR(50)  (Hourly / Fixed)                │
              │  total_budget    DECIMAL(12,2)                                │
              │  status          VARCHAR(50)  (Lead/In_Progress/Review/       │
              │                                 Completed/Cancelled)          │
              │  deadline        DATE                                         │
              │  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP          │
              │  ───────────────────────────────────────────────────────────  │
              │  INDEX: idx_projects_client_id (client_id)                   │
              └──────────────────────┬────────────────────────────────────────┘
                                     │ 1
                                     │
                                     │ N
              ┌──────────────────────┴────────────────────────────────────────┐
              │  tasks                                                        │
              │  ───────────────────────────────────────────────────────────  │
              │  id              SERIAL PRIMARY KEY                           │
              │  project_id      INTEGER REFERENCES projects(id)              │
              │  title           VARCHAR(255) NOT NULL                        │
              │  description     TEXT                                         │
              │  status          VARCHAR(50)  (Backlog/Todo/In_Progress/      │
              │                                 Review/Done)                  │
              │  start_time      TIMESTAMP                                    │
              │  end_time        TIMESTAMP                                    │
              │  is_all_day      BOOLEAN DEFAULT false                        │
              │  is_recurring    BOOLEAN DEFAULT false                        │
              │  recurrence_rule VARCHAR(100)                                 │
              │  estimated_hours INTEGER                                      │
              │  spent_hours     INTEGER DEFAULT 0                            │
              │  cost            DECIMAL(12,2)                                │
              │  git_commit_sha  VARCHAR(40)                                  │
              │  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP          │
              │  ───────────────────────────────────────────────────────────  │
              │  INDEX: idx_tasks_project_id (project_id)                    │
              └────────────────────────────────────────────────────────────────┘

              ┌────────────────────────────────────────────────────────────────┐
              │  calendar_events                                              │
              │  ───────────────────────────────────────────────────────────  │
              │  id              SERIAL PRIMARY KEY                           │
              │  user_id         INTEGER REFERENCES users(id)                 │
              │  client_id       INTEGER REFERENCES clients(id)               │
              │  project_id      INTEGER REFERENCES projects(id)              │
              │  title           VARCHAR(255) NOT NULL                        │
              │  start_time      TIMESTAMP NOT NULL                           │
              │  end_time        TIMESTAMP                                    │
              │  meeting_link    VARCHAR(255)                                 │
              │  audio_record_url VARCHAR(255)                                │
              │  status          VARCHAR(50)  (Scheduled/Completed/Cancelled) │
              │  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP          │
              │  ───────────────────────────────────────────────────────────  │
              │  INDEX: idx_calendar_events_user_id (user_id)                │
              └────────────────────────────────────────────────────────────────┘

              ┌────────────────────────────────────────────────────────────────┐
              │  leads                                                        │
              │  ───────────────────────────────────────────────────────────  │
              │  id              SERIAL PRIMARY KEY                           │
              │  user_id         INTEGER REFERENCES users(id)                 │
              │  source          VARCHAR(255) NOT NULL                        │
              │  raw_text        TEXT NOT NULL                                │
              │  ai_category     VARCHAR(100)                                 │
              │  priority_score  INTEGER                                      │
              │  status          VARCHAR(50)  (New/Qualified/Converted/       │
              │                                 Rejected)                     │
              │  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP          │
              │  ───────────────────────────────────────────────────────────  │
              │  INDEX: idx_leads_user_id (user_id)                          │
              └────────────────────────────────────────────────────────────────┘

              ┌────────────────────────────────────────────────────────────────┐
              │  transactions                                                 │
              │  ───────────────────────────────────────────────────────────  │
              │  id              SERIAL PRIMARY KEY                           │
              │  project_id      INTEGER REFERENCES projects(id)              │
              │  amount          DECIMAL(12,2) NOT NULL                       │
              │  type            VARCHAR(50)  (Income / Expense)              │
              │  status          VARCHAR(50)  (Pending / Paid / Overdue)      │
              │  payment_date    DATE                                         │
              │  fiscal_receipt_id VARCHAR(100)                               │
              │  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP          │
              │  ───────────────────────────────────────────────────────────  │
              │  INDEX: idx_transactions_project_id (project_id)             │
              └────────────────────────────────────────────────────────────────┘
```

**Связи (все 1:N):**

| Родитель | Детёныш | FK | Смысл |
|---|---|---|---|
| `users` (1) | `clients` (N) | `clients.user_id → users.id` | Фрилансер управляет N клиентами |
| `clients` (1) | `projects` (N) | `projects.client_id → clients.id` | Клиент имеет N проектов |
| `projects` (1) | `tasks` (N) | `tasks.project_id → projects.id` | Проект содержит N задач |
| `projects` (1) | `transactions` (N) | `transactions.project_id → projects.id` | Проект имеет N финансовых транзакций |
| `users` (1) | `calendar_events` (N) | `calendar_events.user_id → users.id` | Фрилансер имеет N событий |
| `users` (1) | `leads` (N) | `leads.user_id → users.id` | Фрилансер управляет N лидами |

**Примечание:** `calendar_events` имеет три FK (user_id, client_id, project_id) — это не M:N, а денормализованная ссылка на контекст события. Основное отношение 1:N: один `user` → N `calendar_events`.

**Нормализация:** все таблицы в 3NF. Каждый неключевой атрибут зависит от всего ключа, не более. Нет транзитивных зависимостей. `billing_type`, `status` — доменные ограничения (ограничиваются приложением через DTO-валидацию, не через CHECK-ограничения — осознанное решение для гибкости миграций).

---

## 3. Ответы на контрольные вопросы

### Вопрос 1. Почему для этой системы выбран монолит вместо микросервисов?

Для системы управления деятельностью одного фрилансера (или небольшой команды) монолит — оптимальный выбор по следующим причинам:

**1. Масштаб и команда.** Пользовательская база — 1–5 человек. Нагрузка: десятки запросов в день. Микросервисы оправданы при масштабе, когда разные команды независимо развивают подсистемы и система обрабатывает тысячи RPS. Здесь это избыточность.

**2. Операционная сложность.** Микросервисы требуют: оркестрацию (Kubernetes/compose), service mesh, распределённый трасинг, отдельный CI/CD на каждый сервис, стратегию межсервисной аутентификации, схему управления конфигурацией. Для одного разработчика это удваивает объём работы без функциональной выгоды.

**3. Транзакционная целостность.** Ключевые операции (создание задачи с проверкой проекта, завершение задачи с проверкой статуса) требуют атомарности. В монолите это один SQL-вызов или `BEGIN...COMMIT` в одном подключении. В микросервисах — Saga-паттерн, eventual consistency, компенсационные транзакции — сложность, которая здесь не нужна.

**4. Наблюдаемость.** В монолите один лог, один health-endpoint, одна точка входа для трейсинга. Микросервисы требуют Jaeger/Zipkin, централизованный лог-агрегатор, корреляцию request-id между сервисами.

**5. Когда микросервисы стали бы оправданы:**
- Более 5 разработчиков, работающих над разными подсистемами параллельно;
- Необходимость независимого масштабирования (например, LLM-адаптер потребляет 80% ресурсов);
- Разные языки/технологии для разных подсистем (Python для ML, Go для высоконагруженного API);
- Требование: падение одного сервиса не должно влиять на остальные (high availability).

**Компромисс:** слоистая архитектура монолита (controller → service → repository) позволяет при необходимости вынести подсистему в отдельный сервис, сохранив интерфейсы.

### Вопрос 2. Какие нормальные формы (1NF, 2NF, 3NF) соблюдены в схеме БД? Как это влияет на производительность?

**1NF (атомарность):** все атрибуты атомарны. `billing_type` — одно значение (Hourly/Fixed), не список. `status` — одно значение из домена. `recurrence_rule` — строка-экспрессия (RFC 5545), а не набор колонок. 

**2NF (полная функциональная зависимость):** все таблицы имеют простой первичный ключ (`id SERIAL`). Нет составных PK, поэтому частичные зависимости невозможны. 

**3NF (отсутствие транзитных зависимостей):**
- `clients` содержит `user_id` (FK), но не `user.full_name` — нет транзитной зависимости `client → user_id → full_name`.
- `projects` содержит `client_id`, но не `client.name` — для получения имени клиента требуется JOIN, но это осознанное решение: `client.name` не меняется часто, JOIN по индексу `idx_clients_user_id` — O(log n).
- `tasks` содержит `project_id`, но не `project.title` — аналогично.

**Влияние на производительность:**

| Аспект | Влияние |
|---|---|
| **JOIN-запросы** | Нормализация требует JOIN для получения связанных данных (например, `SELECT t.*, p.title FROM tasks t JOIN projects p ON t.project_id = p.id`). Индексы на FK-колонках (`idx_tasks_project_id`, `idx_projects_client_id`) делают JOIN O(log n) по B-tree. |
| **Денормализация (осознанная)** | `calendar_events` имеет три FK (user_id, client_id, project_id) — это денормализация для быстрого контекстного доступа без каскадных JOIN. Цена: при переносе клиента к другому фрилансеру нужно обновить `user_id` во всех событиях. |
| **Индексы** | Каждый FK имеет индекс. Это ускоряет JOIN и фильтрацию по владельцу (`WHERE user_id = $1`). Цена: overhead на INSERT/UPDATE (обновление индексов). Для системы с десятками записей в день — пренебрежимо мала. |
| **DECIMAL vs FLOAT** | Финансовые поля (`total_budget`, `amount`, `cost`, `hourly_rate`) — `DECIMAL(10,2)` / `DECIMAL(12,2)`. Точное хранение без плавающей точки. Цена: DECIMAL медленнее FLOAT в арифметике, но для системы с низкой частотой финансовых операций — не критично. |
| **Полигональные индексы** | Не используются (нет гео-запросов). |

**Итог:** схема в 3NF. Производительность обеспечивается индексами на всех FK. Денормализация `calendar_events` — осознанное компромиссное решение.

### Вопрос 3. Какую роль играет слой сервиса (service layer) в этой архитектуре? Что будет, если контроллеры будут обращаться к репозиториям напрямую?

**Роль service layer:**

```
Controller (HTTP) → Service (бизнес-логика) → Repository (SQL)
```

Service layer — **единственное место**, где реализуются:

1. **Бизнес-правила** (TaskService):
   - Проект должен существовать (иначе 404);
   - `start_time` не может быть в прошлом (иначе 400);
   - `end_time > start_time` (иначе 400);
   - Повторное завершение задачи → 409 CONFLICT.

2. **Ownership-проверки** (в контроллерах, но логически часть business-логики):
   - Ресурс принадлежит `req.userId` или запрашивающий — `admin`.

3. **Статусные переходы** (TaskService.complete):
   - Только из `Todo` / `In_Progress` в `Done`;
   - Из `Done` — 409.

4. **Координация нескольких репозиториев** (если понадобится):
   - Например, при создании задачи: `projectRepo.getById()` → проверка → `taskRepo.create()`.

**Что будет без service layer (контроллер → репозиторий напрямую):**

| Проблема | Последствие |
|---|---|
| **Дублирование бизнес-логики** | Правило «end_time > start_time» придётся писать в каждом контроллере, который создаёт задачу. При изменении правила — поиск всех мест. |
| **Тестирование** | Unit-тестирование бизнес-логики без HTTP (supertest) невозможно: нужно мокировать Express-контроллер. С service layer — мокируем только репозиторий (см. `tests/unit/task.service.test.ts`). |
| **Транзакционность** | Если операция требует атомарности (создать задачу + обновить счётчик проекта), без service layer транзакцию придётся координировать в контроллере — смешение HTTP-логики и бизнес-логики. |
| **Переиспользование** | Если та же бизнес-операция нужна из cron-задачи или background-воркера, без service layer придётся дублировать логику. |
| **Разделение ответственностей** | Контроллер отвечает за: парсинг запроса, валидацию DTO, вызов сервиса, формирование ответа. Без service layer он ещё и реализует бизнес-правила — нарушение SRP. |

**Вывод:** service layer — ключевой слой для поддержки, тестирования и расширяемости. Его отсутствие ведёт к «ананасовой архитектуре» (spaghetti), где бизнес-логика разбросана по контроллерам.

### Вопрос 4. Почему на уровне C4 Container достаточно показать только внешние интерфейсы, а не внутреннюю структуру контроллеров?

**Принцип C4:** каждый уровень отвечает на вопрос «кто с кем общается?», а не «как устроено внутри?».

| Уровень | Вопрос | Детальность |
|---|---|---|
| **System Context** | Кто пользователи системы? Какие внешние системы? | Человек + System |
| **Container** | Из каких deploy-единиц состоит система? Как они общаются? | HTTP endpoints, DB, queues |
| **Component** | Из каких модулей состоит контейнер? Как они вызываюгся? | Классы, функции |
| **Code** | Структурный код | Файлы, методы |

**Почему Container не показывает внутреннюю структуру контроллеров:**

1. **Масштаб читателя.** Диаграмма Container предназначена для: нового разработчика (первый день), DevOps (деплой), архитектора (обсуждение). Им нужно понять: «есть API, оно общается с PostgreSQL, аутентификация через JWT». Внутренняя структура `TaskController` (какие методы, какие DTO) — уровень Component/Code.

2. **Изменяемость.** Внутренняя структура контроллера меняется часто (добавление методов, рефакторинг). Внешний интерфейс (HTTP endpoint, метод, формат ответа) — стабильный контракт. Диаграмма Container должна быть устойчивой к изменениям.

3. **Информационная перегрузка.** Если показать все 9 контроллеров с их методами, диаграмма станет нечитаемой. Показываем: «Tasks Controller — CRUD /api/v1/tasks» — достаточно для понимания роли.

4. **Соответствие уровню абстракции.** На уровне Container мы рисуем **deploy-единицы** (что запускается как отдельный процесс/контейнер). В этой системе один контейнер (монolith) + один DB. Внутренние модули — не deploy-единицы.

**Когда нужна детальнее:** на уровне Component — внутри `Service Layer` показать `TaskService`, `ProjectService`, `AuthService` и их вызовы. Но это уже следующая итерация C4.

### Вопрос 5. Как в модели данных представлены связи «один ко многим» (например, пользователь → проекты)? Почему не использованы many-to-many таблицы?

**Представление 1:N:**

```
users (1) ──── clients (N)
              │
              │ 1
              │
              │ N
              projects (N) ──── tasks (N)
                              │
                              │ 1
                              │
                              │ N
                              transactions (N)
```

Связь 1:N реализуется через **внешний ключ в «многой» таблице:**
- `clients.user_id → users.id`
- `projects.client_id → clients.id`
- `tasks.project_id → projects.id`
- `transactions.project_id → projects.id`

**Почему не M:N join-таблицы:**

| Связь | Тип | Обоснование |
|---|---|---|
| `users → clients` | 1:N | Клиент принадлежит одному фрилансеру. Если клиент работает с двумя фрилансерами — это два разных клиента (разные `user_id`). M:N потребовал бы join-таблицу `user_clients`, но семантически это не «связь», а «принадлежность». |
| `clients → projects` | 1:N | Проект относится к одному клиенту. Если проект затрагивает двух клиентов — это два проекта (или осознанная денормализация, как в `calendar_events`). |
| `projects → tasks` | 1:N | Задача выполняется в рамках одного проекта. Разделение задачи между проектами — редкий кейс, который решается на уровне приложения (две задачи в двух проектах). |
| `projects → transactions` | 1:N | Транзакция относится к одному проекту (оплата по проекту). |

**Когда M:N был бы оправдан:**
- **Пользователь → роли** (один пользователь имеет несколько ролей, одна роль у нескольких пользователей) → join-таблица `user_roles(user_id, role_id)`. В этой системе роли — простое поле `users.role` (один пользователь — одна роль), поэтому M:N не нужен.
- **Проект → теги** (у проекта несколько тегов, у тега несколько проектов) → `project_tags(project_id, tag_id)`.
- **Клиент → контакты** (у клиента несколько контактов, контакт может быть общим) → `client_contacts(client_id, contact_id)`.

**Итог:** все связи в этой предметной области — естественные 1:N (принадлежность, иерархия). M:N-таблицы добавили бы сложность без семантической необходимости.

---

## 4. Ключевые архитектурные решения

| Решение | Обоснование | Альтернатива |
|---|---|---|
| **Монолит** | Один разработчик, низкая нагрузка, транзакционная целостность | Микросервисы (избыточны) |
| **3-tier (controller → service → repository)** | Разделение HTTP / бизнес-логики / SQL, тестируемость | MVC без service (спaghetti) |
| **pg Pool + параметризованные SQL** | Без ORM — меньше магии, полный контроль над запросами, быстрая отладка | TypeORM / Prisma (избыточная абстракция для 7 таблиц) |
| **JWT (stateless auth)** | Не требуется сессия на сервере, горизонтальное масштабирование | Session-based (требует sticky sessions или Redis) |
| **bcrypt (cost=10)** | Стандартизированный hash с salt, устойчив к rainbow-table | MD5/SHA-256 (быстрые, уязвимы к brute-force) |
| **SQL-миграции (не TypeORM migrations)** | Простота, читаемость, контроль над DDL | TypeORM migrations (зависимость от ORM) |
| **Winston (structured logging)** | JSON-логи, request-id корреляция, уровень логирования по env | console.log (нет структуры) |
| **Docker + docker-compose** | Воспроизводимость окружения, healthcheck, оркестрация | Bare metal (зависимость от локальной среды) |
| **SERIAL PK (не UUID)** | Компактность (4 байта vs 16), порядок вставки, индексы быстрее | UUID (globally unique, но дороже в JOIN) |
