/**
 * DTOs for the Project entity.
 * Request DTOs — what a client sends.
 * Response DTOs — what the API returns (no confidential fields).
 */

export interface CreateProjectRequest {
  client_id: string;
  title: string;
  description?: string;
  billing_type?: 'Hourly' | 'Fixed';
  total_budget?: number;
  status?: 'Lead' | 'In_Progress' | 'Review' | 'Completed' | 'Cancelled';
  deadline?: string; // ISO 8601
}

export interface UpdateProjectRequest {
  client_id?: string;
  title?: string;
  description?: string | null;
  billing_type?: 'Hourly' | 'Fixed';
  total_budget?: number | null;
  status?: 'Lead' | 'In_Progress' | 'Review' | 'Completed' | 'Cancelled';
  deadline?: string | null;
}

export interface ProjectResponse {
  id: string;
  client_id: string;
  title: string;
  description: string | null;
  billing_type: string;
  total_budget: number | null;
  status: string;
  deadline: string | null;
  created_at: string;
}

export interface ListProjectsResponse {
  items: ProjectResponse[];
  count: number;
  limit: number;
  offset: number;
}
