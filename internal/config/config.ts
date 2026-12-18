import dotenv from 'dotenv';
dotenv.config();

export const config = {
  appName: process.env.APP_NAME || 'Freelance System API',
  appEnv: process.env.APP_ENV || 'development',
  port: parseInt(process.env.HTTP_PORT || '8080', 10),
  dbHost: process.env.DB_HOST || 'localhost',
  dbPort: parseInt(process.env.DB_PORT || '5432', 10),
  dbUser: process.env.DB_USER || 'postgres',
  dbPassword: process.env.DB_PASSWORD || '',
  dbName: process.env.DB_NAME || 'freelance_db',
  dbMaxConns: parseInt(process.env.DB_MAX_CONNS || '10', 10),
};