import { Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import { AuthService, TokenPayload } from '../services/auth.service';
import { ErrUnauthorized, ErrForbidden } from '../domain/errors';

/**
 * ЛР 9: А4 — Bearer authentication middleware.
 *
 * Header: `Authorization: Bearer <jwt>`
 * - absent / wrong scheme      → 401 UNAUTHORIZED «Требуется авторизация»
 * - bad signature / malformed  → 401 UNAUTHORIZED «Некорректный токен»
 * - expired                    → 401 UNAUTHORIZED «Токен истёк»
 *
 * On success the request is enriched (express-serve-static-core has no index
 * signature, so use `any` here and narrow in controllers):
 *   req.userId: number
 *   req.role:   string   ('admin' | 'user')
 *
 * А5: public routes (/health, /api/v1/auth/*) are NOT wrapped with this
 * middleware — everything else returns 401 without a valid token.
 *
 * А6: role check is a separate `requireRole('admin')` middleware (403 FORBIDDEN).
 * А7: ownership checks live in controllers/services (resource.user_id === userId).
 */
declare global {
  namespace Express {
    interface Request {
      userId?: number;
      role?: string;
    }
  }
}

export function requireAuth(authService: AuthService) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new ErrUnauthorized('Требуется авторизация'));
      return;
    }
    const token = header.slice(7).trim();
    try {
      const payload: TokenPayload = authService.verifyToken(token);
      req.userId = payload.sub;
      req.role = payload.role;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * А6: role-based access control. Use AFTER requireAuth.
 *   router.post('/clients', requireRole(auth, 'admin'), handler)
 * Returns 403 FORBIDDEN when req.role is not in the allowed list.
 */
export function requireRole(_authService: AuthService, ...allowed: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (req.role && allowed.includes(req.role)) {
      next();
      return;
    }
    next(new ErrForbidden('Недостаточно прав: требуется роль ' + allowed.join(' или ')));
  };
}
