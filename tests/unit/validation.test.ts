/**
 * ЛР10 F5: Unit test — валидация DTO (без БД, без HTTP).
 * Покрытие: валидные/невалидные тела, unknown fields, crossField.
 */
import { validate, unknownFields } from '../../internal/validation/rules';
import {
  RegisterUserDto,
  CreateTaskDto,
  CreateProjectDto,
} from '../../internal/validation/dtos';

describe('ЛР10 F5: валидация DTO (unit)', () => {
  test('RegisterUserDto: валидное тело → 0 ошибок', () => {
    const body = {
      email: 'test@example.com',
      password: 'password123',
      full_name: 'Test User',
    };
    const errors = validate(body, RegisterUserDto.rules);
    expect(errors).toHaveLength(0);
    expect(unknownFields(body, RegisterUserDto.allowed)).toHaveLength(0);
  });

  test('RegisterUserDto: короткий пароль → ошибка minLength', () => {
    const body = { email: 'a@b.ru', password: 'short', full_name: 'X' };
    const errors = validate(body, RegisterUserDto.rules);
    expect(errors.some((e) => e.field === 'password')).toBe(true);
  });

  test('RegisterUserDto: неизвестное поле → unknownFields', () => {
    const body = {
      email: 'a@b.ru',
      password: 'password123',
      full_name: 'X',
      extra_field: 'oops',
    };
    const unknown = unknownFields(body, RegisterUserDto.allowed);
    expect(unknown).toContain('extra_field');
  });

  test('CreateTaskDto: валидное тело → 0 ошибок', () => {
    const body = {
      project_id: 1,
      title: 'Task',
      start_time: '2026-12-25T10:00:00.000Z',
      end_time: '2026-12-25T18:00:00.000Z',
      status: 'Todo',
    };
    const errors = validate(body, CreateTaskDto.rules);
    expect(errors).toHaveLength(0);
  });

  test('CreateTaskDto: end_time до start_time → crossField ошибка', () => {
    const body = {
      project_id: 1,
      title: 'Task',
      start_time: '2026-12-25T18:00:00.000Z',
      end_time: '2026-12-25T10:00:00.000Z',
    };
    const errors = validate(body, CreateTaskDto.rules);
    expect(errors.some((e) => e.field === 'end_time')).toBe(true);
  });

  test('CreateTaskDto: отрицательный project_id → ошибка', () => {
    const body = { project_id: -1, title: 'T' };
    const errors = validate(body, CreateTaskDto.rules);
    expect(errors.some((e) => e.field === 'project_id')).toBe(true);
  });

  test('CreateProjectDto: валидное тело → 0 ошибок', () => {
    const body = {
      client_id: 1,
      title: 'Project',
      billing_type: 'Hourly',
      total_budget: 100,
    };
    const errors = validate(body, CreateProjectDto.rules);
    expect(errors).toHaveLength(0);
  });

  test('CreateProjectDto: неверный billing_type → oneOf ошибка', () => {
    const body = { client_id: 1, title: 'P', billing_type: 'Invalid' };
    const errors = validate(body, CreateProjectDto.rules);
    expect(errors.some((e) => e.field === 'billing_type')).toBe(true);
  });

  test('CreateProjectDto: отрицательный total_budget → min ошибка', () => {
    const body = { client_id: 1, title: 'P', total_budget: -10 };
    const errors = validate(body, CreateProjectDto.rules);
    expect(errors.some((e) => e.field === 'total_budget')).toBe(true);
  });
});
