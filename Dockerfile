FROM node:18-alpine

WORKDIR /app

# Установим зависимости
COPY package*.json ./
RUN npm install

# Скопируем исходный код
COPY . .

# Установим правильные права для запуска
RUN chmod +x ./scripts/migrate.js

# Для разработки используем ts-node напрямую, но в Docker запустим через node
RUN apk add --no-cache postgresql-client

EXPOSE 3000

CMD ["sh", "-c", "npm run migrate && npm run start"]