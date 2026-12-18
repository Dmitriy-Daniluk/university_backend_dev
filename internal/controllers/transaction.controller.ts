import { Request, Response } from 'express';
import { ITransactionRepository } from '../database/interfaces';
import { ErrNotFound, ErrInvalidInput, DomainError } from '../domain/errors';

export class TransactionController {
  private repo: ITransactionRepository;

  constructor(repo: ITransactionRepository) {
    this.repo = repo;
  }

  async getAllTransactions(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const transactions = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: transactions, count: transactions.length });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async getTransactionById(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const transaction = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: transaction });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async createTransaction(req: Request, res: Response): Promise<void> {
    const { project_id, amount, type, status, payment_date, fiscal_receipt_id } = req.body;
    if (!project_id || !amount || !type) {
      res.status(422).json({ status: 'error', message: 'project_id, amount, and type are required' });
      return;
    }
    try {
      const transaction = await this.repo.create({ project_id, amount, type, status, payment_date, fiscal_receipt_id });
      res.status(201).json({ status: 'created', data: transaction });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async deleteTransaction(req: Request, res: Response): Promise<void> {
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
