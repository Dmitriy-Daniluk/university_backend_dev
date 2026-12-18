export interface Client {
  id: string;
  user_id: string;
  name: string;
  contact_info: string;
  source_channel: string;
  trust_rating: number;
  created_at: Date;
}