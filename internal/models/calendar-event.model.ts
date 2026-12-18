export interface CalendarEvent {
  id: string;
  user_id: string;
  client_id?: string;
  project_id?: string;
  title: string;
  start_time: Date;
  end_time: Date;
  meeting_link?: string;
  audio_record_url?: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled' | 'No_Show';
  created_at: Date;
}