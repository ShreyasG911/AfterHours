import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import type { ZodTypeAny } from 'zod';
import { AppError } from '../utils/AppError';

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.parse(req.body);
    req.body = parsed;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.parse(req.query);
    req.query = parsed;
    next();
  };
}

export function validateObjectIdParam(paramName = 'id') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const value = req.params[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      next(new AppError(400, 'INVALID_ID', `Invalid ${paramName} identifier`));
      return;
    }
    next();
  };
}
