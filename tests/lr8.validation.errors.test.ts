import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../cmd/app/main';
import { ErrNotFound, ErrAlreadyExists, ErrConflict } from '../internal/domain/errors';

/**
 * ЛР8 — Валидация и обработка ошибок: HTTP-тесты БЕЗ БД (supertest).
 *
 * Покрывают: В1 (declarative validation details), В4 (malformed JSON),
 * В5/V6 (unified error body {error:{code,message,details?,requestId,timestamp}}),
 * В7 (500 без утечки), В8 (X-Request-Id на каждом ответе), 404 для неизвестного маршрута.
 *
 * БД не нужна: все проверки срабатывают на middleware до контроллера
 * (или через заглушку репозитория, отдающую доменные ошибки).
 */

const VALIDATION_ERRORS = [
  'VALIDATION_ERROR',
  'MALFORMED_JSON',
  'NOT_FOUND',
  'CONFLICT',
  'INVALID_INPUT',
  'INTERNAL_ERROR',
];

/** Проверяет единый формат тела ошибки (В6). */
function expectErrorShape(res: request.Response, code: string, status: number): void {
  expect(res.status).toBe(status);
  const body = res.body;
  expect(body).toHaveProperty('error');
  const err = body.error;
  expect(err.code).toBe(code);
  expect(typeof err.message).toBe('string');
  expect(err.message.length).toBeGreaterThan(0);
  expect(err.requestId).toBeDefined();
  expect(err.timestamp).toBeDefined();
  expect(new Date(err.timestamp).toString()).not.toBe('Invalid Date');
}

// ЛР 9: все /api/v1/* (кроме /health и /auth/*) требуют Bearer-токен,
// и requireAuth проверяет подпись JWT. Для тестов валидации (без БД)
// подписываем реальный токен тем же секретом, что в internal/config/config.ts.
// Тип с индексной сигнатурой — чтобы .set(FAKE_AUTH) проходил проверку типов.
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const FAKE_AUTH: { [key: string]: string } = {
  Authorization:
    'Bearer ' + jwt.sign({ sub: 1, role: 'admin' }, JWT_SECRET, { algorithm: 'HS256' }),
};

describe('ЛР8: валидация и обработка ошибок (HTTP, без БД)', () => {
  // ── В1: declarative validation → 400 VALIDATION_ERROR с details ──
  test('V1: POST /api/v1/users с пустым телом → 400 VALIDATION_ERROR с details по полям', async () => {
    const res = await request(app)
      .post('/api/v1/users')
      .set(FAKE_AUTH)
      .set('Content-Type', 'application/json')
      .send({});
    expect(res.status).toBe(400);
    const err = res.body.error;
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(err.details)).toBe(true);
    expect(err.details.length).toBeGreaterThan(0);
    // каждое detail — {field, issue}
    for (const d of err.details) {
      expect(typeof d.field).toBe('string');
      expect(typeof d.issue).toBe('string');
    }
    // email обязателен
    const emailIssue = err.details.find((d: { field: string }) => d.field === 'email');
    expect(emailIssue).toBeDefined();
  });

  // ── В1: типы и диапазоны ──
  test('V1: POST /api/v1/users с невалидными типами → 400 с перечислением всех ошибок', async () => {
    const res = await request(app)
      .post('/api/v1/users')
      .set(FAKE_AUTH)
      .send({
        email: 12345, // number вместо string
        password_hash: 'x'.repeat(300), // > 255
        full_name: 12345, // number вместо string
        hourly_rate: 'сто', // string вместо number
        max_daily_hours: -5, // < 0
      });
    expect(res.status).toBe(400);
    const err = res.body.error;
    expect(err.code).toBe('VALIDATION_ERROR');
    const fields = err.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(
      expect.arrayContaining(['email', 'password_hash', 'full_name', 'hourly_rate', 'max_daily_hours']),
    );
  });

  // ── В4: malformed JSON → 400 MALFORMED_JSON ──
  test('V4: POST /api/v1/clients с битым JSON → 400 MALFORMED_JSON', async () => {
    const res = await request(app)
      .post('/api/v1/clients')
      .set(FAKE_AUTH)
      .set('Content-Type', 'application/json')
      .send('{"name": "Олег", "source_channel":');
    expect(res.status).toBe(400);
    expectErrorShape(res, 'MALFORMED_JSON', 400);
  });

  // ── В1: неизвестные поля → 400 MALFORMED_JSON ──
  test('V1: POST /api/v1/leads с неизвестным полем → 400 MALFORMED_JSON (неожиданное поле)', async () => {
    const res = await request(app)
      .post('/api/v1/leads')
      .set(FAKE_AUTH)
      .send({
        user_id: '11111111-1111-1111-1111-111111111111',
        source: 'email',
        raw_text: 'Здравствуйте, хочу нанять разработчика',
        unexpected_field: true,
      });
    expect(res.status).toBe(400);
    expectErrorShape(res, 'MALFORMED_JSON', 400);
    const unknown = res.body.error.details.find((d: { field: string }) => d.field === 'unexpected_field');
    expect(unknown).toBeDefined();
  });

  // ── В1: кросс-поле (В2): task end_time > start_time ──
  test('V2: POST /api/v1/tasks с end_time <= start_time → 400 с отдельным сообщением о диапазоне', async () => {
    const res = await request(app)
      .post('/api/v1/tasks')
      .set(FAKE_AUTH)
      .send({
        project_id: '22222222-2222-2222-2222-222222222222',
        title: 'Задача с неверным временем',
        start_time: '2026-12-15T12:00:00.000Z',
        end_time: '2026-12-15T10:00:00.000Z',
      });
    expect(res.status).toBe(400);
    const err = res.body.error;
    expect(err.code).toBe('VALIDATION_ERROR');
    const cross = err.details.find((d: { field: string }) => d.field === 'end_time');
    expect(cross).toBeDefined();
    expect(cross.issue).toMatch(/позже/i);
  });

  // ── В6: 404 для неизвестного маршрута ──
  test('V6: GET /api/v1/unknown → 404 NOT_FOUND единым телом ошибки', async () => {
    const res = await request(app).get('/api/v1/unknown');
    expectErrorShape(res, 'NOT_FOUND', 404);
  });

  // ── В5/V6: доменная ErrNotFound → 404 через центральный обработчик ──
  test('V6: GET /api/v1/users/{не-celoe} → 400 VALIDATION_ERROR (id — INTEGER в схеме)', async () => {
    const res = await request(app).get('/api/v1/users/abc').set(FAKE_AUTH);
    expect(res.status).toBe(400);
    const err = res.body.error;
    expect(err.code).toBe('VALIDATION_ERROR');
    const idIssue = err.details.find((d: { field: string }) => d.field === 'id');
    expect(idIssue).toBeDefined();
    expect(idIssue.issue).toMatch(/целым/i);
  });

  test('V6: GET /api/v1/users/0 (не положительное) → 400 VALIDATION_ERROR', async () => {
    const res = await request(app).get('/api/v1/users/0').set(FAKE_AUTH);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  // ── В8: X-Request-Id на каждом ответе ──
  test('V8: ответ содержит заголовок X-Request-Id (сгенерирован, если не передан)', async () => {
    const res = await request(app).get('/api/v1/unknown');
    expect(res.headers['x-request-id']).toBeDefined();
    expect(String(res.headers['x-request-id']).length).toBeGreaterThan(0);
    // requestId в теле ошибки совпадает с заголовком
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  test('V8: переданный X-Request-Id возвращается в ответе', async () => {
    const res = await request(app)
      .get('/api/v1/unknown')
      .set(FAKE_AUTH)
      .set('X-Request-Id', 'my-test-request-42');
    expect(res.headers['x-request-id']).toBe('my-test-request-42');
    expect(res.body.error.requestId).toBe('my-test-request-42');
  });

  // ── В7: 500 без утечки внутренних данных ──
  test('V7: неожиданный error → 500 INTERNAL_ERROR, в теле нет stack/причины', async () => {
    // Подвешиваем route, который кидает обычный Error (не доменный),
    // ДО notFoundHandler, чтобы он дошёл до центрального errorHandler.
    const secret = 'Секретная внутренняя ошибка БД: pg timeout';
    const express = (await import('express')).default;
    const router = express.Router();
    router.get('/__internal_error_test', (req: any, _res: any, next: any) => {
      next(new Error(secret));
    });
    // Вставляем слой router сразу перед notFoundHandler (первый слой без name === 'notFoundHandler' — это он).
    // notFoundHandler добавляется через app.use(notFoundHandler) — ищем слой с handle === notFoundHandler.
    const stack: any[] = (app as any)._router.stack;
    const nfIndex = stack.findIndex(
      (l) =>
        !l.route &&
        (l.name === 'notFoundHandler' ||
          (l.handle && l.handle.name === 'notFoundHandler') ||
          (l.regexp && String(l.regexp).includes('$') && l.handle && typeof l.handle === 'function' && l.handle.length === 2)),
    );
    const layer = { route: undefined, handle: (req: any, res: any, next: any) => router(req, res, next), regexp: /^\/api\/v1\/__internal_error_test$/i, keys: [], name: 'lr7TestRouter', method: undefined };
    if (nfIndex >= 0) stack.splice(nfIndex, 0, layer);
    else stack.push(layer);

    const res = await request(app).get('/api/v1/__internal_error_test');
    expectErrorShape(res, 'INTERNAL_ERROR', 500);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain(secret);
    // message — общий, без причины
    expect(res.body.error.message).toBe('Внутренняя ошибка сервера');
  });
});
