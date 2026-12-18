import { Request, Response } from 'express';
import { IClientRepository } from '../database/interfaces';
import { ErrNotFound, ErrAlreadyExists, ErrInvalidInput, DomainError } from '../domain/errors';

export class ClientController {
  private repo: IClientRepository;

  constructor(repo: IClientRepository) {
    this.repo = repo;
  }

  async getAllClients(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const clients = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: clients, count: clients.length });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async getClientById(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const client = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: client });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async createClient(req: Request, res: Response): Promise<void> {
    const { user_id, name, contact_info, source_channel, trust_rating } = req.body;
    if (!user_id || !name || !source_channel) {
      res.status(422).json({ status: 'error', message: 'user_id, name, and source_channel are required' });
      return;
    }
    try {
      const client = await this.repo.create({ user_id, name, contact_info, source_channel, trust_rating });
      res.status(201).json({ status: 'created', data: client });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async deleteClient(req: Request, res: Response): Promise<void> {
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
    } else if (err instanceof ErrAlreadyExists) {
      res.status(409).json({ status: 'error', message: 'Resource already exists' });
    } else if (err instanceof ErrInvalidInput) {
      res.status(422).json({ status: 'error', message: 'Invalid input' });
    } else if (err instanceof DomainError) {
      res.status(409).json({ status: 'error', message: err.message });
    } else {
      res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
  }
}
