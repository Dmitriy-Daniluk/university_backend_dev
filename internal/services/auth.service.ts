import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import { config } from '../config/config';
import { ErrAlreadyExists, ErrNotFound, ErrUnauthorized } from '../domain/errors';

const BCRYPT_ROUNDS = 10;

/**
 * ЛР 9: Authentication service (JWT + bcrypt).
 *
 * А2: register — email + password (>= 8), unique email → 409 CONFLICT, bcrypt hash
 * А3: login  — success → 200 {accessToken, tokenType, expiresIn}; fail → 401
 *              (single message: no user enumeration)
 * А4: token  — HS256, Payload: { sub: userId, role, iat, exp }; secret from JWT_SECRET env
 */

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  hourly_rate: number | string;
  monthly_expenses: number | string;
  max_daily_hours: number | null;
  role: string;
  created_at: Date;
}

export interface PublicUser {
  id: number;
  email: string;
  full_name: string;
  hourly_rate: number | string;
  monthly_expenses: number | string;
  max_daily_hours: number | null;
  role: string;
  created_at: Date;
}

export interface TokenPayload {
  sub: number; // user id (JWT standard allows string|number)
  role: string;
  iat?: number;
  exp?: number;
}

export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string; // TTL string, e.g. "1h"
  user: PublicUser;
}

export class AuthService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /** А2: create account. email unique → 409. password hashed with bcrypt (cost 10). */
  async register(email: string, password: string, fullName: string): Promise<PublicUser> {
    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      const res = await this.pool.query<UserRow>(
        `INSERT INTO users (email, password_hash, full_name, role)
         VALUES ($1, $2, $3, 'user')
         RETURNING id, email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours, role, created_at`,
        [email, hash, fullName],
      );
      return this.toPublic(res.rows[0]);
    } catch (err: any) {
      if (err.code === '23505') {
        throw new ErrAlreadyExists('Пользователь с таким email уже существует');
      }
      throw err;
    }
  }

  /** А3: login. Single failure message for wrong email OR wrong password (no enumeration). */
  async login(email: string, password: string): Promise<LoginResult> {
    const res = await this.pool.query<UserRow>(
      'SELECT id, email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours, role, created_at FROM users WHERE email = $1',
      [email],
    );
    const user = res.rows[0];

    // No user OR wrong password → SAME 401 message
    if (!user) {
      throw new ErrUnauthorized('Неверный email или пароль');
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      throw new ErrUnauthorized('Неверный email или пароль');
    }

    return {
      accessToken: this.issueToken(user.id, user.role),
      tokenType: 'Bearer',
      expiresIn: config.jwtTtl,
      user: this.toPublic(user),
    };
  }

  /** А4: verify Bearer token. Throws ErrUnauthorized on bad signature / expired. */
  verifyToken(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      if (typeof decoded === 'string' || decoded.sub === undefined) {
        throw new ErrUnauthorized('Некорректный токен');
      }
      return decoded as unknown as TokenPayload;
    } catch (err: any) {
      if (err instanceof ErrUnauthorized) throw err;
      if (err?.name === 'TokenExpiredError') {
        throw new ErrUnauthorized('Токен истёк');
      }
      if (err?.name === 'JsonWebTokenError') {
        throw new ErrUnauthorized('Некорректный токен');
      }
      throw new ErrUnauthorized('Некорректный токен');
    }
  }

  /** Load user by id (for ownership checks / user context). */
  async getUserById(id: number): Promise<PublicUser | null> {
    const res = await this.pool.query<UserRow>(
      'SELECT id, email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours, role, created_at FROM users WHERE id = $1',
      [id],
    );
    return res.rows[0] ? this.toPublic(res.rows[0]) : null;
  }

  private issueToken(userId: number, role: string): string {
    const payload: TokenPayload = { sub: userId, role };
    return jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtTtl as jwt.SignOptions['expiresIn'],
      algorithm: 'HS256',
    });
  }

  private toPublic(row: UserRow): PublicUser {
    return {
      id: row.id,
      email: row.email,
      full_name: row.full_name,
      hourly_rate: row.hourly_rate,
      monthly_expenses: row.monthly_expenses,
      max_daily_hours: row.max_daily_hours,
      role: row.role,
      created_at: row.created_at,
    };
  }
}
