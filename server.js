const express = require('express');
const { Client } = require('pg');
const app = express();
const PORT = 3000;

// Подключение к БД
const client = new Client({
  host: 'localhost', // В реальном случае это будет сетевой адрес контейнера
  port: 5432,
  user: 'postgres',
  password: 'postgres',
  database: 'project_db'
});

// Middleware для парсинга JSON
app.use(express.json());

// Эндпоинт проверки состояния
app.get('/api/v1/health', async (req, res) => {
  try {
    // Пытаемся подключиться к БД
    await client.connect();
    
    // Выполняем простой запрос для проверки подключения
    const result = await client.query('SELECT version()');
    
    // Проверяем существование таблиц
    const tablesResult = await client.query(`
      SELECT COUNT(*) as table_count 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `);
    
    await client.end();
    
    res.status(200).json({
      status: 'OK',
      message: 'Service is healthy',
      database: {
        connected: true,
        version: result.rows[0].version,
        table_count: parseInt(tablesResult.rows[0].table_count)
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(500).json({
      status: 'ERROR',
      message: 'Service is unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Запуск сервера
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});

// Обработка ошибок
process.on('unhandledRejection', (reason, promise) => {
  console.log('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});
