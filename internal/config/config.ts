import dotenv from 'dotenv';
dotenv.config();

// Parse DATABASE_URL if provided (docker-compose uses this),
// otherwise fall back to individual DB_* env vars.
const parseDatabaseUrl = (): Record<string, string> => {
  const url = process.env.DATABASE_URL;
  if (!url) return {};
  try {
    const u = new URL(url);
    return {
      host: u.hostname,
      port: u.port || '5432',
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      database: u.pathname.replace(/^\//, ''),
    };
  } catch {
    return {};
  }
};

const dbUrl = parseDatabaseUrl();

export const config = {
  appName: process.env.APP_NAME || 'Freelance System API',
  appEnv: process.env.APP_ENV || 'development',
  port: parseInt(process.env.HTTP_PORT || '8080', 10),
  dbHost: dbUrl.host || process.env.DB_HOST || 'localhost',
  dbPort: parseInt(dbUrl.port || process.env.DB_PORT || '5432', 10),
  dbUser: dbUrl.user || process.env.DB_USER || 'postgres',
  dbPassword: dbUrl.password !== undefined ? dbUrl.password : (process.env.DB_PASSWORD || ''),
  dbName: dbUrl.database || process.env.DB_NAME || 'freelance_db',
  dbMaxConns: parseInt(process.env.DB_MAX_CONNS || '10', 10),
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
  jwtTtl: process.env.JWT_TTL || '1h',
};