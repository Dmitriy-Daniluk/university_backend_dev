import { Request, Response } from 'express';
import { ITaskRepository } from '../database/interfaces';
import { ErrNotFound, ErrInvalidInput, DomainError } from '../domain/errors';

export class TaskController {
  private repo: ITaskRepository;

  constructor(repo: ITaskRepository) {
    this.repo = repo;
  }

  async getAllTasks(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const tasks = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: tasks, count: tasks.length });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async getTaskById(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const task = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: task });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async createTask(req: Request, res: Response): Promise<void> {
    const { project_id, title, description, status, start_time, end_time, is_all_day, is_recurring, recurrence_rule, estimated_hours, spent_hours, cost, git_commit_sha } = req.body;
    if (!project_id || !title) {
      res.status(422).json({ status: 'error', message: 'project_id and title are required' });
      return;
    }
    try {
      const task = await this.repo.create({ project_id, title, description, status, start_time, end_time, is_all_day, is_recurring, recurrence_rule, estimated_hours, spent_hours, cost, git_commit_sha });
      res.status(201).json({ status: 'created', data: task });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async deleteTask(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      await this.repo.delete(id);
      res.status(200).json({ status: 'deleted' });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  private handleError(res: Response, err: unknown): void {
    if (err instanceof ErrNotFound) {
      res.status(404).json({ status: 'error', message: 'Resource not found' });
    } else if (err instanceof ErrInvalidInput) {
      res.status(422).json({ status: 'error', message: 'Invalid input' });
    } else if (err instanceof DomainError) {
      res.status(409).json({ status: 'error', message: err.message });
    } else {
      res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
  }
}
