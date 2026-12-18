import { Pool } from 'pg';
import { CalendarEvent } from '../models/calendar-event.model';
import { ICalendarEventRepository } from './interfaces';
import { ErrNotFound, mapPgError } from '../domain/errors';

const CALENDAR_EVENT_COLUMNS = 'id, user_id, client_id, project_id, title, start_time, end_time, meeting_link, audio_record_url, status, created_at';

export class CalendarEventRepository implements ICalendarEventRepository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async create(data: Omit<CalendarEvent, 'id' | 'created_at'>): Promise<CalendarEvent> {
    const query = `
      INSERT INTO calendar_events (user_id, client_id, project_id, title, start_time, end_time, meeting_link, audio_record_url, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING ${CALENDAR_EVENT_COLUMNS}
    `;
    const values = [
      data.user_id, data.client_id ?? null, data.project_id ?? null,
      data.title, data.start_time, data.end_time,
      data.meeting_link ?? null, data.audio_record_url ?? null, data.status,
    ];
    try {
      const result = await this.pool.query(query, values);
      return result.rows[0] as CalendarEvent;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async getById(id: string): Promise<CalendarEvent> {
    const query = `SELECT ${CALENDAR_EVENT_COLUMNS} FROM calendar_events WHERE id = $1`;
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rows.length === 0) {
        throw new ErrNotFound('Calendar event not found');
      }
      return result.rows[0] as CalendarEvent;
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async list(limit: number, offset: number): Promise<CalendarEvent[]> {
    const cappedLimit = Math.min(Math.max(limit, 1), 100);
    const query = `
      SELECT ${CALENDAR_EVENT_COLUMNS} FROM calendar_events
      ORDER BY created_at DESC, id DESC
      LIMIT $1 OFFSET $2
    `;
    try {
      const result = await this.pool.query(query, [cappedLimit, offset]);
      return result.rows as CalendarEvent[];
    } catch (err) {
      throw mapPgError(err);
    }
  }

  async delete(id: string): Promise<void> {
    const query = 'DELETE FROM calendar_events WHERE id = $1';
    try {
      const result = await this.pool.query(query, [id]);
      if (result.rowCount === 0) {
        throw new ErrNotFound('Calendar event not found');
      }
    } catch (err) {
      throw mapPgError(err);
    }
  }
}
