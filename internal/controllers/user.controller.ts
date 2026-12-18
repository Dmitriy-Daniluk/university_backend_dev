import { Request, Response } from 'express';
import { UserRepository } from '../database/user.repository';
import { IUserRepository } from '../database/interfaces';
import { ErrNotFound, ErrAlreadyExists, ErrInvalidInput, DomainError } from '../domain/errors';

export class UserController {
  private repo: IUserRepository;

  constructor(repo: IUserRepository) {
    this.repo = repo;
  }

  async getAllUsers(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const users = await this.repo.list(limit, offset);
      const publicUsers = users.map(({ password_hash, ...rest }) => rest);
      res.status(200).json({ status: 'success', data: publicUsers, count: publicUsers.length });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async getUserById(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const user = await this.repo.getById(id);
      const { password_hash, ...publicUser } = user;
      res.status(200).json({ status: 'success', data: publicUser });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async createUser(req: Request, res: Response): Promise<void> {
    const { email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours } = req.body;
    if (!email || !password_hash || !full_name) {
      res.status(422).json({ status: 'error', message: 'email, password_hash, and full_name are required' });
      return;
    }
    try {
      const user = await this.repo.create({ email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours });
      const { password_hash: _, ...publicUser } = user;
      res.status(201).json({ status: 'created', data: publicUser });
    } catch (err) {
      if (err instanceof ErrAlreadyExists) {
        res.status(409).json({ status: 'error', message: 'User with this email already exists' });
        return;
      }
      this.handleError(res, err);
    }
  }

  async updateUser(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const { email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours } = req.body;
    try {
      const user = await this.repo.update(id, { email, password_hash, full_name, hourly_rate, monthly_expenses, max_daily_hours });
      const { password_hash: _, ...publicUser } = user;
      res.status(200).json({ status: 'updated', data: publicUser });
    } catch (err) {
      if (err instanceof ErrAlreadyExists) {
        res.status(409).json({ status: 'error', message: 'User with this email already exists' });
        return;
      }
      this.handleError(res, err);
    }
  }

  async deleteUser(req: Request, res: Response): Promise<void> {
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
