import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import { logger } from '../utils/logger';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}
export {};

// В7: every HTTP response carries X-Request-ID (header + error body + logs).
// The id comes from the client's X-Request-Id header when present, otherwise
// it is generated. It is also attached to every log line written afterwards.
export function requestId(req: Request, res: Response, next: NextFunction) {
  const incoming = req.headers['x-request-id'];
  const id =
    typeof incoming === 'string' && incoming.length > 0 && incoming.length <= 128
      ? incoming
      : randomUUID();

  req.requestId = id;
  res.locals.requestId = id;
  res.setHeader('X-Request-ID', id);

  // Enrich the winston logger for this request without breaking JSON logs.
  const child = logger.child({ requestId: id });
  (req as { requestId: string; _log?: typeof logger }).requestId = id;

  res.on('finish', () => {
    child.info('request finished', {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
    });
  });

  next();
}
