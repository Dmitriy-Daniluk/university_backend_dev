const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

// Подключение к базе данных.
// Поддерживаем оба формата env:
//  - DATABASE_URL (docker-compose)
//  - отдельные DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME (локально)
const dbUrl = (() => {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  try {
    return new URL(url);
  } catch {
    return null;
  }
})();

// Подключение к базе данных (передаётся через environment — одинаково в Docker и локально)
const client = new Client({
  user: dbUrl ? decodeURIComponent(dbUrl.username) : (process.env.DB_USER || 'postgres'),
  host: dbUrl ? dbUrl.hostname : (process.env.DB_HOST || 'db'),
  database: dbUrl ? dbUrl.pathname.replace(/^\//, '') : (process.env.DB_NAME || 'myapp'),
  password: dbUrl ? decodeURIComponent(dbUrl.password) : (process.env.DB_PASSWORD || 'password'),
  port: dbUrl ? (dbUrl.port ? parseInt(dbUrl.port, 10) : 5432) : parseInt(process.env.DB_PORT || '5432', 10),
});

// Таблица учёта выполненных миграций
async function ensureMigrationsTable() {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getAppliedMigrations() {
  const result = await client.query('SELECT version FROM schema_migrations');
  return new Set(result.rows.map(r => r.version));
}

async function runMigrations() {
  try {
    await client.connect();
    console.log('Подключение к базе данных успешно');

    await ensureMigrationsTable();
    const applied = await getAppliedMigrations();

    // Читаем миграции из папки db/migrations в порядке именования
    const migrationsDir = path.join(__dirname, '..', 'db', 'migrations');
    const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();

    for (const file of files) {
      const version = parseInt(file.split('_')[0], 10);
      if (applied.has(version)) {
        console.log(`Миграция ${file} уже применена, пропускаем`);
        continue;
      }
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      console.log(`Применяю миграцию: ${file}`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (version, name) VALUES ($1, $2)', [version, file]);
        await client.query('COMMIT');
        console.log(`Миграция ${file} успешно применена`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }

    console.log('Все миграции выполнены');
  } catch (err) {
    console.error('Ошибка выполнения миграций:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMigrations();
