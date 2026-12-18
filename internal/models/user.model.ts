export interface User {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  hourly_rate?: number;
  monthly_expenses?: number;
  max_daily_hours?: number;
  created_at: Date;
}