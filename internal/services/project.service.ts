import { IProjectRepository } from '../database/interfaces';
import { ITaskRepository } from '../database/interfaces';
import { Project } from '../models/project.model';
import { ErrNotFound, ErrInvalidInput, ErrConflict } from '../domain/errors';
import {
  CreateProjectRequest,
  UpdateProjectRequest,
  ProjectResponse,
  ListProjectsResponse,
} from '../dto/project.dto';

/**
 * ProjectService — business logic for the Project entity.
 * Receives repositories via dependency injection (constructor),
 * never touches HTTP objects.
 */
export class ProjectService {
  constructor(
    private projectRepo: IProjectRepository,
    private taskRepo: ITaskRepository
  ) {}

  async create(req: CreateProjectRequest): Promise<Project> {
    if (!req.client_id || req.client_id.trim() === '') {
      throw new ErrInvalidInput('client_id is required');
    }
    if (!req.title || req.title.trim() === '') {
      throw new ErrInvalidInput('title is required');
    }

    const project: Project = {
      id: crypto.randomUUID(),
      client_id: req.client_id,
      title: req.title,
      description: req.description,
      billing_type: req.billing_type ?? 'Hourly',
      total_budget: req.total_budget,
      status: req.status ?? 'Lead',
      deadline: req.deadline ? new Date(req.deadline) : undefined,
      created_at: new Date(),
    };

    return this.projectRepo.create(project);
  }

  async getById(id: string): Promise<Project> {
    return this.projectRepo.getById(id);
  }

  async list(limit = 50, offset = 0): Promise<ListProjectsResponse> {
    const projects = await this.projectRepo.list(limit, offset);
    return {
      items: projects.map(this.toResponse),
      count: projects.length,
      limit,
      offset,
    };
  }

  async update(id: string, req: UpdateProjectRequest): Promise<Project> {
    const existing = await this.projectRepo.getById(id); // 404 if not found
    const updates: Partial<Project> = {};
    if (req.client_id !== undefined) updates.client_id = req.client_id;
    if (req.title !== undefined) updates.title = req.title;
    if (req.description !== undefined) updates.description = req.description ?? undefined;
    if (req.billing_type !== undefined) updates.billing_type = req.billing_type;
    if (req.total_budget !== undefined) updates.total_budget = req.total_budget ?? undefined;
    if (req.status !== undefined) updates.status = req.status;
    if (req.deadline !== undefined) {
      updates.deadline = req.deadline ? new Date(req.deadline) : undefined;
    }
    return this.projectRepo.update(id, updates);
  }

  async delete(id: string): Promise<void> {
    const existing = await this.projectRepo.getById(id); // 404 if not found
    const hasTasks = await this.taskRepo.hasTasksByProject(id);
    if (hasTasks) {
      throw new ErrConflict(
        `Cannot delete project ${id}: it has linked tasks`
      );
    }
    await this.projectRepo.delete(id);
  }

  private toResponse(p: Project): ProjectResponse {
    return {
      id: p.id,
      client_id: p.client_id,
      title: p.title,
      description: p.description ?? null,
      billing_type: p.billing_type,
      total_budget: p.total_budget ?? null,
      status: p.status,
      deadline: p.deadline ? p.deadline.toISOString() : null,
      created_at: p.created_at.toISOString(),
    };
  }
}
