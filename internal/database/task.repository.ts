import { Pool } from 'pg';
import { Task } from '../models/task.model';
import { ITaskRepository } from './interfaces';
import { ErrNotFound, mapPgError } from '../domain/errors';

const TASK_COLUMNS = 'id, project_id, title, description, status, start_time, end_time, is_all_day, is_recurring, recurrence_rule, estimated_hours, spent_hours, cost, git_commit_sha, created_at';

export class TaskRepository implements ITaskRepository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async create(data: Omit<Task, 'id' | 'created_at'>): Promise<Task> {
    const query = `
      INSERT INTO tasks (project_id, title, description, status, start_time, end_time, is_all_day, is_recurring, recurrence_rule, estimated_hours, spent_hours, cost, git_commit_sha)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING ${TASK_COLUMNS}
    `;
    const values = [
      data.project_id, data.title, data.description ?? null, data.status,
      data.start_time ?? null, data.end_time ?? null, data.is_all_day ?? false,
      data.is_recurring ?? false, data.recurrence_rule ?? null,
      data.estimated_hours ?? null, data.spent_hours ?? 0, data.cost ?? null,
      data.git_commit_sha ?? null,
    ];
    try {
      const result = await this.pool.query(query, values);
      return result.rows[0] as Task;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async getById(id: string): Promise<Task> {
    const query = `SELECT ${TASK_COLUMNS} FROM tasks WHERE id = $1`;
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rows.length === 0) {
        throw new ErrNotFound('Task not found');
      }
      return result.rows[0] as Task;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async list(limit: number, offset: number): Promise<Task[]> {
    const cappedLimit = Math.min(Math.max(limit, 1), 100);
    const query = `
      SELECT ${TASK_COLUMNS} FROM tasks
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
    `;
    try {
      const result = await this.pool.query(query, [cappedLimit, offset]);
      return result.rows as Task[];
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async updateStatus(id: string, status: Task['status']): Promise<Task> {
    const query = `UPDATE tasks SET status = $1 WHERE id = $2 RETURNING ${TASK_COLUMNS}`;
    try {
      const result = await this.pool.query(query, [status, id]);
      if (result.rows.length === 0) {
        throw new ErrNotFound('Task not found');
      }
      return result.rows[0] as Task;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async hasTasksByProject(projectId: string): Promise<boolean> {
    const query = 'SELECT 1 FROM tasks WHERE project_id = $1 LIMIT 1';
    try {
      const result = await this.pool.query(query, [projectId]);
      return result.rows.length > 0;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async delete(id: string): Promise<void> {
    const query = 'DELETE FROM tasks WHERE id = $1';
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rowCount === 0) {
        throw new ErrNotFound('Task not found');
      }
    } catch (err) {
      throw mapPgError(err);
    }
  }
}
