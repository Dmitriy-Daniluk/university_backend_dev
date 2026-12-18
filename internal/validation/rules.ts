// Declarative validation rules for LR#8.
// Each rule is a plain data object: { field, message, check(value, data) }.
// validate(data, rules) returns the list of failed rules (ValidationErrors).
// A rule with check === undefined is a required-field rule: it fails when
// the value is undefined or null or an empty string.

export interface ValidationError {
  field: string;
  message: string;
}

export interface Rule {
  field: string;
  message: string;
  /** If undefined the rule means "required". */
  check?: (value: unknown, data: Record<string, unknown>) => boolean;
}

export function required(field: string, message: string): Rule {
  return { field, message };
}

export function typeIs(
  field: string,
  t: 'string' | 'number' | 'boolean',
  message: string,
): Rule {
  return {
    field,
    message,
    check: (v) =>
      v !== undefined && v !== null && (typeof v === t || (t === 'string' && v === '')),
  };
}

export function maxLength(field: string, n: number, message: string): Rule {
  return {
    field,
    message,
    check: (v) => v === undefined || v === null || (typeof v === 'string' && v.length <= n),
  };
}

export function min(field: string, n: number, message: string): Rule {
  return {
    field,
    message,
    check: (v) => v === undefined || v === null || (typeof v === 'number' && v >= n),
  };
}

export function max(field: string, n: number, message: string): Rule {
  return {
    field,
    message,
    check: (v) => v === undefined || v === null || (typeof v === 'number' && v <= n),
  };
}

export function isNumber(field: string, message: string): Rule {
  return {
    field,
    message,
    check: (v) => v === undefined || v === null || typeof v === 'number',
  };
}

export function isString(field: string, message: string): Rule {
  return {
    field,
    message,
    check: (v) => v === undefined || v === null || typeof v === 'string',
  };
}

export function isBoolean(field: string, message: string): Rule {
  return {
    field,
    message,
    check: (v) =>
      v === undefined || v === null || typeof v === 'boolean',
  };
}

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(field: string, message: string): Rule {
  return {
    field,
    message,
    check: (v) =>
      v === undefined || v === null || (typeof v === 'string' && UUID_RE.test(v)),
  };
}

const POSITIVE_INT_RE = /^[1-9][0-9]*$/;

export function isPositiveInt(field: string, message: string): Rule {
  return {
    field,
    message,
    check: (v) =>
      v === undefined || v === null ||
      (typeof v === 'number' && Number.isInteger(v) && v > 0) ||
      (typeof v === 'string' && POSITIVE_INT_RE.test(v)),
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(field: string, message: string): Rule {
  return {
    field,
    message,
    check: (v) =>
      v === undefined || v === null || (typeof v === 'string' && EMAIL_RE.test(v)),
  };
}

export function minLength(field: string, n: number, message: string): Rule {
  return {
    field,
    message,
    check: (v) =>
      v === undefined || v === null || (typeof v === 'string' && v.length >= n),
  };
}

export function isDate(field: string, message: string): Rule {
  return {
    field,
    message,
    check: (v) =>
      v === undefined || v === null || (typeof v === 'string' && !isNaN(Date.parse(v))),
  };
}

export function oneOf(field: string, values: string[], message: string): Rule {
  return {
    field,
    message,
    check: (v) =>
      v === undefined || v === null || (typeof v === 'string' && values.includes(v)),
  };
}

/** Cross-field: check(value, data) receives the whole payload. */
export function crossField(
  field: string,
  message: string,
  check: (value: unknown, data: Record<string, unknown>) => boolean,
): Rule {
  return { field, message, check };
}

export function validate(
  data: Record<string, unknown>,
  rules: Rule[],
): ValidationError[] {
  const errors: ValidationError[] = [];
  for (const rule of rules) {
    const value = data[rule.field];
    let ok: boolean;
    if (rule.check === undefined) {
      // required
      ok = !(value === undefined || value === null || value === '');
    } else {
      ok = rule.check(value, data);
    }
    if (!ok) {
      errors.push({ field: rule.field, message: rule.message });
    }
  }
  return errors;
}

/**
 * Reject keys that are not in the whitelist. `data` must be a plain object.
 * Returns the offending key names.
 */
export function unknownFields(
  data: Record<string, unknown>,
  allowed: string[],
): string[] {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return [];
  }
  const out: string[] = [];
  for (const key of Object.keys(data)) {
    if (!allowed.includes(key)) out.push(key);
  }
  return out;
}

export const UUID_PATTERN = UUID_RE.source;
