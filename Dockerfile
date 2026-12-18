# --- Этап сборки (Builder) ---
FROM node:20-alpine AS builder

WORKDIR /app

# Копируем файлы зависимостей
COPY package.json package-lock.json ./

# Устанавливаем все зависимости (включая dev-зависимости для компиляции TS)
RUN npm install

# Копируем исходный код
COPY . .

# Скомпилируем TypeScript в JavaScript (в папку dist/)
RUN npx tsc

# --- Финальный легковесный этап ---
FROM node:20-alpine AS runner

WORKDIR /app

# Копируем package.json и устанавливаем только production-зависимости
COPY package.json package-lock.json ./
RUN npm ci --production

# Копируем скомпилированные файлы из этапа сборки
COPY --from=builder /app/dist ./dist

# Открываем порт приложения
EXPOSE 8080

# Команда запуска скомпилированного JS-приложения
CMD ["node", "dist/cmd/app/main.js"]