import request from 'supertest';
import { app } from '../cmd/app/main';
import { Pool } from 'pg';

/**
 * ЛР 9 — Аутентификация и авторизация (JWT + RBAC): HTTP-тесты.
 *
 * Покрывают (А8: ≥ 4 HTTP-теста):
 *  1. POST /api/v1/auth/register → 201, тело БЕЗ password / password_hash (А2)
 *  2. Дубликат register → 409 CONFLICT (А2)
 *  3. POST /api/v1/auth/login с неверным паролем → 401 (А3)
 *  4. GET /api/v1/users без Authorization → 401 UNAUTHORIZED (А5)
 *  5. GET /api/v1/users с битым Bearer → 401 (А4)
 *  6. POST /api/v1/clients как user (не admin) → 403 FORBIDDEN (А6)
 *  7. POST /api/v1/clients как admin → 201 (А6, П8)
 *  8. Чужой ресурс (ownership) → 403 (А7)
 *
 * Тесты используют реальную БД (Docker postgres), как integration.test.ts.
 * Перед запуском: npm run migrate.
 */

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_NAME || 'myapp',
  max: 5,
  connectionTimeoutMillis: 5000,
});

const ts = Date.now();
const emailAdmin = `lr9-admin-${ts}@test.ru`;
const emailUser = `lr9-user-${ts}@test.ru`;
const password = 'password123';
const wrongPassword = 'wrongpass99';

let adminToken = '';
let userToken = '';
let adminId = 0;
let userId = 0;

beforeAll(async () => {
  // Ensure tables exist
  try {
    await pool.query('SELECT 1 FROM users LIMIT 1');
  } catch {
    // DB not available — skip all tests
    (global as any).__lr9_skip = true;
    return;
  }

  // Register admin (role='user' by default, then UPDATE to admin)
  const r1 = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: emailAdmin, password, full_name: 'LR9 Admin Test' });
  adminId = r1.body.id;

  // Promote to admin
  await pool.query('UPDATE users SET role = $1 WHERE id = $2', ['admin', adminId]);

  // Register regular user
  const r2 = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: emailUser, password, full_name: 'LR9 User Test' });
  userId = r2.body.id;

  // Login both
  const l1 = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: emailAdmin, password });
  adminToken = l1.body.accessToken;

  const l2 = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: emailUser, password });
  userToken = l2.body.accessToken;
}, 30000);

afterAll(async () => {
  try {
    await pool.query('DELETE FROM users WHERE email IN ($1, $2)', [emailAdmin, emailUser]);
  } catch {
    // DB may already be closed
  }
  await pool.end();
});

function expectErrorShape(res: request.Response, code: string, status: number): void {
  expect(res.status).toBe(status);
  const body = res.body;
  expect(body).toHaveProperty('error');
  const err = body.error;
  expect(err.code).toBe(code);
  expect(typeof err.message).toBe('string');
  expect(err.requestId).toBeDefined();
  expect(err.timestamp).toBeDefined();
}

describe('ЛР 9: аутентификация и авторизация (JWT + RBAC)', () => {
  const skipIfNoDb = () => {
    if ((global as any).__lr9_skip) return true;
    return false;
  };

  // ── А2: register → 201, без password в теле ──
  it('register: 201 Created, тело БЕЗ password / password_hash', async () => {
    if (skipIfNoDb()) return;
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: `lr9-nopw-${ts}@test.ru`, password, full_name: 'No Password' });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body).toHaveProperty('email');
    expect(res.body).toHaveProperty('full_name');
    expect(res.body).toHaveProperty('role');
    expect(res.body).not.toHaveProperty('password');
    expect(res.body).not.toHaveProperty('password_hash');
    // cleanup
    await pool.query('DELETE FROM users WHERE email = $1', [`lr9-nopw-${ts}@test.ru`]);
  }, 15000);

  // ── А2: duplicate email → 409 ──
  it('register: дубликат email → 409 CONFLICT', async () => {
    if (skipIfNoDb()) return;
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: emailUser, password, full_name: 'Duplicate' });
    expectErrorShape(res, 'CONFLICT', 409);
  }, 15000);

  // ── А3: login wrong password → 401 ──
  it('login: неверный пароль → 401 UNAUTHORIZED', async () => {
    if (skipIfNoDb()) return;
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: emailUser, password: wrongPassword });
    expectErrorShape(res, 'UNAUTHORIZED', 401);
    expect(res.body.error.message).toBe('Неверный email или пароль');
  }, 15000);

  // ── А3: login correct → 200 with token ──
  it('login: верный пароль → 200, accessToken + tokenType Bearer', async () => {
    if (skipIfNoDb()) return;
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: emailUser, password });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('accessToken');
    expect(res.body).toHaveProperty('tokenType', 'Bearer');
    expect(res.body).toHaveProperty('expiresIn');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user).toHaveProperty('role', 'user');
    // token has 3 JWT parts
    expect(res.body.accessToken.split('.').length).toBe(3);
  }, 15000);

  // ── А5: no Authorization header → 401 ──
  it('GET /api/v1/users без Authorization → 401 UNAUTHORIZED', async () => {
    if (skipIfNoDb()) return;
    const res = await request(app).get('/api/v1/users');
    expectErrorShape(res, 'UNAUTHORIZED', 401);
  }, 15000);

  // ── А4: corrupt Bearer token → 401 ──
  it('GET /api/v1/users с битым Bearer → 401', async () => {
    if (skipIfNoDb()) return;
    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', 'Bearer abc.def.ghi');
    expectErrorShape(res, 'UNAUTHORIZED', 401);
  }, 15000);

  // ── А6: admin-only POST /clients as user → 403 ──
  it('POST /api/v1/clients как user → 403 FORBIDDEN', async () => {
    if (skipIfNoDb()) return;
    const res = await request(app)
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Test Client' });
    expectErrorShape(res, 'FORBIDDEN', 403);
  }, 15000);

  // ── А6: admin-only POST /clients as admin → 201 ──
  it('POST /api/v1/clients как admin → 201', async () => {
    if (skipIfNoDb()) return;
    const res = await request(app)
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'LR9 Test Client' });
    expect(res.status).toBe(201);
    // cleanup
    if (res.body.id) {
      await pool.query('DELETE FROM clients WHERE id = $1', [res.body.id]);
    }
  }, 15000);

  // ── А7: ownership — foreign resource → 403 ──
  it('GET /api/v1/clients/:id (чужой клиент) → 403 FORBIDDEN', async () => {
    if (skipIfNoDb()) return;
    // Create a client owned by admin
    const cr = await request(app)
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Ownership Test Client' });
    const clientId = cr.body.id;
    // user (not owner) tries to GET → 403
    const res = await request(app)
      .get(`/api/v1/clients/${clientId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expectErrorShape(res, 'FORBIDDEN', 403);
    // cleanup
    if (clientId) {
      await pool.query('DELETE FROM clients WHERE id = $1', [clientId]);
    }
  }, 15000);

  // ── А7: admin can access any resource (bypass) ──
  it('GET /api/v1/clients/:id как admin (bypass ownership) → 200', async () => {
    if (skipIfNoDb()) return;
    const cr = await request(app)
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Admin Bypass Client' });
    const clientId = cr.body.id;
    const res = await request(app)
      .get(`/api/v1/clients/${clientId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    if (clientId) {
      await pool.query('DELETE FROM clients WHERE id = $1', [clientId]);
    }
  }, 15000);
});
