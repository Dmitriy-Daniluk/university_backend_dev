import dotenv from 'dotenv';
dotenv.config();

export const config = {
  appName: process.env.APP_NAME || 'Freelance System API',
  appEnv: process.env.APP_ENV || 'development',
  port: parseInt(process.env.HTTP_PORT || '8080', 10),
};