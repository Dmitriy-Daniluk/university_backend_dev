# Проверка миграций и отката

## Как проверить, что таблицы были созданы

Для проверки, что таблицы были успешно созданы, можно использовать следующие команды:

### 1. Просмотр всех таблиц в БД:
```bash
docker-compose exec db psql -U postgres -d freelance_db -c "\dt"
```

### 2. Проверка структуры конкретной таблицы:
```bash
docker-compose exec db psql -U postgres -d freelance_db -c "\d users"
```

### 3. Проверка количества записей в таблице:
```bash
docker-compose exec db psql -U postgres -d freelance_db -c "SELECT COUNT(*) as user_count FROM users;"
```

### 4. Проверка всех таблиц и их полей:
```bash
docker-compose exec db psql -U postgres -d freelance_db -c "SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name, ordinal_position;"
```

## Как проверить откат миграций

Поскольку в нашем случае контейнер миграции запускается один раз и завершает работу после применения миграций, для проверки отката нужно будет:

1. **Создать резервную копию БД** перед откатом (если нужно сохранить данные)
2. **Удалить текущую БД** (если не нужна)
3. **Запустить миграцию отката** через Docker Compose

### Как выполнить откат миграций:

1. **Остановка всех контейнеров:**
```bash
docker-compose down
```

2. **Удаление тома БД (если нужно начать с нуля):**
```bash
docker volume rm lr3-4_postgres_data
```

3. **Запуск проекта с откатом миграции:**
   - В данном случае миграция применяется автоматически при запуске проекта
   - Если нужно выполнить откат, необходимо изменить логику в миграционном контейнере

Однако, для демонстрации работы миграций в среде Docker Compose, обычно откат миграций делается следующим образом:

### Для ручного управления миграциями:

1. **Посмотреть текущий статус миграций:**
```bash
docker-compose run --rm migrate status
```

2. **Откатить все миграции:**
```bash
docker-compose run --rm migrate down
```

3. **Проверить, что таблицы удалены:**
```bash
docker-compose exec db psql -U postgres -d freelance_db -c "\dt"
```

## Текущее состояние

### Таблицы, созданные миграцией:
1. users (пользователи)
2. clients (клиенты)
3. projects (проекты)
4. tasks (задачи)
5. calendar_events (события календаря)
6. leads (лиды)
7. transactions (транзакции)
8. schema_migrations (таблица миграций)

### Проверка существующих данных:
```bash
# Проверить количество записей в каждой таблице
docker-compose exec db psql -U postgres -d freelance_db -c "SELECT 'users' as table_name, COUNT(*) as count FROM users UNION ALL SELECT 'clients', COUNT(*) FROM clients UNION ALL SELECT 'projects', COUNT(*) FROM projects UNION ALL SELECT 'tasks', COUNT(*) FROM tasks UNION ALL SELECT 'calendar_events', COUNT(*) FROM calendar_events UNION ALL SELECT 'leads', COUNT(*) FROM leads UNION ALL SELECT 'transactions', COUNT(*) FROM transactions;"
```

### Проверка структуры таблицы users:
```bash
docker-compose exec db psql -U postgres -d freelance_db -c "\d users"
```

## Рекомендации

1. **Для тестирования отката миграций:**
   - Сначала создайте резервную копию БД
   - Используйте отдельную среду для тестирования
   - Обязательно проверяйте целостность данных перед откатом

2. **Для демонстрации:**
   - Достаточно проверить, что таблицы созданы корректно
   - Проверить, что приложение подключено к БД
   - Проверить работоспособность health check эндпоинта

3. **Безопасность:**
   - Не откатывайте миграции в продакшене без предварительной проверки
   - Всегда резервируйте данные перед откатом
   - Используйте откаты только в контролируемой среде