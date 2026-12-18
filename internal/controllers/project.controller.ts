import { Request, Response } from 'express';
import { IProjectRepository } from '../database/interfaces';
import { ErrNotFound, ErrInvalidInput, DomainError } from '../domain/errors';

export class ProjectController {
  private repo: IProjectRepository;

  constructor(repo: IProjectRepository) {
    this.repo = repo;
  }

  async getAllProjects(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const projects = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: projects, count: projects.length });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async getProjectById(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const project = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: project });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async createProject(req: Request, res: Response): Promise<void> {
    const { client_id, title, description, billing_type, total_budget, status, deadline } = req.body;
    if (!client_id || !title) {
      res.status(422).json({ status: 'error', message: 'client_id and title are required' });
      return;
    }
    try {
      const project = await this.repo.create({ client_id, title, description, billing_type, total_budget, status, deadline });
      res.status(201).json({ status: 'created', data: project });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async updateProject(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const { title, description, billing_type, total_budget, status, deadline } = req.body;
    try {
      const project = await this.repo.update(id, { title, description, billing_type, total_budget, status, deadline });
      res.status(200).json({ status: 'updated', data: project });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async deleteProject(req: Request, res: Response): Promise<void> {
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
