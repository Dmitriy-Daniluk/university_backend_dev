import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { ErrInvalidInput } from '../domain/errors';

/**
 * ЛР 9: Auth controller.
 *
 * А2: POST /api/v1/auth/register → 201 { id, email, full_name, role } (no password fields)
 * А3: POST /api/v1/auth/login    → 200 { accessToken, tokenType: 'Bearer', expiresIn, user }
 *     fail → 401 «Неверный email или пароль» (single message, no enumeration)
 */
export class AuthController {
  private authService: AuthService;

  constructor(authService: AuthService) {
    this.authService = authService;
  }

  register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password, full_name } = req.body as {
        email: string;
        password: string;
        full_name: string;
      };
      if (!email || !password || !full_name) {
        throw new ErrInvalidInput('email, password и full_name обязательны');
      }
      const user = await this.authService.register(email, password, full_name);
      // 201 Created — password and password_hash are NOT returned
      res.status(201).json({
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
      });
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body as {
        email: string;
        password: string;
      };
      if (!email || !password) {
        throw new ErrInvalidInput('email и password обязательны');
      }
      const result = await this.authService.login(email, password);
      // 200 OK — JWT access token
      res.status(200).json({
        accessToken: result.accessToken,
        tokenType: result.tokenType,
        expiresIn: result.expiresIn,
        user: {
          id: result.user.id,
          email: result.user.email,
          full_name: result.user.full_name,
          role: result.user.role,
        },
      });
    } catch (err) {
      next(err);
    }
  };
}
