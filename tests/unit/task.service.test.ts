/**
 * Unit tests for TaskService (T7).
 * Uses fake repositories (in-memory) and a fixed clock — no database, no web server.
 */
import { TaskService } from '../../internal/services/task.service';
import { ITaskRepository, IProjectRepository } from '../../internal/database/interfaces';
import { IClock } from '../../internal/utils/clock';
import { Task } from '../../internal/models/task.model';
import { Project } from '../../internal/models/project.model';
import { ErrNotFound, ErrInvalidInput, ErrConflict } from '../../internal/domain/errors';
import { CreateTaskRequest } from '../../internal/dto/task.dto';

// ── Fixed clock ────────────────────────────────────────────────────
const FIXED_NOW = new Date('2026-12-10T12:00:00Z');
const fakeClock: IClock = {
  now: () => FIXED_NOW,
};

// ── Fake repositories ─────────────────────────────────────────────
class FakeTaskRepo implements ITaskRepository {
  store: Task[] = [];
  async create(data: Omit<Task, 'id' | 'created_at'>): Promise<Task> {
    const task: Task = { ...data, id: 'task-' + (this.store.length + 1), created_at: new Date() };
    this.store.push(task);
    return task;
  }
  async getById(id: string): Promise<Task> {
    const t = this.store.find((x) => x.id === id);
    if (!t) throw new ErrNotFound('Task not found');
    return t;
  }
  async list(limit: number, offset: number): Promise<Task[]> {
    return this.store.slice(offset, offset + limit);
  }
  async updateStatus(id: string, status: Task['status']): Promise<Task> {
    const t = this.store.find((x) => x.id === id);
    if (!t) throw new ErrNotFound('Task not found');
    t.status = status;
    return t;
  }
  async delete(id: string): Promise<void> {
    const idx = this.store.findIndex((x) => x.id === id);
    if (idx === -1) throw new ErrNotFound('Task not found');
    this.store.splice(idx, 1);
  }
  async hasTasksByProject(projectId: string): Promise<boolean> {
    return this.store.some((t) => t.project_id === projectId);
  }
}

class FakeProjectRepo implements IProjectRepository {
  store: Project[] = [];
  async create(data: Omit<Project, 'id' | 'created_at'>): Promise<Project> {
    const p: Project = { ...data, id: 'proj-' + (this.store.length + 1), created_at: new Date() };
    this.store.push(p);
    return p;
  }
  async getById(id: string): Promise<Project> {
    const p = this.store.find((x) => x.id === id);
    if (!p) throw new ErrNotFound('Project not found');
    return p;
  }
  async list(limit: number, offset: number): Promise<Project[]> {
    return this.store.slice(offset, offset + limit);
  }
  async update(id: string, data: Partial<Omit<Project, 'id' | 'created_at'>>): Promise<Project> {
    const p = this.store.find((x) => x.id === id);
    if (!p) throw new ErrNotFound('Project not found');
    Object.assign(p, data);
    return p;
  }
  async delete(id: string): Promise<void> {
    const idx = this.store.findIndex((x) => x.id === id);
    if (idx === -1) throw new ErrNotFound('Project not found');
    this.store.splice(idx, 1);
  }
}

// ── Tests ─────────────────────────────────────────────────────────
describe('TaskService — business rules (T7: mock repositories, no DB)', () => {
  let taskRepo: FakeTaskRepo;
  let projectRepo: FakeProjectRepo;
  let service: TaskService;

  beforeEach(() => {
    taskRepo = new FakeTaskRepo();
    projectRepo = new FakeProjectRepo();
    service = new TaskService(taskRepo, projectRepo, fakeClock);
    // Seed a project for tests that need it
    projectRepo.store.push({
      id: 'proj-1',
      client_id: 'client-1',
      title: 'Test Project',
      billing_type: 'Hourly',
      status: 'In_Progress',
      created_at: new Date('2026-12-01T00:00:00Z'),
    });
  });

  describe('create()', () => {
    test('success: valid task with future start_time → returns task (П5)', async () => {
      const req: CreateTaskRequest = {
        project_id: 'proj-1',
        title: 'Design mockup',
        start_time: '2026-12-11T10:00:00Z', // after FIXED_NOW
        end_time: '2026-12-11T14:00:00Z',
      };
      const task = await service.create(req);
      expect(task.id).toBeDefined();
      expect(task.project_id).toBe('proj-1');
      expect(task.title).toBe('Design mockup');
      expect(task.status).toBe('Todo');
      expect(task.start_time?.toISOString()).toBe('2026-12-11T10:00:00.000Z');
    });

    test('rule violation: start_time in the past → ErrInvalidInput (П6)', async () => {
      const req: CreateTaskRequest = {
        project_id: 'proj-1',
        title: 'Past task',
        start_time: '2026-12-01T10:00:00Z', // before FIXED_NOW (2026-12-10)
      };
      await expect(service.create(req)).rejects.toThrow(ErrInvalidInput);
      await expect(service.create(req)).rejects.toThrow('start_time cannot be in the past');
    });

    test('rule violation: end_time before start_time → ErrInvalidInput', async () => {
      const req: CreateTaskRequest = {
        project_id: 'proj-1',
        title: 'Bad times',
        start_time: '2026-12-11T14:00:00Z',
        end_time: '2026-12-11T10:00:00Z', // end before start
      };
      await expect(service.create(req)).rejects.toThrow(ErrInvalidInput);
      await expect(service.create(req)).rejects.toThrow('end_time must be after start_time');
    });

    test('rule violation: project does not exist → ErrNotFound (state-dependent)', async () => {
      const req: CreateTaskRequest = {
        project_id: 'proj-nonexistent',
        title: 'Orphan task',
      };
      await expect(service.create(req)).rejects.toThrow(ErrNotFound);
    });

    test('validation: empty title → ErrInvalidInput', async () => {
      const req: CreateTaskRequest = {
        project_id: 'proj-1',
        title: '',
      };
      await expect(service.create(req)).rejects.toThrow(ErrInvalidInput);
    });
  });

  describe('complete() — state-change operation (T2)', () => {
    test('success: complete a Todo task → status becomes Done (П8)', async () => {
      const created = await service.create({
        project_id: 'proj-1',
        title: 'To complete',
      });
      const done = await service.complete(created.id);
      expect(done.status).toBe('Done');
    });

    test('conflict: complete an already-Done task → ErrConflict (П8 repeat)', async () => {
      const created = await service.create({
        project_id: 'proj-1',
        title: 'Double complete',
      });
      await service.complete(created.id); // first: OK
      await expect(service.complete(created.id)).rejects.toThrow(ErrConflict);
      await expect(service.complete(created.id)).rejects.toThrow('already completed');
    });

    test('not found: complete a missing task → ErrNotFound', async () => {
      await expect(service.complete('no-such-id')).rejects.toThrow(ErrNotFound);
    });
  });

  describe('getById()', () => {
    test('success: returns existing task', async () => {
      const created = await service.create({
        project_id: 'proj-1',
        title: 'Find me',
      });
      const found = await service.getById(created.id);
      expect(found.id).toBe(created.id);
      expect(found.title).toBe('Find me');
    });

    test('not found → ErrNotFound (П4)', async () => {
      await expect(service.getById('ghost')).rejects.toThrow(ErrNotFound);
    });
  });
});
