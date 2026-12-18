import { Request, Response } from 'express';
import { ILeadRepository } from '../database/interfaces';
import { ErrNotFound, ErrInvalidInput, DomainError } from '../domain/errors';

export class LeadController {
  private repo: ILeadRepository;

  constructor(repo: ILeadRepository) {
    this.repo = repo;
  }

  async getAllLeads(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const leads = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: leads, count: leads.length });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async getLeadById(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const lead = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: lead });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async createLead(req: Request, res: Response): Promise<void> {
    const { user_id, source, raw_text, ai_category, priority_score, status } = req.body;
    if (!user_id || !source || !raw_text) {
      res.status(422).json({ status: 'error', message: 'user_id, source, and raw_text are required' });
      return;
    }
    try {
      const lead = await this.repo.create({ user_id, source, raw_text, ai_category, priority_score, status });
      res.status(201).json({ status: 'created', data: lead });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async deleteLead(req: Request, res: Response): Promise<void> {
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
