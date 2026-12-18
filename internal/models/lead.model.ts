export interface Lead {
  id: string;
  user_id: string;
  source: string;
  raw_text: string;
  ai_category?: string;
  priority_score?: number;
  status: 'New' | 'Contacted' | 'Qualified' | 'Lost' | 'Won';
  created_at: Date;
}