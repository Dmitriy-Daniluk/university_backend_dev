import express, { Request, Response, NextFunction } from 'express';
import { config } from '../../internal/config/config';
import { connectDB } from '../../internal/database/postgres';
import { checkHealth } from '../../internal/controllers/health.controller';
import { logger } from '../../internal/utils/logger';

const app = express();
app.use(express.json());

// Простой логгер входящих запросов в консоль
app.use((req: Request, res: Response, next: NextFunction) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] Incoming Request: ${req.method} ${req.url}`);
  next();
});

// Регистрация эндпоинта проверки здоровья
app.get('/api/v1/health', checkHealth);

// Подключение к базе данных
connectDB()
  .then(() => {
    app.listen(config.port, () => {
      logger.info(`[Server] Запущен на порту ${config.port} в режиме [${config.appEnv}]`);
      logger.info(`[Info] Эндпоинт проверки доступен по адресу: http://localhost:${config.port}/api/v1/health`);
    });
  })
  .catch((error) => {
    logger.error('Failed to start server:', error);
    process.exit(1);
  });