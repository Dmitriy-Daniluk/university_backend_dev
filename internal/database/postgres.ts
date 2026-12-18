import { Pool } from 'pg';
import { config } from '../config/config';
import { logger } from '../utils/logger';

// PostgreSQL connection pool
let pool: Pool | null = null;

export const connectDB = async (): Promise<void> => {
  try {
    // Create connection pool
    pool = new Pool({
      host: config.dbHost,
      port: config.dbPort,
      user: config.dbUser,
      password: config.dbPassword,
      database: config.dbName,
      max: config.dbMaxConns, // Maximum number of clients in the pool
      idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
      connectionTimeoutMillis: 5000, // Return an error after 5 seconds if connection could not be established
    });

    // Test the connection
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

// Get database pool
export const getDB = (): Pool => {
  if (!pool) {
    throw new Error('Database pool is not initialized');
  }
  return pool;
};