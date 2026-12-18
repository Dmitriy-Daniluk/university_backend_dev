export interface Transaction {
  id: string;
  project_id: string;
  amount: number;
  type: 'Income' | 'Expense';
  status: 'Pending' | 'Completed' | 'Failed' | 'Cancelled';
  payment_date?: Date;
  fiscal_receipt_id?: string;
  created_at: Date;
}