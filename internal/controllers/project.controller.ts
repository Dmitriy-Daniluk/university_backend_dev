import { Request, Response, NextFunction } from 'express';
import { ProjectService } from '../services/project.service';
import {
  CreateProjectRequest,
  UpdateProjectRequest,
  ProjectResponse,
} from '../dto/project.dto';

/**
 * ProjectController — thin HTTP layer.
 * No SQL, no business rules here. All logic is in ProjectService.
 * Errors are NOT handled here — they bubble up to the central
 * error middleware (internal/middleware/error-handler.ts).
 */
export class ProjectController {
  constructor(private service: ProjectService) {}

  async createProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto: CreateProjectRequest = req.body;
      const project = await this.service.create(dto);
      res.status(201).set('Location', `/api/v1/projects/${project.id}`).json({
        status: 'created',
        data: this.toResponse(project),
      });
    } catch (err) {
      next(err);
    }
  }

  async getProjectById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const project = await this.service.getById(req.params.id);
      res.status(200).json({ status: 'success', data: this.toResponse(project) });
    } catch (err) {
      next(err);
    }
  }

  async getAllProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 50;
      const offset = parseInt(req.query.offset as string, 10) || 0;
      const result = await this.service.list(limit, offset);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  async updateProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto: UpdateProjectRequest = req.body;
      const project = await this.service.update(req.params.id, dto);
      res.status(200).json({ status: 'updated', data: this.toResponse(project) });
    } catch (err) {
      next(err);
    }
  }

  async deleteProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.service.delete(req.params.id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  private toResponse(p: {
    id: string; client_id: string; title: string;
    description?: string | null; billing_type: string;
    total_budget?: number | null; status: string;
    deadline?: Date | null; created_at: Date;
  }): ProjectResponse {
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
