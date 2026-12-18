import { Request, Response } from 'express';
import { getDB } from '../database/postgres';

// ЛР10 F1: Health check endpoint
// 200 + {"status":"UP","db":"UP"}   — приложение и БД доступны
// 503 + {"status":"DOWN","db":"DOWN"} — БД недоступна
export const checkHealth = async (_req: Request, res: Response) => {
  try {
    const db = getDB();
    await db.query('SELECT 1');
    res.status(200).json({ status: 'UP', db: 'UP' });
  } catch {
    res.status(503).json({ status: 'DOWN', db: 'DOWN' });
  }
};
