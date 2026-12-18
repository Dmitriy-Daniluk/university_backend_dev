import { Pool } from 'pg';
import { config } from '../config/config';
import { logger } from '../utils/logger';

// PostgreSQL connection pool (created eagerly so repos can share it)
const pool: Pool = new Pool({
  host: config.dbHost,
  port: config.dbPort,
  user: config.dbUser,
  password: config.dbPassword,
  database: config.dbName,
  max: config.dbMaxConns,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

export const connectDB = async (): Promise<void> => {
  try {
    const client = await pool.connect();
    try {
      await client.query('SELECT NOW()');
      logger.info('Successfully connected to PostgreSQL database');
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Failed to connect to PostgreSQL database:', error);
    throw error;
  }
};

// Get the shared database pool
export const getDB = (): Pool => pool;
