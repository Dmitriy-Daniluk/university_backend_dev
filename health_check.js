const { Client } = require('pg');

// Подключение к БД через localhost (если приложение будет запущено локально)
const client = new Client({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'postgres',
  database: 'project_db'
});

async function checkDatabase() {
  try {
    await client.connect();
    console.log('✅ Подключение к базе данных успешно!');
    
    // Проверяем, что таблицы существуют
    const result = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    
    console.log('Таблицы в базе данных:');
    result.rows.forEach(row => console.log(`  - ${row.table_name}`));
    
    await client.end();
    console.log('✅ Подключение закрыто');
    return true;
  } catch (err) {
    console.error('❌ Ошибка подключения к базе данных:', err.message);
    return false;
  }
}

// Проверяем подключение
checkDatabase().then(success => {
  if (success) {
    console.log('🎉 Система готова к работе!');
  } else {
    console.log('💥 Система не готова');
    process.exit(1);
  }
});
