import { Request, Response } from 'express';
import { getDB } from '../database/postgres';

// Health check endpoint
export const checkHealth = async (req: Request, res: Response) => {
  try {
    // Check database connection
    const db = getDB();
    await db.query('SELECT 1');
    
    // If we get here, everything is healthy
    res.status(200).json({
      status: 'OK',
      message: 'Application is running and connected to database',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(503).json({
      status: 'Service Unavailable',
      message: 'Application is running but database connection failed',
      timestamp: new Date().toISOString()
    });
  }
};