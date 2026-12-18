import express, { Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import { config } from '../../internal/config/config';
import { connectDB, getDB } from '../../internal/database/postgres';
import { checkHealth } from '../../internal/controllers/health.controller';
import { UserController } from '../../internal/controllers/user.controller';
import { ClientController } from '../../internal/controllers/client.controller';
import { ProjectController } from '../../internal/controllers/project.controller';
import { TaskController } from '../../internal/controllers/task.controller';
import { CalendarEventController } from '../../internal/controllers/calendar-event.controller';
import { LeadController } from '../../internal/controllers/lead.controller';
import { TransactionController } from '../../internal/controllers/transaction.controller';
import { AuthController } from '../../internal/controllers/auth.controller';
import { UserRepository } from '../../internal/database/user.repository';
import { ClientRepository } from '../../internal/database/client.repository';
import { ProjectRepository } from '../../internal/database/project.repository';
import { TaskRepository } from '../../internal/database/task.repository';
import { CalendarEventRepository } from '../../internal/database/calendar-event.repository';
import { LeadRepository } from '../../internal/database/lead.repository';
import { TransactionRepository } from '../../internal/database/transaction.repository';
import { ProjectService } from '../../internal/services/project.service';
import { TaskService } from '../../internal/services/task.service';
import { AuthService } from '../../internal/services/auth.service';
import { SystemClock } from '../../internal/utils/clock';
import { errorHandler, notFoundHandler } from '../../internal/middleware/error-handler';
import { requestId } from '../../internal/middleware/request-id.middleware';
import { jsonBody } from '../../internal/middleware/json-body.middleware';
import { validateBody } from '../../internal/middleware/validate-body.middleware';
import { validateQuery, validateIdParam } from '../../internal/middleware/validate-query.middleware';
import { requireAuth, requireRole } from '../../internal/middleware/auth.middleware';
import { ErrForbidden } from '../../internal/domain/errors';
import {
  CreateUserDto, UpdateUserDto,
  CreateClientDto,
  CreateProjectDto, UpdateProjectDto,
  CreateTaskDto,
  CreateCalendarEventDto,
  CreateLeadDto,
  CreateTransactionDto,
  RegisterUserDto, LoginUserDto,
} from '../../internal/validation/dtos';
import { logger } from '../../internal/utils/logger';
import path from 'path';

const app = express();

// ── ЛР8 middleware pipeline (order matters) ─────────────────────────
// 1. X-Request-Id for every request (В8)
app.use(requestId);
// 2. JSON body parsing with structured MALFORMED_JSON errors (В4)
app.use(jsonBody());
// 3. Static files + incoming-request log
app.use(express.static(path.resolve(process.cwd(), 'public')));
app.use((req: Request, res: Response, next: NextFunction) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] Incoming Request: ${req.method} ${req.url}`);
  next();
});

// ── Dependency Injection ──────────────────────────────────────────
// Repositories (data access) → Services (business logic) → Controllers (HTTP)
const pool = getDB();
const userRepo = new UserRepository(pool);
const clientRepo = new ClientRepository(pool);
const projectRepo = new ProjectRepository(pool);
const taskRepo = new TaskRepository(pool);
const calendarEventRepo = new CalendarEventRepository(pool);
const leadRepo = new LeadRepository(pool);
const transactionRepo = new TransactionRepository(pool);

// Services receive repositories + clock via constructor (DI, T4)
const clock = new SystemClock();
const projectService = new ProjectService(projectRepo, taskRepo);
const taskService = new TaskService(taskRepo, projectRepo, clock);
const authService = new AuthService(pool);
const authController = new AuthController(authService);

// ЛР 9: А4/А5/А6 — Bearer auth + RBAC middlewares
const auth = requireAuth(authService);
const adminOnly = requireRole(authService, 'admin');

// ЛР 9: А7 — ownership checks (resource.user_id must equal req.userId; admin bypasses)
function assertOwnership(
  req: Request,
  res: Response,
  next: NextFunction,
  load: (id: number, p: Pool) => Promise<{ user_id: number | null } | null>,
  paramName = 'id',
) {
  const id = Number(req.params[paramName]);
  if (!Number.isInteger(id) || id < 1) {
    next(new ErrForbidden('Ресурс не найден'));
    return;
  }
  load(id, pool)
    .then((row) => {
      if (!row) {
        next(new ErrForbidden('Ресурс не найден'));
        return;
      }
      if (req.userId === row.user_id || req.role === 'admin') {
        next();
      } else {
        next(new ErrForbidden('Это чужой ресурс'));
      }
    })
    .catch(next);
}

// ── Public routes (А5: /health + /api/v1/auth/*) ───────────────────
app.get('/api/v1/health', checkHealth);

app.get('/', (req: Request, res: Response) => {
  res.sendFile(path.join(path.resolve(process.cwd(), 'public'), 'index.html'));
});

// А2/А3: register & login (public, no Bearer required)
app.post('/api/v1/auth/register', validateBody(RegisterUserDto), authController.register);
app.post('/api/v1/auth/login', validateBody(LoginUserDto), authController.login);

// ── Protected routes (А5: requireAuth on all other /api/v1) ────────

// Users — self or admin only (А7)
const userController = new UserController(userRepo);
app.get('/api/v1/users', auth, validateQuery, userController.getAllUsers.bind(userController));
app.get('/api/v1/users/:id', auth, validateIdParam, (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id);
  if (id === req.userId || req.role === 'admin') {
    next();
  } else {
    next(new ErrForbidden('Это чужой ресурс'));
  }
}, userController.getUserById.bind(userController));
app.post('/api/v1/users', auth, adminOnly, validateBody(CreateUserDto), userController.createUser.bind(userController));
app.put('/api/v1/users/:id', auth, validateIdParam, (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id);
  if (id === req.userId || req.role === 'admin') next();
  else next(new ErrForbidden('Это чужой ресурс'));
}, validateBody(UpdateUserDto), userController.updateUser.bind(userController));
app.delete('/api/v1/users/:id', auth, validateIdParam, (req: Request, res: Response, next: NextFunction) => {
  const id = Number(req.params.id);
  if (id === req.userId || req.role === 'admin') next();
  else next(new ErrForbidden('Это чужой ресурс'));
}, userController.deleteUser.bind(userController));

// Clients — А6: create is admin-only; А7: get/delete by ownership
const clientController = new ClientController(clientRepo);
app.get('/api/v1/clients', auth, validateQuery, clientController.getAllClients.bind(clientController));
app.get('/api/v1/clients/:id', auth, validateIdParam,
  (req: Request, res: Response, next: NextFunction) =>
    assertOwnership(req, res, next, (id, p) =>
      p.query<{ user_id: number | null }>('SELECT user_id FROM clients WHERE id = $1', [id]).then((r: { rows: { user_id: number | null }[] }) => r.rows[0] ?? null)),
  clientController.getClientById.bind(clientController));
app.post('/api/v1/clients', auth, adminOnly, validateBody(CreateClientDto), clientController.createClient.bind(clientController));
app.delete('/api/v1/clients/:id', auth, validateIdParam,
  (req: Request, res: Response, next: NextFunction) =>
    assertOwnership(req, res, next, (id, p) =>
      p.query<{ user_id: number | null }>('SELECT user_id FROM clients WHERE id = $1', [id]).then((r: { rows: { user_id: number | null }[] }) => r.rows[0] ?? null)),
  clientController.deleteClient.bind(clientController));

// Project — full CRUD via service layer (T1)
const projectController = new ProjectController(projectService);
app.get('/api/v1/projects', auth, validateQuery, projectController.getAllProjects.bind(projectController));
app.get('/api/v1/projects/:id', auth, validateIdParam, projectController.getProjectById.bind(projectController));
app.post('/api/v1/projects', auth, validateBody(CreateProjectDto), projectController.createProject.bind(projectController));
app.put('/api/v1/projects/:id', auth, validateIdParam, validateBody(UpdateProjectDto), projectController.updateProject.bind(projectController));
app.delete('/api/v1/projects/:id', auth, validateIdParam, projectController.deleteProject.bind(projectController));

// Task — create, get, list, complete (state change), delete (T2, T3)
const taskController = new TaskController(taskService);
app.get('/api/v1/tasks', auth, validateQuery, taskController.getAllTasks.bind(taskController));
app.get('/api/v1/tasks/:id', auth, validateIdParam, taskController.getTaskById.bind(taskController));
app.post('/api/v1/tasks', auth, validateBody(CreateTaskDto), taskController.createTask.bind(taskController));
app.post('/api/v1/tasks/:id/complete', auth, validateIdParam, taskController.completeTask.bind(taskController));
app.delete('/api/v1/tasks/:id', auth, validateIdParam, taskController.deleteTask.bind(taskController));

// Calendar events — А7: get/delete by ownership
const calendarEventController = new CalendarEventController(calendarEventRepo);
app.get('/api/v1/calendar-events', auth, validateQuery, calendarEventController.getAllCalendarEvents.bind(calendarEventController));
app.get('/api/v1/calendar-events/:id', auth, validateIdParam,
  (req: Request, res: Response, next: NextFunction) =>
    assertOwnership(req, res, next, (id, p) =>
      p.query<{ user_id: number | null }>('SELECT user_id FROM calendar_events WHERE id = $1', [id]).then((r: { rows: { user_id: number | null }[] }) => r.rows[0] ?? null)),
  calendarEventController.getCalendarEventById.bind(calendarEventController));
app.post('/api/v1/calendar-events', auth, validateBody(CreateCalendarEventDto), calendarEventController.createCalendarEvent.bind(calendarEventController));
app.delete('/api/v1/calendar-events/:id', auth, validateIdParam,
  (req: Request, res: Response, next: NextFunction) =>
    assertOwnership(req, res, next, (id, p) =>
      p.query<{ user_id: number | null }>('SELECT user_id FROM calendar_events WHERE id = $1', [id]).then((r: { rows: { user_id: number | null }[] }) => r.rows[0] ?? null)),
  calendarEventController.deleteCalendarEvent.bind(calendarEventController));

// Leads — А7: get/delete by ownership
const leadController = new LeadController(leadRepo);
app.get('/api/v1/leads', auth, validateQuery, leadController.getAllLeads.bind(leadController));
app.get('/api/v1/leads/:id', auth, validateIdParam,
  (req: Request, res: Response, next: NextFunction) =>
    assertOwnership(req, res, next, (id, p) =>
      p.query<{ user_id: number | null }>('SELECT user_id FROM leads WHERE id = $1', [id]).then((r: { rows: { user_id: number | null }[] }) => r.rows[0] ?? null)),
  leadController.getLeadById.bind(leadController));
app.post('/api/v1/leads', auth, validateBody(CreateLeadDto), leadController.createLead.bind(leadController));
app.delete('/api/v1/leads/:id', auth, validateIdParam,
  (req: Request, res: Response, next: NextFunction) =>
    assertOwnership(req, res, next, (id, p) =>
      p.query<{ user_id: number | null }>('SELECT user_id FROM leads WHERE id = $1', [id]).then((r: { rows: { user_id: number | null }[] }) => r.rows[0] ?? null)),
  leadController.deleteLead.bind(leadController));

// Transactions
const transactionController = new TransactionController(transactionRepo);
app.get('/api/v1/transactions', auth, validateQuery, transactionController.getAllTransactions.bind(transactionController));
app.get('/api/v1/transactions/:id', auth, validateIdParam, transactionController.getTransactionById.bind(transactionController));
app.post('/api/v1/transactions', auth, validateBody(CreateTransactionDto), transactionController.createTransaction.bind(transactionController));
app.delete('/api/v1/transactions/:id', auth, validateIdParam, transactionController.deleteTransaction.bind(transactionController));

// ── Central error handling (ЛР8 В5, В6, В7) ────────────────────────
// 404 for unknown routes, then the ONLY place errors → HTTP.
app.use(notFoundHandler);
app.use(errorHandler);

// Запуск сервера только при прямом запуске (ts-node cmd/app/main.ts),
// а не при импорте в тестах (supertest импортирует { app } без listen)
if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(config.port, () => {
        logger.info(`[Server] Запущен на порту ${config.port} в режиме [${config.appEnv}]`);
        logger.info(`[Info] Эндпоинт проверки: http://localhost:${config.port}/api/v1/health`);
      });
    })
    .catch((error) => {
      logger.error('Failed to start server:', error);
      process.exit(1);
    });
}

export { app };
