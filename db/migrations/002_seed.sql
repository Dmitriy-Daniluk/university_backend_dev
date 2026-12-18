-- Migration 002: Seed demo data (idempotent — skips if already present)

INSERT INTO users (email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours)
SELECT 'admin@example.com', '$2b$10$example_hash', 'Администратор', 100.00, 2000.00, 8
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@example.com');

INSERT INTO users (email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours)
SELECT 'user1@example.com', '$2b$10$example_hash', 'Пользователь 1', 80.00, 1500.00, 8
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'user1@example.com');

INSERT INTO users (email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours)
SELECT 'user2@example.com', '$2b$10$example_hash', 'Пользователь 2', 90.00, 1800.00, 8
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'user2@example.com');

INSERT INTO clients (user_id, name, contact_info, source_channel, trust_rating)
SELECT 1, 'Клиент 1', 'info@client1.ru', 'Реклама', 85
WHERE NOT EXISTS (SELECT 1 FROM clients WHERE name = 'Клиент 1');

INSERT INTO clients (user_id, name, contact_info, source_channel, trust_rating)
SELECT 2, 'Клиент 2', 'contact@client2.com', 'Рекомендация', 90
WHERE NOT EXISTS (SELECT 1 FROM clients WHERE name = 'Клиент 2');

INSERT INTO clients (user_id, name, contact_info, source_channel, trust_rating)
SELECT 1, 'Клиент 3', 'hello@client3.org', 'Сайт', 75
WHERE NOT EXISTS (SELECT 1 FROM clients WHERE name = 'Клиент 3');

INSERT INTO projects (client_id, title, description, billing_type, total_budget, status, deadline)
SELECT 1, 'Проект 1', 'Описание проекта 1', 'Hourly', 50000.00, 'In_Progress', '2026-12-31'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE title = 'Проект 1');

INSERT INTO projects (client_id, title, description, billing_type, total_budget, status, deadline)
SELECT 2, 'Проект 2', 'Описание проекта 2', 'Fixed', 75000.00, 'Review', '2026-12-15'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE title = 'Проект 2');

INSERT INTO projects (client_id, title, description, billing_type, total_budget, status, deadline)
SELECT 3, 'Проект 3', 'Описание проекта 3', 'Hourly', 30000.00, 'Lead', '2027-01-31'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE title = 'Проект 3');

INSERT INTO tasks (project_id, title, description, status, estimated_hours)
SELECT 1, 'Задача 1', 'Описание задачи 1', 'In_Progress', 16
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE title = 'Задача 1');

INSERT INTO tasks (project_id, title, description, status, estimated_hours)
SELECT 1, 'Задача 2', 'Описание задачи 2', 'Todo', 8
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE title = 'Задача 2');

INSERT INTO tasks (project_id, title, description, status, estimated_hours)
SELECT 2, 'Задача 3', 'Описание задачи 3', 'Backlog', 24
WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE title = 'Задача 3');

INSERT INTO calendar_events (user_id, client_id, project_id, title, start_time, end_time, meeting_link, status)
SELECT 1, 1, 1, 'Встреча по проекту 1', '2026-12-20 10:00:00', '2026-12-20 11:00:00', 'https://meet.example.com/1', 'Scheduled'
WHERE NOT EXISTS (SELECT 1 FROM calendar_events WHERE title = 'Встреча по проекту 1');

INSERT INTO calendar_events (user_id, client_id, project_id, title, start_time, end_time, meeting_link, status)
SELECT 2, 2, 2, 'Встреча по проекту 2', '2026-12-21 14:00:00', '2026-12-21 15:00:00', 'https://meet.example.com/2', 'Scheduled'
WHERE NOT EXISTS (SELECT 1 FROM calendar_events WHERE title = 'Встреча по проекту 2');

INSERT INTO leads (user_id, source, raw_text, ai_category, priority_score, status)
SELECT 1, 'Сайт', 'Заказ на разработку веб-приложения', 'Веб-разработка', 80, 'New'
WHERE NOT EXISTS (SELECT 1 FROM leads WHERE raw_text = 'Заказ на разработку веб-приложения');

INSERT INTO leads (user_id, source, raw_text, ai_category, priority_score, status)
SELECT 2, 'Реклама', 'Клиент хочет внедрить CRM систему', 'CRM', 90, 'Contacted'
WHERE NOT EXISTS (SELECT 1 FROM leads WHERE raw_text = 'Клиент хочет внедрить CRM систему');

INSERT INTO leads (user_id, source, raw_text, ai_category, priority_score, status)
SELECT 1, 'Рекомендация', 'Партнер предлагает сотрудничество', 'Партнерство', 70, 'Qualified'
WHERE NOT EXISTS (SELECT 1 FROM leads WHERE raw_text = 'Партнер предлагает сотрудничество');

INSERT INTO transactions (project_id, amount, type, status, payment_date)
SELECT 1, 25000.00, 'Income', 'Completed', '2026-11-15'
WHERE NOT EXISTS (SELECT 1 FROM transactions WHERE amount = 25000.00 AND type = 'Income');

INSERT INTO transactions (project_id, amount, type, status, payment_date)
SELECT 1, 15000.00, 'Expense', 'Completed', '2026-11-20'
WHERE NOT EXISTS (SELECT 1 FROM transactions WHERE amount = 15000.00 AND type = 'Expense');

INSERT INTO transactions (project_id, amount, type, status, payment_date)
SELECT 2, 75000.00, 'Income', 'Completed', '2026-11-10'
WHERE NOT EXISTS (SELECT 1 FROM transactions WHERE amount = 75000.00 AND type = 'Income');
