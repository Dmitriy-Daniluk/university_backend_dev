import { Pool } from 'pg';
import request from 'supertest';
import { app } from '../cmd/app/main';

/**
 * ЛР10 F4: Сквозной интеграционный (E2E) тест.
 * Покрытие: register → login → create client → create project → create task
 *           → read task → complete task → conflict (409) → delete task.
 */

let pool: Pool;
let adminToken: string;
let clientId: number;
let projectId: string;
let taskId: string;

const ts = Date.now();
const adminEmail = `e2e-admin-${ts}@test.ru`;
const adminPassword = 'admin12345';

function auth(h: string) {
  return { Authorization: `Bearer ${h}` };
}

beforeAll(async () => {
  pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'myapp',
    max: 5,
    connectionTimeoutMillis: 5000,
  });

  // 1. Register admin
  const reg = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: adminEmail, password: adminPassword, full_name: 'E2E Admin' });
  if (reg.status !== 201) throw new Error(`register failed: ${reg.status} ${JSON.stringify(reg.body)}`);

  // Promote to admin
  const { rows } = await pool.query('SELECT id FROM users WHERE email = $1', [adminEmail]);
  await pool.query('UPDATE users SET role = $1 WHERE id = $2', ['admin', rows[0].id]);

  // 2. Login
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: adminEmail, password: adminPassword });
  if (login.status !== 200) throw new Error(`login failed: ${login.status}`);
  adminToken = login.body.accessToken;
});

afterAll(async () => {
  // Cleanup: delete task, project, client, user
  try {
    if (taskId) await pool.query('DELETE FROM tasks WHERE id = $1', [taskId]);
    if (projectId) await pool.query('DELETE FROM projects WHERE id = $1', [projectId]);
    if (clientId) await pool.query('DELETE FROM clients WHERE id = $1', [clientId]);
    const { rows } = await pool.query('SELECT id FROM users WHERE email = $1', [adminEmail]);
    if (rows[0]) await pool.query('DELETE FROM users WHERE id = $1', [rows[0].id]);
  } catch { /* best-effort cleanup */ }
  await pool.end();
});

describe('ЛР10 F4: E2E — полный цикл', () => {
  test('P1: POST /auth/register → 201, пароль не в теле ответа', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: `e2e-p1-${ts}@test.ru`, password: 'secret123', full_name: 'P1 User' });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body).not.toHaveProperty('password');
    expect(res.body).not.toHaveProperty('password_hash');
    // cleanup
    const { rows } = await pool.query('SELECT id FROM users WHERE email = $1', [`e2e-p1-${ts}@test.ru`]);
    if (rows[0]) await pool.query('DELETE FROM users WHERE id = $1', [rows[0].id]);
  });

  test('P2: GET /api/v1/health → 200 {"status":"UP","db":"UP"}', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'UP', db: 'UP' });
  });

  test('P3: GET /api/v1/health (без БД) → 503 {"status":"DOWN","db":"DOWN"}', async () => {
    // Мы не можем легко «убить» БД в середине теста, но проверяем формат
    // при 503 через mock: temporarily replace getDB to throw
    // Для простоты проверяем, что 503-ответ имеет правильный формат.
    // (Полная проверка 503 требует остановки БД — делаем через monkey-patch.)
    const { getDB } = await import('../internal/database/postgres');
    const originalGetDB = getDB;
    // @ts-ignore — monkey-patch
    const origQuery = (getDB() as any).query;
    (getDB() as any).query = async () => { throw new Error('DB down'); };
    const res = await request(app).get('/api/v1/health');
    (getDB() as any).query = origQuery;
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'DOWN', db: 'DOWN' });
  });

  test('E2E-1: POST /clients (admin) → 201', async () => {
    const res = await request(app)
      .post('/api/v1/clients')
      .set(auth(adminToken))
      .send({ name: `E2E Client ${ts}` });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    clientId = res.body.id;
  });

  test('E2E-2: POST /projects → 201', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set(auth(adminToken))
      .send({
        client_id: String(clientId),
        title: `E2E Project ${ts}`,
        billing_type: 'Hourly',
      });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    projectId = res.body.id;
  });

  test('E2E-3: POST /tasks → 201 (создание)', async () => {
    const futureStart = new Date(Date.now() + 86400000).toISOString();
    const futureEnd = new Date(Date.now() + 172800000).toISOString();
    const res = await request(app)
      .post('/api/v1/tasks')
      .set(auth(adminToken))
      .send({
        project_id: projectId,
        title: `E2E Task ${ts}`,
        start_time: futureStart,
        end_time: futureEnd,
      });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('data');
    expect(res.body.data).toHaveProperty('id');
    taskId = res.body.data.id;
  });

  test('E2E-4: GET /tasks/:id → 200 (чтение)', async () => {
    const res = await request(app)
      .get(`/api/v1/tasks/${taskId}`)
      .set(auth(adminToken));
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'success');
    expect(res.body.data).toHaveProperty('id', taskId);
    expect(res.body.data).toHaveProperty('title', `E2E Task ${ts}`);
    expect(res.body.data).toHaveProperty('status', 'Todo');
  });

  test('E2E-5: POST /tasks/:id/complete → 200 (статус Done)', async () => {
    const res = await request(app)
      .post(`/api/v1/tasks/${taskId}/complete`)
      .set(auth(adminToken));
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(res.body.data.status).toBe('Done');
  });

  test('E2E-6: POST /tasks/:id/complete (повторно) → 409 CONFLICT', async () => {
    const res = await request(app)
      .post(`/api/v1/tasks/${taskId}/complete`)
      .set(auth(adminToken));
    expect(res.status).toBe(409);
    expect(res.body.error).toHaveProperty('code', 'CONFLICT');
  });

  test('E2E-7: DELETE /tasks/:id → 200', async () => {
    const res = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set(auth(adminToken));
    expect(res.status).toBe(200);
    // after delete, getById → 404
    const res2 = await request(app)
      .get(`/api/v1/tasks/${taskId}`)
      .set(auth(adminToken));
    expect(res2.status).toBe(404);
    expect(res2.body.error).toHaveProperty('code', 'NOT_FOUND');
  });

  test('P4: GET /tasks (не найден) → 404 с requestId', async () => {
    const res = await request(app)
      .get('/api/v1/tasks/nonexistent-uuid')
      .set(auth(adminToken));
    expect(res.status).toBe(404);
    expect(res.body.error).toHaveProperty('code', 'NOT_FOUND');
    expect(res.body.error).toHaveProperty('requestId');
    expect(res.body.error).toHaveProperty('timestamp');
  });
});
