/**
 * Domain errors for the data access layer.
 * These are returned by repositories and mapped to HTTP status codes by controllers.
 */

export class DomainError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ErrNotFound extends DomainError {
  constructor(message = 'Entity not found') {
    super('NOT_FOUND', message);
    this.name = 'ErrNotFound';
  }
}

export class ErrAlreadyExists extends DomainError {
  constructor(message = 'Entity already exists') {
    super('ALREADY_EXISTS', message);
    this.name = 'ErrAlreadyExists';
  }
}

export class ErrConflict extends DomainError {
  constructor(message = 'Conflict with database state') {
    super('CONFLICT', message);
    this.name = 'ErrConflict';
  }
}

export class ErrInvalidInput extends DomainError {
  constructor(message = 'Invalid input') {
    super('INVALID_INPUT', message);
    this.name = 'ErrInvalidInput';
  }
}

/**
 * ЛР 9: Authentication / Authorization errors.
 * 401 — кто вы? (нет/битый token, неверный пароль)
 * 403 — кто вы, мы знаем, но не хватает прав
 */
export class ErrUnauthorized extends DomainError {
  constructor(message = 'Не авторизован') {
    super('UNAUTHORIZED', message);
    this.name = 'ErrUnauthorized';
  }
}

export class ErrForbidden extends DomainError {
  constructor(message = 'Недостаточно прав') {
    super('FORBIDDEN', message);
    this.name = 'ErrForbidden';
  }
}

/**
 * Map a PostgreSQL error to a domain error.
 * Returns the original error if it is not a mappable pg error.
 */
export function mapPgError(err: any): Error {
  if (err instanceof DomainError) {
    return err;
  }

  const code: string = err?.code ?? '';

  switch (code) {
    case '23505': // unique_violation
      return new ErrAlreadyExists(err.message);
    case '23503': // foreign_key_violation
      return new ErrConflict(err.message);
    case '23514': // check_violation
      return new ErrInvalidInput(err.message);
    case '22P02': // invalid_text_representation
      return new ErrInvalidInput(err.message);
    default:
      return err;
  }
}
