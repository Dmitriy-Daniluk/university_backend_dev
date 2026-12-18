import { Pool } from 'pg';
import { User } from '../models/user.model';
import { IUserRepository } from './interfaces';
import { ErrNotFound, mapPgError } from '../domain/errors';

const USER_COLUMNS = 'id, email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours, created_at';

export class UserRepository implements IUserRepository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async create(data: Omit<User, 'id' | 'created_at'>): Promise<User> {
    const query = `
      INSERT INTO users (email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${USER_COLUMNS}
    `;
    const values = [data.email, data.password_hash, data.full_name, data.hourly_rate ?? null, data.monthly_expenses ?? null, data.max_daily_hours ?? null];
    try {
      const result = await this.pool.query(query, values);
      return result.rows[0] as User;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async getById(id: string): Promise<User> {
    const query = `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`;
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rows.length === 0) {
        throw new ErrNotFound('User not found');
      }
      return result.rows[0] as User;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async getByEmail(email: string): Promise<User> {
    const query = `SELECT ${USER_COLUMNS} FROM users WHERE email = $1`;
    try {
      const result = await this.pool.query(query, [email]);
      if (result.rows.length === 0) {
        throw new ErrNotFound('User not found');
      }
      return result.rows[0] as User;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async list(limit: number, offset: number): Promise<User[]> {
    const cappedLimit = Math.min(Math.max(limit, 1), 100);
    const query = `
      SELECT ${USER_COLUMNS} FROM users
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
    `;
    try {
      const result = await this.pool.query(query, [cappedLimit, offset]);
      return result.rows as User[];
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async update(id: string, data: Partial<Omit<User, 'id' | 'created_at'>>): Promise<User> {
    const allowedFields = ['email', 'password_hash', 'full_name', 'hourly_rate', 'monthly_expenses', 'max_daily_hours'];
    const updates: string[] = [];
    const values: any[] = [];
    let paramIdx = 1;

    for (const [key, value] of Object.entries(data)) {
      if (allowedFields.includes(key)) {
        updates.push(`${key} = $${paramIdx++}`);
        values.push(value);
      }
    }

    if (updates.length === 0) {
      return this.getById(id);
    }

    values.push(id);
    const query = `
      UPDATE users SET ${updates.join(', ')}
      WHERE id = $${paramIdx}
      RETURNING ${USER_COLUMNS}
    `;
    try {
      const result = await this.pool.query(query, values);
      if (result.rowCount === 0) {
        throw new ErrNotFound('User not found');
      }
      return result.rows[0] as User;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async delete(id: string): Promise<void> {
    const query = 'DELETE FROM users WHERE id = $1';
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rowCount === 0) {
        throw new ErrNotFound('User not found');
      }
    } catch (err) {
      throw mapPgError(err);
    }
  }
}
