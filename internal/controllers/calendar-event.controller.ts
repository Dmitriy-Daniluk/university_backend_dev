import { Request, Response } from 'express';
import { ICalendarEventRepository } from '../database/interfaces';
import { ErrNotFound, ErrInvalidInput, DomainError } from '../domain/errors';

export class CalendarEventController {
  private repo: ICalendarEventRepository;

  constructor(repo: ICalendarEventRepository) {
    this.repo = repo;
  }

  async getAllCalendarEvents(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const events = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: events, count: events.length });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async getCalendarEventById(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      const event = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: event });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async createCalendarEvent(req: Request, res: Response): Promise<void> {
    const { user_id, client_id, project_id, title, start_time, end_time, meeting_link, audio_record_url, status } = req.body;
    if (!user_id || !title || !start_time || !end_time) {
      res.status(422).json({ status: 'error', message: 'user_id, title, start_time, and end_time are required' });
      return;
    }
    try {
      const event = await this.repo.create({ user_id, client_id, project_id, title, start_time, end_time, meeting_link, audio_record_url, status });
      res.status(201).json({ status: 'created', data: event });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  async deleteCalendarEvent(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    try {
      await this.repo.delete(id);
      res.status(200).json({ status: 'deleted' });
    } catch (err) {
      this.handleError(res, err);
    }
  }

  private handleError(res: Response, err: unknown): void {
    if (err instanceof ErrNotFound) {
      res.status(404).json({ status: 'error', message: 'Resource not found' });
    } else if (err instanceof ErrInvalidInput) {
      res.status(422).json({ status: 'error', message: 'Invalid input' });
    } else if (err instanceof DomainError) {
      res.status(409).json({ status: 'error', message: err.message });
    } else {
      res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
  }
}
