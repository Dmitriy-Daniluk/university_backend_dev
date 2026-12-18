import { ITaskRepository } from '../database/interfaces';
import { IProjectRepository } from '../database/interfaces';
import { IClock } from '../utils/clock';
import { Task } from '../models/task.model';
import { ErrNotFound, ErrInvalidInput, ErrConflict } from '../domain/errors';
import {
  CreateTaskRequest,
  TaskResponse,
  ListTasksResponse,
} from '../dto/task.dto';

/**
 * TaskService — business logic for the Task entity.
 *
 * Business rules (T3):
 *   1. start_time, if provided, must not be in the past (ErrInvalidInput → 400).
 *   2. end_time, if provided, must be after start_time (ErrInvalidInput → 400).
 *   3. The project must exist (ErrNotFound → 404) — depends on other entity state.
 *
 * State-change operation (T2):
 *   - complete(): transitions status → 'Done'. Re-completing a done task
 *     raises ErrConflict (409).
 */
export class TaskService {
  constructor(
    private taskRepo: ITaskRepository,
    private projectRepo: IProjectRepository,
    private clock: IClock
  ) {}

  async create(req: CreateTaskRequest): Promise<Task> {
    if (!req.project_id || req.project_id.trim() === '') {
      throw new ErrInvalidInput('project_id is required');
    }
    if (!req.title || req.title.trim() === '') {
      throw new ErrInvalidInput('title is required');
    }

    // Rule 3: project must exist (state-dependent, other entity)
    await this.projectRepo.getById(req.project_id); // throws ErrNotFound

    let startTime: Date | null = null;
    let endTime: Date | null = null;
    if (req.start_time) {
      startTime = new Date(req.start_time);
      if (isNaN(startTime.getTime())) {
        throw new ErrInvalidInput('start_time must be a valid ISO date');
      }
      // Rule 1: no start time in the past
      if (startTime.getTime() < this.clock.now().getTime()) {
        throw new ErrInvalidInput(
          'start_time cannot be in the past'
        );
      }
    }
    if (req.end_time) {
      endTime = new Date(req.end_time);
      if (isNaN(endTime.getTime())) {
        throw new ErrInvalidInput('end_time must be a valid ISO date');
      }
      // Rule 2: end after start
      if (startTime && endTime.getTime() <= startTime.getTime()) {
        throw new ErrInvalidInput(
          'end_time must be after start_time'
        );
      }
    }

    const task: Task = {
      id: crypto.randomUUID(),
      project_id: req.project_id,
      title: req.title,
      description: req.description,
      status: req.status ?? 'Todo',
      start_time: startTime ?? undefined,
      end_time: endTime ?? undefined,
      is_all_day: req.is_all_day ?? false,
      is_recurring: false,
      recurrence_rule: undefined,
      estimated_hours: req.estimated_hours,
      spent_hours: 0,
      cost: req.cost,
      git_commit_sha: undefined,
      created_at: new Date(),
    };

    return this.taskRepo.create(task);
  }

  async getById(id: string): Promise<Task> {
    return this.taskRepo.getById(id);
  }

  async list(limit = 50, offset = 0): Promise<ListTasksResponse> {
    const tasks = await this.taskRepo.list(limit, offset);
    return {
      items: tasks.map(this.toResponse),
      count: tasks.length,
      limit,
      offset,
    };
  }

  /**
   * State-change operation: mark a task as Done.
   * 404 if not found, 409 if already Done.
   */
  async complete(id: string): Promise<Task> {
    const task = await this.taskRepo.getById(id); // ErrNotFound → 404
    if (task.status === 'Done') {
      throw new ErrConflict(`Task ${id} is already completed`);
    }
    const updated = await this.taskRepo.updateStatus(id, 'Done');
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.taskRepo.getById(id); // ErrNotFound → 404
    await this.taskRepo.delete(id);
  }

  private toResponse(t: Task): TaskResponse {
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
