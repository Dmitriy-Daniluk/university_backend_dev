export interface Project {
  id: string;
  client_id: string;
  title: string;
  description?: string;
  billing_type: 'Hourly' | 'Fixed';
  total_budget?: number;
  status: 'Lead' | 'In_Progress' | 'Review' | 'Completed' | 'Cancelled';
  deadline?: Date;
  created_at: Date;
}