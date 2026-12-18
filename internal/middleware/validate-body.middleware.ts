import { Request, Response, NextFunction } from 'express';
import {
  validate,
  unknownFields,
} from '../validation/rules';
import { DtoValidation } from '../validation/dtos';

/**
 * В1 + В4: declarative body validation.
 *
 * - Rejects unknown (non-whitelisted) JSON fields → 400 MALFORMED_JSON
 *   (forbidNonWhitelisted semantics).
 * - Runs all declarative rules of the DTO and reports every failed field in
 *   `details` → 400 VALIDATION_ERROR.
 *
 * The DTO is attached to `req` by the caller (see routes.ts) so that the
 * middleware can both whitelist fields and run rules from one place.
 */
export interface ValidatedRequest extends Request {
  dto?: DtoValidation;
}

export interface FieldIssue {
  field: string;
  issue: string;
}

export class HttpValidationError extends Error {
  readonly status = 400;
  readonly code: string;
  readonly details: FieldIssue[];

  constructor(code: string, message: string, details: FieldIssue[] = []) {
    super(message);
    this.name = 'HttpValidationError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Build a body-validation middleware bound to a single DTO.
 * Used on POST/PUT routes that carry a JSON body.
 */
export function validateBody(dto: DtoValidation) {
  return (req: ValidatedRequest, _res: Response, next: NextFunction) => {
    const body: Record<string, unknown> =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? req.body
        : {};

    // В4: forbid unknown fields.
    const extra = unknownFields(body, dto.allowed);
    if (extra.length > 0) {
      const details: FieldIssue[] = extra.map((f) => ({
        field: f,
        issue: 'неожиданное поле',
      }));
      return next(
        new HttpValidationError(
          'MALFORMED_JSON',
          'Запрос содержит неизвестные поля: ' + extra.join(', '),
          details,
        ),
      );
    }

    // В1: declarative rules.
    const errors = validate(body, dto.rules);
    if (errors.length > 0) {
      const details: FieldIssue[] = errors.map((e) => ({
        field: e.field,
        issue: e.message,
      }));
      return next(
        new HttpValidationError('VALIDATION_ERROR', 'Ошибка валидации данных', details),
      );
    }

    next();
  };
}
