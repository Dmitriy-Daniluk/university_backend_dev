import { Request, Response, NextFunction } from 'express';
import { IClientRepository } from '../database/interfaces';

export class ClientController {
  private repo: IClientRepository;

  constructor(repo: IClientRepository) {
    this.repo = repo;
  }

  async getAllClients(req: Request, res: Response, next: NextFunction): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const clients = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: clients, count: clients.length });
    } catch (err) {
      next(err);
    }
  }

  async getClientById(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      const client = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: client });
    } catch (err) {
      next(err);
    }
  }

  async createClient(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { user_id, name, contact_info, source_channel, trust_rating } = req.body;
    try {
      const client = await this.repo.create({ user_id, name, contact_info, source_channel, trust_rating });
      res.status(201).json({ status: 'created', data: client });
    } catch (err) {
      next(err);
    }
  }

  async deleteClient(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      await this.repo.delete(id);
      res.status(200).json({ status: 'deleted' });
    } catch (err) {
      next(err);
    }
  }
}
