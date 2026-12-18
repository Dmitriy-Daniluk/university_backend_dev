// LR#8: declarative validation rules for every POST / PUT DTO.
// Rules are not weaker than the DB constraints in
// migrations/000001_init_schema.up.sql (lengths, enums, types).

import {
  Rule,
  required,
  isString,
  isNumber,
  isBoolean,
  isPositiveInt,
  isEmail,
  minLength,
  isDate,
  oneOf,
  maxLength,
  min,
  max,
  crossField,
  unknownFields,
  ValidationError,
} from './rules';

export interface DtoValidation {
  rules: Rule[];
  allowed: string[];
}

const ID_MSG = 'должен быть положительным целым числом';
const DATE_MSG = 'должен быть корректной датой';

// ───────────────────────────── auth ──────────────────────────────
// ЛР 9: А2/А3 — register & login (password >= 8 chars, email required)
export const RegisterUserDto: DtoValidation = {
  allowed: ['email', 'password', 'full_name'],
  rules: [
    required('email', 'обязательное поле'),
    isString('email', 'должен быть строкой'),
    isEmail('email', 'должен быть корректным email'),
    maxLength('email', 255, 'не длиннее 255 символов'),
    required('password', 'обязательное поле'),
    isString('password', 'должен быть строкой'),
    minLength('password', 8, 'не короче 8 символов'),
    required('full_name', 'обязательное поле'),
    isString('full_name', 'должен быть строкой'),
    maxLength('full_name', 255, 'не длиннее 255 символов'),
  ],
};

export const LoginUserDto: DtoValidation = {
  allowed: ['email', 'password'],
  rules: [
    required('email', 'обязательное поле'),
    isString('email', 'должен быть строкой'),
    isEmail('email', 'должен быть корректным email'),
    required('password', 'обязательное поле'),
    isString('password', 'должен быть строкой'),
  ],
};

// ───────────────────────────── users ─────────────────────────────
export const CreateUserDto: DtoValidation = {
  allowed: [
    'email',
    'password_hash',
    'full_name',
    'hourly_rate',
    'monthly_expenses',
    'max_daily_hours',
  ],
  rules: [
    required('email', 'обязательное поле'),
    isString('email', 'должен быть строкой'),
    maxLength('email', 255, 'не длиннее 255 символов'),
    required('password_hash', 'обязательное поле'),
    isString('password_hash', 'должен быть строкой'),
    maxLength('password_hash', 255, 'не длиннее 255 символов'),
    required('full_name', 'обязательное поле'),
    isString('full_name', 'должен быть строкой'),
    maxLength('full_name', 255, 'не длиннее 255 символов'),
    isNumber('hourly_rate', 'должен быть числом'),
    min('hourly_rate', 0, 'не меньше 0'),
    isNumber('monthly_expenses', 'должен быть числом'),
    min('monthly_expenses', 0, 'не меньше 0'),
    isNumber('max_daily_hours', 'должен быть числом'),
    min('max_daily_hours', 0, 'не меньше 0'),
    max('max_daily_hours', 24, 'не больше 24'),
  ],
};

export const UpdateUserDto: DtoValidation = {
  allowed: [
    'email',
    'password_hash',
    'full_name',
    'hourly_rate',
    'monthly_expenses',
    'max_daily_hours',
  ],
  rules: [
    isString('email', 'должен быть строкой'),
    maxLength('email', 255, 'не длиннее 255 символов'),
    isString('password_hash', 'должен быть строкой'),
    maxLength('password_hash', 255, 'не длиннее 255 символов'),
    isString('full_name', 'должен быть строкой'),
    maxLength('full_name', 255, 'не длиннее 255 символов'),
    isNumber('hourly_rate', 'должен быть числом'),
    min('hourly_rate', 0, 'не меньше 0'),
    isNumber('monthly_expenses', 'должен быть числом'),
    min('monthly_expenses', 0, 'не меньше 0'),
    isNumber('max_daily_hours', 'должен быть числом'),
    min('max_daily_hours', 0, 'не меньше 0'),
    max('max_daily_hours', 24, 'не больше 24'),
  ],
};

// ─────────────────────────── clients ───────────────────────────
export const CreateClientDto: DtoValidation = {
  allowed: [
    'user_id',
    'name',
    'contact_info',
    'source_channel',
    'trust_rating',
  ],
  rules: [
    // ЛР9 (А7): user_id задаётся из JWT (владелец = аутентифицированный
    // пользователь), поэтому в теле не обязателен.
    isPositiveInt('user_id', ID_MSG),
    required('name', 'обязательное поле'),
    isString('name', 'должен быть строкой'),
    maxLength('name', 255, 'не длиннее 255 символов'),
    isString('source_channel', 'должен быть строкой'),
    maxLength('source_channel', 100, 'не длиннее 100 символов'),
    isNumber('trust_rating', 'должен быть числом'),
  ],
};

export const UpdateClientDto: DtoValidation = {
  allowed: [
    'user_id',
    'name',
    'contact_info',
    'source_channel',
    'trust_rating',
  ],
  rules: [
    isPositiveInt('user_id', ID_MSG),
    isString('name', 'должен быть строкой'),
    maxLength('name', 255, 'не длиннее 255 символов'),
    isString('source_channel', 'должен быть строкой'),
    maxLength('source_channel', 100, 'не длиннее 100 символов'),
    isNumber('trust_rating', 'должен быть числом'),
  ],
};

// ─────────────────────────── projects ───────────────────────────
export const CreateProjectDto: DtoValidation = {
  allowed: [
    'client_id',
    'title',
    'description',
    'billing_type',
    'total_budget',
    'status',
    'deadline',
  ],
  rules: [
    required('client_id', 'обязательное поле'),
    isPositiveInt('client_id', ID_MSG),
    required('title', 'обязательное поле'),
    isString('title', 'должен быть строкой'),
    maxLength('title', 255, 'не длиннее 255 символов'),
    isString('description', 'должен быть строкой'),
    oneOf(
      'billing_type',
      ['Hourly', 'Fixed'],
      'должен быть одним из: Hourly, Fixed',
    ),
    isNumber('total_budget', 'должен быть числом'),
    min('total_budget', 0, 'не меньше 0'),
    oneOf(
      'status',
      ['Lead', 'In_Progress', 'Review', 'Completed', 'Cancelled'],
      'должен быть одним из: Lead, In_Progress, Review, Completed, Cancelled',
    ),
    isDate('deadline', DATE_MSG),
  ],
};

export const UpdateProjectDto: DtoValidation = {
  allowed: [
    'client_id',
    'title',
    'description',
    'billing_type',
    'total_budget',
    'status',
    'deadline',
  ],
  rules: [
    isPositiveInt('client_id', ID_MSG),
    isString('title', 'должен быть строкой'),
    maxLength('title', 255, 'не длиннее 255 символов'),
    isString('description', 'должен быть строкой'),
    oneOf(
      'billing_type',
      ['Hourly', 'Fixed'],
      'должен быть одним из: Hourly, Fixed',
    ),
    isNumber('total_budget', 'должен быть числом'),
    min('total_budget', 0, 'не меньше 0'),
    oneOf(
      'status',
      ['Lead', 'In_Progress', 'Review', 'Completed', 'Cancelled'],
      'должен быть одним из: Lead, In_Progress, Review, Completed, Cancelled',
    ),
    isDate('deadline', DATE_MSG),
  ],
};

// ─────────────────────────── tasks ───────────────────────────
export const CreateTaskDto: DtoValidation = {
  allowed: [
    'project_id',
    'title',
    'description',
    'status',
    'start_time',
    'end_time',
    'is_all_day',
    'is_recurring',
    'recurrence_rule',
    'estimated_hours',
    'spent_hours',
    'cost',
    'git_commit_sha',
  ],
  rules: [
    required('project_id', 'обязательное поле'),
    isPositiveInt('project_id', ID_MSG),
    required('title', 'обязательное поле'),
    isString('title', 'должен быть строкой'),
    maxLength('title', 255, 'не длиннее 255 символов'),
    isString('description', 'должен быть строкой'),
    oneOf(
      'status',
      ['Backlog', 'Todo', 'In_Progress', 'Review', 'Done'],
      'должен быть одним из: Backlog, Todo, In_Progress, Review, Done',
    ),
    isDate('start_time', DATE_MSG),
    isDate('end_time', DATE_MSG),
    isBoolean('is_all_day', 'должен быть boolean'),
    isBoolean('is_recurring', 'должен быть boolean'),
    isString('recurrence_rule', 'должен быть строкой'),
    maxLength('recurrence_rule', 255, 'не длиннее 255 символов'),
    isString('git_commit_sha', 'должен быть строкой'),
    maxLength('git_commit_sha', 40, 'не длиннее 40 символов'),
    isNumber('estimated_hours', 'должен быть числом'),
    min('estimated_hours', 0, 'не меньше 0'),
    isNumber('spent_hours', 'должен быть числом'),
    min('spent_hours', 0, 'не меньше 0'),
    isNumber('cost', 'должен быть числом'),
    min('cost', 0, 'не меньше 0'),
    // В2: cross-field — end_time must be later than start_time
    crossField(
      'end_time',
      'должен быть позже start_time',
      (v, data) => {
        if (v === undefined || v === null) return true;
        const s = data['start_time'];
        if (s === undefined || s === null) return true;
        return new Date(v as string).getTime() > new Date(s as string).getTime();
      },
    ),
  ],
};

export const UpdateTaskDto: DtoValidation = {
  allowed: [
    'project_id',
    'title',
    'description',
    'status',
    'start_time',
    'end_time',
    'is_all_day',
    'is_recurring',
    'recurrence_rule',
    'estimated_hours',
    'spent_hours',
    'cost',
    'git_commit_sha',
  ],
  rules: [
    isPositiveInt('project_id', ID_MSG),
    isString('title', 'должен быть строкой'),
    maxLength('title', 255, 'не длиннее 255 символов'),
    isString('description', 'должен быть строкой'),
    oneOf(
      'status',
      ['Backlog', 'Todo', 'In_Progress', 'Review', 'Done'],
      'должен быть одним из: Backlog, Todo, In_Progress, Review, Done',
    ),
    isDate('start_time', DATE_MSG),
    isDate('end_time', DATE_MSG),
    isBoolean('is_all_day', 'должен быть boolean'),
    isBoolean('is_recurring', 'должен быть boolean'),
    isString('recurrence_rule', 'должен быть строкой'),
    maxLength('recurrence_rule', 255, 'не длиннее 255 символов'),
    isString('git_commit_sha', 'должен быть строкой'),
    maxLength('git_commit_sha', 40, 'не длиннее 40 символов'),
    isNumber('estimated_hours', 'должен быть числом'),
    min('estimated_hours', 0, 'не меньше 0'),
    isNumber('spent_hours', 'должен быть числом'),
    min('spent_hours', 0, 'не меньше 0'),
    isNumber('cost', 'должен быть числом'),
    min('cost', 0, 'не меньше 0'),
  ],
};

// ─────────────────────── calendar events ───────────────────────
export const CreateCalendarEventDto: DtoValidation = {
  allowed: [
    'user_id',
    'client_id',
    'project_id',
    'title',
    'start_time',
    'end_time',
    'meeting_link',
    'audio_record_url',
    'status',
  ],
  rules: [
    required('user_id', 'обязательное поле'),
    isPositiveInt('user_id', ID_MSG),
    isPositiveInt('client_id', ID_MSG),
    isPositiveInt('project_id', ID_MSG),
    required('title', 'обязательное поле'),
    isString('title', 'должен быть строкой'),
    maxLength('title', 255, 'не длиннее 255 символов'),
    required('start_time', 'обязательное поле'),
    isDate('start_time', DATE_MSG),
    required('end_time', 'обязательное поле'),
    isDate('end_time', DATE_MSG),
    isString('meeting_link', 'должен быть строкой'),
    maxLength('meeting_link', 500, 'не длиннее 500 символов'),
    isString('audio_record_url', 'должен быть строкой'),
    maxLength('audio_record_url', 500, 'не длиннее 500 символов'),
    oneOf(
      'status',
      ['Scheduled', 'Completed', 'Cancelled'],
      'должен быть одним из: Scheduled, Completed, Cancelled',
    ),
    // В2: cross-field — end_time must be later than start_time
    crossField(
      'end_time',
      'должен быть позже start_time',
      (v, data) => {
        if (v === undefined || v === null) return true;
        const s = data['start_time'];
        if (s === undefined || s === null) return true;
        return new Date(v as string).getTime() > new Date(s as string).getTime();
      },
    ),
  ],
};

export const UpdateCalendarEventDto: DtoValidation = {
  allowed: [
    'user_id',
    'client_id',
    'project_id',
    'title',
    'start_time',
    'end_time',
    'meeting_link',
    'audio_record_url',
    'status',
  ],
  rules: [
    isPositiveInt('user_id', ID_MSG),
    isPositiveInt('client_id', ID_MSG),
    isPositiveInt('project_id', ID_MSG),
    isString('title', 'должен быть строкой'),
    maxLength('title', 255, 'не длиннее 255 символов'),
    isDate('start_time', DATE_MSG),
    isDate('end_time', DATE_MSG),
    isString('meeting_link', 'должен быть строкой'),
    maxLength('meeting_link', 500, 'не длиннее 500 символов'),
    isString('audio_record_url', 'должен быть строкой'),
    maxLength('audio_record_url', 500, 'не длиннее 500 символов'),
    oneOf(
      'status',
      ['Scheduled', 'Completed', 'Cancelled'],
      'должен быть одним из: Scheduled, Completed, Cancelled',
    ),
  ],
};

// ─────────────────────────── leads ───────────────────────────
export const CreateLeadDto: DtoValidation = {
  allowed: [
    'user_id',
    'source',
    'raw_text',
    'ai_category',
    'priority_score',
    'status',
  ],
  rules: [
    required('user_id', 'обязательное поле'),
    isPositiveInt('user_id', ID_MSG),
    required('source', 'обязательное поле'),
    isString('source', 'должен быть строкой'),
    maxLength('source', 100, 'не длиннее 100 символов'),
    required('raw_text', 'обязательное поле'),
    isString('raw_text', 'должен быть строкой'),
    isString('ai_category', 'должен быть строкой'),
    maxLength('ai_category', 50, 'не длиннее 50 символов'),
    isNumber('priority_score', 'должен быть числом'),
    oneOf(
      'status',
      ['New', 'Qualified', 'Converted', 'Rejected'],
      'должен быть одним из: New, Qualified, Converted, Rejected',
    ),
  ],
};

export const UpdateLeadDto: DtoValidation = {
  allowed: [
    'user_id',
    'source',
    'raw_text',
    'ai_category',
    'priority_score',
    'status',
  ],
  rules: [
    isPositiveInt('user_id', ID_MSG),
    isString('source', 'должен быть строкой'),
    maxLength('source', 100, 'не длиннее 100 символов'),
    isString('raw_text', 'должен быть строкой'),
    isString('ai_category', 'должен быть строкой'),
    maxLength('ai_category', 50, 'не длиннее 50 символов'),
    isNumber('priority_score', 'должен быть числом'),
    oneOf(
      'status',
      ['New', 'Qualified', 'Converted', 'Rejected'],
      'должен быть одним из: New, Qualified, Converted, Rejected',
    ),
  ],
};

// ─────────────────────── transactions ───────────────────────
export const CreateTransactionDto: DtoValidation = {
  allowed: [
    'project_id',
    'amount',
    'type',
    'status',
    'payment_date',
    'fiscal_receipt_id',
  ],
  rules: [
    isPositiveInt('project_id', ID_MSG),
    required('amount', 'обязательное поле'),
    isNumber('amount', 'должен быть числом'),
    oneOf('type', ['Income', 'Expense'], 'должен быть одним из: Income, Expense'),
    oneOf(
      'status',
      ['Pending', 'Paid', 'Overdue'],
      'должен быть одним из: Pending, Paid, Overdue',
    ),
    isDate('payment_date', DATE_MSG),
    isString('fiscal_receipt_id', 'должен быть строкой'),
    maxLength('fiscal_receipt_id', 255, 'не длиннее 255 символов'),
  ],
};

export const UpdateTransactionDto: DtoValidation = {
  allowed: [
    'project_id',
    'amount',
    'type',
    'status',
    'payment_date',
    'fiscal_receipt_id',
  ],
  rules: [
    isPositiveInt('project_id', ID_MSG),
    isNumber('amount', 'должен быть числом'),
    oneOf('type', ['Income', 'Expense'], 'должен быть одним из: Income, Expense'),
    oneOf(
      'status',
      ['Pending', 'Paid', 'Overdue'],
      'должен быть одним из: Pending, Paid, Overdue',
    ),
    isDate('payment_date', DATE_MSG),
    isString('fiscal_receipt_id', 'должен быть строкой'),
    maxLength('fiscal_receipt_id', 255, 'не длиннее 255 символов'),
  ],
};
