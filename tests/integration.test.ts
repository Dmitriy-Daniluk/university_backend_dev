import { Pool } from 'pg';
import request from 'supertest';
import { app } from '../cmd/app/main';
import { UserRepository } from '../internal/database/user.repository';
import { ErrNotFound, ErrAlreadyExists, ErrInvalidInput, DomainError } from '../internal/domain/errors';

let pool: Pool;
let userRepo: UserRepository;
// ЛР9: защищённые маршруты требуют Bearer-токен — регистрируем и логинимся
// одним пользователем, чтобы HTTP-тесты проходили requireAuth.
let authHeader: string;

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
  userRepo = new UserRepository(pool);
  const email = `integration-${Date.now()}@example.com`;
  const reg = await request(app).post('/api/v1/auth/register').send({
    email,
    password: 'secret123',
    full_name: 'Integration User',
  });
  expect(reg.status).toBe(201);
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: 'secret123' });
  expect(login.status).toBe(200);
  authHeader = 'Bearer ' + login.body.accessToken;
});

afterAll(async () => {
  await pool.end();
});

describe('User Repository — Lab#06 Repository & Data Access Layer', () => {
  test('create + getById: round-trip', async () => {
    const email = `test_${Date.now()}@example.com`;
    const user = await userRepo.create({
      email,
      password_hash: 'hash123',
      full_name: 'Test User',
      hourly_rate: 100.5,
      monthly_expenses: 2000,
      max_daily_hours: 8,
    });
    expect(user.id).toBeDefined();
    const fetched = await userRepo.getById(String(user.id));
    expect(fetched.email).toBe(email);
    expect(fetched.full_name).toBe('Test User');
    // cleanup
    await userRepo.delete(String(user.id));
  });

  test('getById: returns ErrNotFound for non-existent id', async () => {
    await expect(userRepo.getById('999999')).rejects.toThrow(ErrNotFound);
  });

  test('create: returns ErrAlreadyExists on duplicate email (pg 23505 mapping)', async () => {
    const email = `dup_${Date.now()}@example.com`;
    await userRepo.create({
      email,
      password_hash: 'hash',
      full_name: 'Dup User',
    });
    await expect(
      userRepo.create({
        email,
        password_hash: 'hash2',
        full_name: 'Dup User 2',
      })
    ).rejects.toThrow(ErrAlreadyExists);
    // cleanup both
    const rows = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    for (const r of rows.rows) {
      await userRepo.delete(String(r.id));
    }
  });

  test('list: respects limit (pagination cap)', async () => {
    const all = await userRepo.list(100, 0);
    expect(Array.isArray(all)).toBe(true);
    expect(all.length).toBeLessThanOrEqual(100);

    const limited = await userRepo.list(2, 0);
    expect(limited.length).toBeLessThanOrEqual(2);
  });

  test('delete + getById: returns ErrNotFound after delete', async () => {
    const email = `del_${Date.now()}@example.com`;
    const user = await userRepo.create({
      email,
      password_hash: 'hash',
      full_name: 'Delete Me',
    });
    await userRepo.delete(String(user.id));
    await expect(userRepo.getById(String(user.id))).rejects.toThrow(ErrNotFound);
  });

  test('SQL injection in getByEmail: no crash, returns ErrNotFound', async () => {
    const evil = `'; DROP TABLE users; --`;
    await expect(userRepo.getByEmail(evil)).rejects.toThrow(ErrNotFound);
    // table still exists
    const res = await pool.query("SELECT to_regclass('public.users') AS t");
    expect(res.rows[0].t).toBe('users');
  });

  test('HTTP: GET /api/v1/health returns 200', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
  });

  test('HTTP: GET /api/v1/users returns 200 with data array', async () => {
    const res = await request(app).get('/api/v1/users?limit=5').set('Authorization', authHeader);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'success');
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
    // password_hash must not leak
    if (res.body.data.length > 0) {
      expect(res.body.data[0]).not.toHaveProperty('password_hash');
    }
  });

  test('HTTP: GET /api/v1/users/{чужой id} returns 403 FORBIDDEN (ownership, ЛР9)', async () => {
    // ЛР9 А7: проверка владельца идёт ДО запроса в БД, поэтому чужой id
    // (существующий или отсутствующий) отдаёт 403 'Это чужой ресурс'
    // для роли user. Отсутствие записи (404) видно только владельцу/admin.
    const list = await request(app).get('/api/v1/users?limit=100').set('Authorization', authHeader);
    const maxId = list.body.data.reduce((m: number, u: { id: number }) => Math.max(m, u.id), 0);
    const res = await request(app).get(`/api/v1/users/${maxId + 1}`).set('Authorization', authHeader);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(res.body.error.message).toBe('Это чужой ресурс');
  });

  test('HTTP: GET /api/v1/users/abc (не-celoe) returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app).get('/api/v1/users/abc').set('Authorization', authHeader);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
