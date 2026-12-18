import { Pool } from 'pg';
import { Project } from '../models/project.model';
import { IProjectRepository } from './interfaces';
import { ErrNotFound, mapPgError } from '../domain/errors';

const PROJECT_COLUMNS = 'id, client_id, title, description, billing_type, total_budget, status, deadline, created_at';

export class ProjectRepository implements IProjectRepository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async create(data: Omit<Project, 'id' | 'created_at'>): Promise<Project> {
    const query = `
      INSERT INTO projects (client_id, title, description, billing_type, total_budget, status, deadline)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING ${PROJECT_COLUMNS}
    `;
    const values = [data.client_id, data.title, data.description ?? null, data.billing_type, data.total_budget ?? null, data.status, data.deadline ?? null];
    try {
      const result = await this.pool.query(query, values);
      return result.rows[0] as Project;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async getById(id: string): Promise<Project> {
    const query = `SELECT ${PROJECT_COLUMNS} FROM projects WHERE id = $1`;
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rows.length === 0) {
        throw new ErrNotFound('Project not found');
      }
      return result.rows[0] as Project;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async list(limit: number, offset: number): Promise<Project[]> {
    const cappedLimit = Math.min(Math.max(limit, 1), 100);
    const query = `
      SELECT ${PROJECT_COLUMNS} FROM projects
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
    `;
    try {
      const result = await this.pool.query(query, [cappedLimit, offset]);
      return result.rows as Project[];
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async update(id: string, data: Partial<Omit<Project, 'id' | 'created_at'>>): Promise<Project> {
    const allowedFields = ['client_id', 'title', 'description', 'billing_type', 'total_budget', 'status', 'deadline'];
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
      UPDATE projects SET ${updates.join(', ')}
      WHERE id = $${paramIdx}
      RETURNING ${PROJECT_COLUMNS}
    `;
    try {
      const result = await this.pool.query(query, values);
      if (result.rowCount === 0) {
        throw new ErrNotFound('Project not found');
      }
      return result.rows[0] as Project;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async delete(id: string): Promise<void> {
    const query = 'DELETE FROM projects WHERE id = $1';
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rowCount === 0) {
        throw new ErrNotFound('Project not found');
      }
    } catch (err) {
      throw mapPgError(err);
    }
  }
}
