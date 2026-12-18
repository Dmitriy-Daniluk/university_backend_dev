export interface Task {
  id: string;
  project_id: string;
  title: string;
  description?: string;
  status: 'Backlog' | 'Todo' | 'In_Progress' | 'Review' | 'Done';
  start_time?: Date;
  end_time?: Date;
  is_all_day?: boolean;
  is_recurring?: boolean;
  recurrence_rule?: string;
  estimated_hours?: number;
  spent_hours?: number;
  cost?: number;
  git_commit_sha?: string;
  created_at: Date;
}