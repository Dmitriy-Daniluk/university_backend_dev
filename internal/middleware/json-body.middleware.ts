import { Request, Response, NextFunction } from 'express';
import express from 'express';
import { HttpValidationError } from './validate-body.middleware';

// В4: a malformed JSON body must produce 400 MALFORMED_JSON (not a bare 400
// from body-parser's default error or a 500).
//
// We wrap express.json() so that:
//   - valid JSON bodies pass through with the parsed object on req.body
//   - SyntaxError (malformed JSON) → 400 MALFORMED_JSON via next(err)
//
// Unknown-field rejection is handled separately by validateBody() so that the
// whitelist can be chosen per route (different DTOs).
export function jsonBody() {
  const parser = express.json({ limit: '1mb' });
  return (req: Request, res: Response, next: NextFunction) => {
    parser(req, res, (err?: Error) => {
      if (err) {
        const isJson = (err as { type?: string }).type === 'entity.parse.failed' ||
          err instanceof SyntaxError;
        if (isJson) {
          return next(
            new HttpValidationError(
              'MALFORMED_JSON',
              'Некорректный JSON в теле запроса',
              [{ field: 'body', issue: 'тело запроса не является валидным JSON' } as {
                field: string;
                issue: string;
              }] as never,
            ),
          );
        }
        return next(err);
      }
      next();
    });
  };
}
