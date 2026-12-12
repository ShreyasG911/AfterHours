import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../config/env';
import { User } from '../models/User';
import type { UserRole } from '../types/express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

interface JwtPayload {
  sub?: string;
  role?: UserRole;
}

export const authenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
    }

    const config = loadConfig();
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;
    if (!decoded.sub) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token');
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Account no longer exists');
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };

    next();
  }
);

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }

  if (req.user.role !== 'admin') {
    next(new AppError(403, 'FORBIDDEN', 'Administrator access is required for this action'));
    return;
  }

  next();
}
