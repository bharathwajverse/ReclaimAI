import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Wraps an async Express route handler so rejected promises forward to the error middleware.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Maps known domain authorization/validation error messages to consistent HTTP status codes.
 */
export function resolveErrorStatus(message: string): number {
  if (message.startsWith('Forbidden')) return 403;
  if (message.toLowerCase().includes('not found')) return 404;
  return 400;
}

export function sendError(res: Response, status: number, error: string, details?: unknown) {
  return res.status(status).json(
    details ? { success: false, error, details } : { success: false, error }
  );
}
