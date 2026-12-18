import express, { Request, Response, NextFunction } from 'express';
import { config } from '../../internal/config/config';
import { checkHealth } from '../../internal/controller/health.controller';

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

app.listen(config.port, () => {
  console.log(`[Server] Запущен на порту ${config.port} в режиме [${config.appEnv}]`);
  console.log(`[Info] Эндпоинт проверки доступен по адресу: http://localhost:${config.port}/api/v1/health`);
});