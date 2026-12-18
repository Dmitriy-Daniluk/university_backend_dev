import { Request, Response, NextFunction } from 'express';
import { ICalendarEventRepository } from '../database/interfaces';

export class CalendarEventController {
  private repo: ICalendarEventRepository;

  constructor(repo: ICalendarEventRepository) {
    this.repo = repo;
  }

  async getAllCalendarEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    try {
      const events = await this.repo.list(limit, offset);
      res.status(200).json({ status: 'success', data: events, count: events.length });
    } catch (err) {
      next(err);
    }
  }

  async getCalendarEventById(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      const event = await this.repo.getById(id);
      res.status(200).json({ status: 'success', data: event });
    } catch (err) {
      next(err);
    }
  }

  async createCalendarEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { user_id, client_id, project_id, title, start_time, end_time, meeting_link, audio_record_url, status } = req.body;
    try {
      const event = await this.repo.create({ user_id, client_id, project_id, title, start_time, end_time, meeting_link, audio_record_url, status });
      res.status(201).json({ status: 'created', data: event });
    } catch (err) {
      next(err);
    }
  }

  async deleteCalendarEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { id } = req.params;
    try {
      await this.repo.delete(id);
      res.status(200).json({ status: 'deleted' });
    } catch (err) {
      next(err);
    }
  }
}
