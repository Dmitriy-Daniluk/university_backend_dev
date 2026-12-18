import { Request, Response } from 'express';
import { HealthService } from '../service/health.service';

const healthService = new HealthService();

export const checkHealth = (req: Request, res: Response): void => {
  try {
    const healthData = healthService.getHealthStatus();
    res.status(200).json(healthData);
  } catch (error) {
    res.status(500).json({ status: 'error', message: 'Health check failed' });
  }
};