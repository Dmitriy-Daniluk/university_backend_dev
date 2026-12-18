import { Pool } from 'pg';
import { Transaction } from '../models/transaction.model';
import { ITransactionRepository } from './interfaces';
import { ErrNotFound, mapPgError } from '../domain/errors';

const TRANSACTION_COLUMNS = 'id, project_id, amount, type, status, payment_date, fiscal_receipt_id, created_at';

export class TransactionRepository implements ITransactionRepository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async create(data: Omit<Transaction, 'id' | 'created_at'>): Promise<Transaction> {
    const query = `
      INSERT INTO transactions (project_id, amount, type, status, payment_date, fiscal_receipt_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${TRANSACTION_COLUMNS}
    `;
    const values = [data.project_id, data.amount, data.type, data.status, data.payment_date ?? null, data.fiscal_receipt_id ?? null];
    try {
      const result = await this.pool.query(query, values);
      return result.rows[0] as Transaction;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async getById(id: string): Promise<Transaction> {
    const query = `SELECT ${TRANSACTION_COLUMNS} FROM transactions WHERE id = $1`;
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rows.length === 0) {
        throw new ErrNotFound('Transaction not found');
      }
      return result.rows[0] as Transaction;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async list(limit: number, offset: number): Promise<Transaction[]> {
    const cappedLimit = Math.min(Math.max(limit, 1), 100);
    const query = `
      SELECT ${TRANSACTION_COLUMNS} FROM transactions
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
    `;
    try {
      const result = await this.pool.query(query, [cappedLimit, offset]);
      return result.rows as Transaction[];
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async delete(id: string): Promise<void> {
    const query = 'DELETE FROM transactions WHERE id = $1';
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rowCount === 0) {
        throw new ErrNotFound('Transaction not found');
      }
    } catch (err) {
      throw mapPgError(err);
    }
  }
}
