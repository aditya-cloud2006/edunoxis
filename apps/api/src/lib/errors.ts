import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from './logger.js';
import { captureErrorToSentry } from './sentry.js';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code = 'APP_ERROR'
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message, code: err.code });
  }

  if (err instanceof ZodError) {
    const flat = err.flatten();
    return res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: flat.fieldErrors,
      ...(flat.formErrors.length ? { formErrors: flat.formErrors } : {}),
    });
  }

  const e = err as { code?: string; type?: string; status?: number };
  if (e?.type === 'entity.too.large') return res.status(413).json({ error: 'Payload too large', code: 'PAYLOAD_TOO_LARGE' });
  if (e?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body', code: 'BAD_JSON' });

  if (e?.code === 'P2002') {
    return res.status(409).json({ error: 'A record with this unique value already exists', code: 'CONFLICT' });
  }
  if (e?.code === 'P2003') {
    return res.status(409).json({ error: 'This record is referenced by other data (for example payment history) and cannot be removed', code: 'IN_USE' });
  }
  if (e?.code === 'P2025') {
    return res.status(404).json({ error: 'Record not found', code: 'NOT_FOUND' });
  }

  logger.error('unhandled_error', {
    reqId: (req as Request & { id?: string }).id,
    method: req.method,
    path: req.originalUrl.split('?')[0],
    err: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : String(err),
  });
  captureErrorToSentry(err, {
    reqId: (req as Request & { id?: string }).id,
    method: req.method,
    path: req.originalUrl.split('?')[0],
  });
  return res.status(500).json({ error: 'Internal server error', code: 'INTERNAL_ERROR', reqId: (req as Request & { id?: string }).id });
}
