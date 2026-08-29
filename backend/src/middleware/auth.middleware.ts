import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.session?.userId) {
    next(new AppError('Unauthorized', 401));
    return;
  }
  next();
}
