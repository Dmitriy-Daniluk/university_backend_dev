-- Инициализация базы данных для приложения управления проектами

-- Создание таблиц (lowercase — как используют репозитории)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    hourly_rate DECIMAL(10,2),
    monthly_expenses DECIMAL(10,2),
    max_daily_hours INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS clients (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    name VARCHAR(255) NOT NULL,
    contact_info TEXT,
    source_channel VARCHAR(100),
    trust_rating INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS projects (
    id SERIAL PRIMARY KEY,
    client_id INTEGER REFERENCES clients(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    billing_type VARCHAR(50),
    total_budget DECIMAL(12,2),
    status VARCHAR(50),
    deadline DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tasks (
    id SERIAL PRIMARY KEY,
    project_id INTEGER REFERENCES projects(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(50),
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    is_all_day BOOLEAN DEFAULT false,
    is_recurring BOOLEAN DEFAULT false,
    recurrence_rule VARCHAR(100),
    estimated_hours INTEGER,
    spent_hours INTEGER DEFAULT 0,
    cost DECIMAL(12,2),
    git_commit_sha VARCHAR(40),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS calendar_events (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    client_id INTEGER REFERENCES clients(id),
    project_id INTEGER REFERENCES projects(id),
    title VARCHAR(255) NOT NULL,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    meeting_link VARCHAR(255),
    audio_record_url VARCHAR(255),
    status VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leads (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    source VARCHAR(255) NOT NULL,
    raw_text TEXT NOT NULL,
    ai_category VARCHAR(100),
    priority_score INTEGER,
    status VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
    id SERIAL PRIMARY KEY,
    project_id INTEGER REFERENCES projects(id),
    amount DECIMAL(12,2) NOT NULL,
    type VARCHAR(50),
    status VARCHAR(50),
    payment_date DATE,
    fiscal_receipt_id VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Индексы для улучшения производительности
CREATE INDEX IF NOT EXISTS idx_clients_user_id ON clients(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_client_id ON projects(client_id);
CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_user_id ON calendar_events(user_id);
CREATE INDEX IF NOT EXISTS idx_leads_user_id ON leads(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_project_id ON transactions(project_id);

-- Демо-данные
INSERT INTO users (email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours) VALUES
    ('admin@example.com', '$2b$10$example_hash', 'Администратор', 100.00, 2000.00, 8),
    ('user1@example.com', '$2b$10$example_hash', 'Пользователь 1', 80.00, 1500.00, 8),
    ('user2@example.com', '$2b$10$example_hash', 'Пользователь 2', 90.00, 1800.00, 8);

INSERT INTO clients (user_id, name, contact_info, source_channel, trust_rating) VALUES
    (1, 'Клиент 1', 'info@client1.ru', 'Реклама', 85),
    (2, 'Клиент 2', 'contact@client2.com', 'Рекомендация', 90),
    (1, 'Клиент 3', 'hello@client3.org', 'Сайт', 75);

INSERT INTO projects (client_id, title, description, billing_type, total_budget, status, deadline) VALUES
    (1, 'Проект 1', 'Описание проекта 1', 'Hourly', 50000.00, 'In_Progress', '2026-12-31'),
    (2, 'Проект 2', 'Описание проекта 2', 'Fixed', 75000.00, 'Review', '2026-12-15'),
    (3, 'Проект 3', 'Описание проекта 3', 'Hourly', 30000.00, 'Lead', '2027-01-31');

INSERT INTO tasks (project_id, title, description, status, estimated_hours) VALUES
    (1, 'Задача 1', 'Описание задачи 1', 'In_Progress', 16),
    (1, 'Задача 2', 'Описание задачи 2', 'Todo', 8),
    (2, 'Задача 3', 'Описание задачи 3', 'Backlog', 24);

INSERT INTO calendar_events (user_id, client_id, project_id, title, start_time, end_time, meeting_link, status) VALUES
    (1, 1, 1, 'Встреча по проекту 1', '2026-12-20 10:00:00', '2026-12-20 11:00:00', 'https://meet.example.com/1', 'Scheduled'),
    (2, 2, 2, 'Встреча по проекту 2', '2026-12-21 14:00:00', '2026-12-21 15:00:00', 'https://meet.example.com/2', 'Scheduled');

INSERT INTO leads (user_id, source, raw_text, ai_category, priority_score, status) VALUES
    (1, 'Сайт', 'Заказ на разработку веб-приложения', 'Веб-разработка', 80, 'New'),
    (2, 'Реклама', 'Клиент хочет внедрить CRM систему', 'CRM', 90, 'Contacted'),
    (1, 'Рекомендация', 'Партнер предлагает сотрудничество', 'Партнерство', 70, 'Qualified');

INSERT INTO transactions (project_id, amount, type, status, payment_date) VALUES
    (1, 25000.00, 'Income', 'Completed', '2026-11-15'),
    (1, 15000.00, 'Expense', 'Completed', '2026-11-20'),
    (2, 75000.00, 'Income', 'Completed', '2026-11-10');
