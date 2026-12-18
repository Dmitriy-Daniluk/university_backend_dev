import { HealthRepository } from '../repository/health.repository';
import { config } from '../config/config';

export class HealthService {
  private healthRepo: HealthRepository;
  private startTime: number;

  constructor() {
    this.healthRepo = new HealthRepository();
    this.startTime = Date.now();
  }

  public getHealthStatus() {
    const isDbAlive = this.healthRepo.checkDatabaseConnection();
    const uptimeSeconds = Math.floor((Date.now() - this.startTime) / 1000);

    return {
      status: isDbAlive ? 'pass' : 'fail',
      app_name: config.appName,
      version: '1.0.0',
      environment: config.appEnv,
      uptime_seconds: uptimeSeconds,
    };
  }
}