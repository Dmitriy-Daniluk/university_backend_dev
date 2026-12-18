import { Request, Response, NextFunction } from 'express';
import { ITransactionRepository } from '../database/interfaces';

export class TransactionController {
  private repo: ITransactionRepository;

  constructor(repo: ITransactionRepository) {
    this.repo = repo;
  }

  async getAllTransactions(req: Request, res: Response, next: NextFunction): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const transactions = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: transactions, count: transactions.length });
    } catch (err) {
      next(err);
    }
  }

  async getTransactionById(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      const transaction = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: transaction });
    } catch (err) {
      next(err);
    }
  }

  async createTransaction(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { project_id, amount, type, status, payment_date, fiscal_receipt_id } = req.body;
    try {
      const transaction = await this.repo.create({ project_id, amount, type, status, payment_date, fiscal_receipt_id });
      res.status(201).json({ status: 'created', data: transaction });
    } catch (err) {
      next(err);
    }
  }

  async deleteTransaction(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      await this.repo.delete(id);
      res.status(200).json({ status: 'deleted' });
    } catch (err) {
      next(err);
    }
  }
}
