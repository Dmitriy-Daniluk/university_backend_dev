const { Client } = require('pg');

const client = new Client({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'postgres',
  database: 'project_db'
});

async function testConnection() {
  try {
    await client.connect();
    console.log('Connected to database successfully!');
    
    const result = await client.query('SELECT version()');
    console.log('Database version:', result.rows[0].version);
    
    // Проверим наличие таблиц
    const tables = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
    console.log('Tables in database:', tables.rows.map(row => row.table_name));
    
    await client.end();
    console.log('Connection closed');
  } catch (err) {
    console.error('Database connection error:', err);
  }
}

testConnection();
