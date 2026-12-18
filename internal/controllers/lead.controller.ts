import { Request, Response, NextFunction } from 'express';
import { ILeadRepository } from '../database/interfaces';

export class LeadController {
  private repo: ILeadRepository;

  constructor(repo: ILeadRepository) {
    this.repo = repo;
  }

  async getAllLeads(req: Request, res: Response, next: NextFunction): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const leads = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: leads, count: leads.length });
    } catch (err) {
      next(err);
    }
  }

  async getLeadById(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      const lead = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: lead });
    } catch (err) {
      next(err);
    }
  }

  async createLead(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { user_id, source, raw_text, ai_category, priority_score, status } = req.body;
    try {
      const lead = await this.repo.create({ user_id, source, raw_text, ai_category, priority_score, status });
      res.status(201).json({ status: 'created', data: lead });
    } catch (err) {
      next(err);
    }
  }

  async deleteLead(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      await this.repo.delete(id);
      res.status(200).json({ status: 'deleted' });
    } catch (err) {
      next(err);
    }
  }
}
