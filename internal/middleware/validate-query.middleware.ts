import { Request, Response, NextFunction } from 'express';
import { UUID_RE } from '../validation/rules';
import { HttpValidationError } from './validate-body.middleware';

export type IdKind = 'int' | 'uuid';

/**
 * Идентификаторы в этой схеме — INTEGER (см. db/migrations/001_initial.sql):
 * все таблицы используют serial PK. Валидация :id — положительное целое.
 */
const POSITIVE_INT_RE = /^[1-9][0-9]*$/;

interface FieldIssue {
  field: string;
  issue: string;
}

/**
 * В3: query parameter validation.
 *
 * - `limit`  → integer, 1..100
 * - `offset` → integer, >= 0
 *
 * Invalid values produce 400 VALIDATION_ERROR with `details[]` entries that
 * name the offending parameter.
 */
export function validateQuery(req: Request, _res: Response, next: NextFunction) {
  const errors: FieldIssue[] = [];

  const checkInt = (
    name: string,
    raw: unknown,
    lo: number,
    hi: number | null,
    msg: string,
  ) => {
    if (raw === undefined || raw === null || raw === '') return;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < lo || (hi !== null && n > hi)) {
      errors.push({ field: name, issue: msg });
    }
  };

  checkInt('limit', req.query.limit, 1, 100, 'должно быть целым числом от 1 до 100');
  checkInt('offset', req.query.offset, 0, null, 'должно быть целым числом >= 0');

  if (errors.length > 0) {
    next(new HttpValidationError('VALIDATION_ERROR', 'Ошибка валидации параметров', errors));
  } else {
    next();
  }
}

/**
 * В3: path `:id` format validation.
 *
 * kind='int'  → positive integer (schema: все таблицы — serial PK, см. db/migrations/001_initial.sql)
 * kind='uuid' → UUID (для API, использующих UUID-идентификаторы)
 *
 * Returns 400 VALIDATION_ERROR with `details[]` naming the field.
 */
export function validateIdParam(req: Request, _res: Response, next: NextFunction, kind: IdKind = 'int') {
  const id = req.params.id;
  if (id !== undefined) {
    const ok = kind === 'uuid' ? UUID_RE.test(id) : POSITIVE_INT_RE.test(id);
    if (!ok) {
      const issue = kind === 'uuid' ? 'должен быть корректным UUID' : 'должен быть положительным целым числом';
      next(
        new HttpValidationError('VALIDATION_ERROR', 'Некорректный идентификатор', [
          { field: 'id', issue },
        ]),
      );
      return;
    }
  }
  next();
}

/**
 * В3: path `:id` — UUID (legacy-обёртка, совместима со старой сигнатурой).
 */
export function validateUuidParam(req: Request, res: Response, next: NextFunction) {
  return validateIdParam(req, res, next, 'uuid');
}
