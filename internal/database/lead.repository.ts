import { Pool } from 'pg';
import { Lead } from '../models/lead.model';
import { ILeadRepository } from './interfaces';
import { ErrNotFound, mapPgError } from '../domain/errors';

const LEAD_COLUMNS = 'id, user_id, source, raw_text, ai_category, priority_score, status, created_at';

export class LeadRepository implements ILeadRepository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async create(data: Omit<Lead, 'id' | 'created_at'>): Promise<Lead> {
    const query = `
      INSERT INTO leads (user_id, source, raw_text, ai_category, priority_score, status)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${LEAD_COLUMNS}
    `;
    const values = [data.user_id, data.source, data.raw_text, data.ai_category ?? null, data.priority_score ?? 0, data.status];
    try {
      const result = await this.pool.query(query, values);
      return result.rows[0] as Lead;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async getById(id: string): Promise<Lead> {
    const query = `SELECT ${LEAD_COLUMNS} FROM leads WHERE id = $1`;
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rows.length === 0) {
        throw new ErrNotFound('Lead not found');
      }
      return result.rows[0] as Lead;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async list(limit: number, offset: number): Promise<Lead[]> {
    const cappedLimit = Math.min(Math.max(limit, 1), 100);
    const query = `
      SELECT ${LEAD_COLUMNS} FROM leads
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
    `;
    try {
      const result = await this.pool.query(query, [cappedLimit, offset]);
      return result.rows as Lead[];
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async delete(id: string): Promise<void> {
    const query = 'DELETE FROM leads WHERE id = $1';
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rowCount === 0) {
        throw new ErrNotFound('Lead not found');
      }
    } catch (err) {
      throw mapPgError(err);
    }
  }
}
