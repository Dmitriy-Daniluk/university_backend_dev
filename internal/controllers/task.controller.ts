import { Request, Response, NextFunction } from 'express';
import { TaskService } from '../services/task.service';
import {
  CreateTaskRequest,
  TaskResponse,
} from '../dto/task.dto';

/**
 * TaskController — thin HTTP layer.
 * No SQL, no business rules here. All logic is in TaskService.
 * Errors bubble up to the central error middleware.
 */
export class TaskController {
  constructor(private service: TaskService) {}

  async createTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto: CreateTaskRequest = req.body;
      const task = await this.service.create(dto);
      res.status(201).set('Location', `/api/v1/tasks/${task.id}`).json({
        status: 'created',
        data: this.toResponse(task),
      });
    } catch (err) {
      next(err);
    }
  }

  async getTaskById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const task = await this.service.getById(req.params.id);
      res.status(200).json({ status: 'success', data: this.toResponse(task) });
    } catch (err) {
      next(err);
    }
  }

  async getAllTasks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 50;
      const offset = parseInt(req.query.offset as string, 10) || 0;
      const result = await this.service.list(limit, offset);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  async completeTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const task = await this.service.complete(req.params.id);
      res.status(200).json({ status: 'success', data: this.toResponse(task) });
    } catch (err) {
      next(err);
    }
  }

  async deleteTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.service.delete(req.params.id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  private toResponse(t: {
    id: string; project_id: string; title: string;
    description?: string | null; status: string;
    start_time?: Date | null; end_time?: Date | null;
    is_all_day?: boolean; estimated_hours?: number | null;
    spent_hours?: number; cost?: number | null; created_at: Date;
  }): TaskResponse {
    return {
      id: t.id,
      project_id: t.project_id,
      title: t.title,
      description: t.description ?? null,
      status: t.status,
      start_time: t.start_time ? t.start_time.toISOString() : null,
      end_time: t.end_time ? t.end_time.toISOString() : null,
      is_all_day: t.is_all_day ?? false,
      estimated_hours: t.estimated_hours ?? null,
      spent_hours: t.spent_hours ?? 0,
      cost: t.cost ?? null,
      created_at: t.created_at.toISOString(),
    };
  }
}
