import { Request, Response, NextFunction } from 'express';
import {
  DomainError,
  ErrNotFound,
  ErrInvalidInput,
  ErrConflict,
  ErrAlreadyExists,
  ErrUnauthorized,
  ErrForbidden,
} from '../domain/errors';
import { HttpValidationError } from './validate-body.middleware';
import { logger } from '../utils/logger';

/**
 * В6: central error middleware — the ONLY place that shapes error responses.
 *
 * Response body (Table 2 of Lab #8):
 *   {
 *     "error": {
 *       "code": string,            // VALIDATION_ERROR | MALFORMED_JSON | INVALID_INPUT
 *                                  // | NOT_FOUND | CONFLICT | INTERNAL_ERROR
 *       "message": string,         // human-readable, safe for 4xx; generic for 500
 *       "details": [{ field, issue }],   // present for validation errors
 *       "requestId": string,       // from X-Request-Id / generated
 *       "timestamp": ISO-8601
 *     }
 *   }
 *
 * В7: 500 responses carry a generic message only (no internal message leak);
 * the full error and stack are written to the log with the request id.
 */
export interface ErrorBody {
  code: string;
  message: string;
  details?: { field: string; issue: string }[];
  requestId: string;
  timestamp: string;
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.requestId ?? (res.locals as { requestId?: string })?.requestId ?? 'unknown';
  const timestamp = new Date().toISOString();

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Внутренняя ошибка сервера';
  let details: ErrorBody['details'] | undefined;

  if (err instanceof HttpValidationError) {
    status = 400;
    code = err.code; // VALIDATION_ERROR | MALFORMED_JSON
    message = err.message;
    details = err.details;
  } else if (err instanceof ErrNotFound) {
    status = 404;
    code = 'NOT_FOUND';
    message = err.message;
  } else if (err instanceof ErrInvalidInput) {
    status = 400;
    code = 'INVALID_INPUT';
    message = err.message;
  } else if (err instanceof ErrConflict || err instanceof ErrAlreadyExists) {
    status = 409;
    code = 'CONFLICT';
    message = err.message;
  } else if (err instanceof DomainError) {
    // ЛР 9: map by domain code (ErrUnauthorized→401, ErrForbidden→403, …)
    switch (err.code) {
      case 'UNAUTHORIZED':
        status = 401;
        break;
      case 'FORBIDDEN':
        status = 403;
        break;
      case 'NOT_FOUND':
        status = 404;
        break;
      case 'CONFLICT':
        status = 409;
        break;
      default:
        status = 400;
    }
    code = err.code;
    message = err.message;
  }

  if (status >= 500) {
    // В7: log full error + stack with request id; client only sees generic message.
    logger.error(`${err.name}: ${err.message}`, {
      stack: err.stack,
      requestId,
      path: req.originalUrl,
      method: req.method,
    });
  }

  const body: { error: ErrorBody } = {
    error: { code, message, ...(details && { details }), requestId, timestamp },
  };

  res.status(status).json(body);
}

/** 404 for unknown routes — same body shape as errors. */
export function notFoundHandler(req: Request, res: Response): void {
  const requestId = req.requestId ?? 'unknown';
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Маршрут не найден',
      requestId,
      timestamp: new Date().toISOString(),
    },
  });
}
