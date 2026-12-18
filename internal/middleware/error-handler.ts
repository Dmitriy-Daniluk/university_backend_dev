import { Request, Response, NextFunction } from 'express';
import {
  DomainError,
  ErrNotFound,
  ErrInvalidInput,
  ErrConflict,
  ErrAlreadyExists,
} from '../domain/errors';

/**
 * Central error middleware — the ONLY place where domain errors
 * are mapped to HTTP status codes (T6).
 *
 *   DomainError          → HTTP code
 *   ErrNotFound          → 404
 *   ErrInvalidInput      → 400
 *   ErrConflict          → 409
 *   ErrAlreadyExists     → 409
 *   any other error      → 500
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  let status = 500;
  let message = 'Internal server error';

  if (err instanceof ErrNotFound) {
    status = 404;
    message = err.message;
  } else if (err instanceof ErrInvalidInput) {
    status = 400;
    message = err.message;
  } else if (err instanceof ErrConflict || err instanceof ErrAlreadyExists) {
    status = 409;
    message = err.message;
  } else if (err instanceof DomainError) {
    status = 400;
    message = err.message;
  }

  res.status(status).json({
    status: 'error',
    error: err.constructor.name,
    message,
  });
}
