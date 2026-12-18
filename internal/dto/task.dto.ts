/**
 * DTOs for the Task entity.
 */

export interface CreateTaskRequest {
  project_id: string;
  title: string;
  description?: string;
  status?: 'Backlog' | 'Todo' | 'In_Progress' | 'Review' | 'Done';
  start_time?: string; // ISO 8601
  end_time?: string; // ISO 8601
  is_all_day?: boolean;
  estimated_hours?: number;
  cost?: number;
}

export interface TaskResponse {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: string;
  start_time: string | null;
  end_time: string | null;
  is_all_day: boolean;
  estimated_hours: number | null;
  spent_hours: number;
  cost: number | null;
  created_at: string;
}

export interface ListTasksResponse {
  items: TaskResponse[];
  count: number;
  limit: number;
  offset: number;
}
