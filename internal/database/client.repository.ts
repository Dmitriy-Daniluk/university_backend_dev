import { Pool } from 'pg';
import { Client } from '../models/client.model';
import { IClientRepository } from './interfaces';
import { ErrNotFound, mapPgError } from '../domain/errors';

const CLIENT_COLUMNS = 'id, user_id, name, contact_info, source_channel, trust_rating, created_at';

export class ClientRepository implements IClientRepository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async create(data: Omit<Client, 'id' | 'created_at'>): Promise<Client> {
    const query = `
      INSERT INTO clients (user_id, name, contact_info, source_channel, trust_rating)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING ${CLIENT_COLUMNS}
    `;
    const values = [data.user_id, data.name, data.contact_info, data.source_channel, data.trust_rating ?? 0];
    try {
      const result = await this.pool.query(query, values);
      return result.rows[0] as Client;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async getById(id: string): Promise<Client> {
    const query = `SELECT ${CLIENT_COLUMNS} FROM clients WHERE id = $1`;
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rows.length === 0) {
        throw new ErrNotFound('Client not found');
      }
      return result.rows[0] as Client;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async list(limit: number, offset: number): Promise<Client[]> {
    const cappedLimit = Math.min(Math.max(limit, 1), 100);
    const query = `
      SELECT ${CLIENT_COLUMNS} FROM clients
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
    `;
    try {
      const result = await this.pool.query(query, [cappedLimit, offset]);
      return result.rows as Client[];
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async delete(id: string): Promise<void> {
    const query = 'DELETE FROM clients WHERE id = $1';
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rowCount === 0) {
        throw new ErrNotFound('Client not found');
      }
    } catch (err) {
      throw mapPgError(err);
    }
  }
}
