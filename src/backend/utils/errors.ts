import {NextFunction, Request, Response} from 'express';
import {redactSecrets} from '../config/env';
import {logger} from './logger';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(400, 'VALIDATION_ERROR', message);
  }
}

export class ConfigurationError extends AppError {
  constructor(code: string, message: string) {
    super(503, code, message);
  }
}

export class UpstreamError extends AppError {
  constructor(code: string, message: string, statusCode = 502) {
    super(statusCode, code, message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required.') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    logger.warn('http', `${req.method} ${req.path} failed: ${err.code}`, {
      statusCode: err.statusCode,
      message: err.message,
    });
    res.status(err.statusCode).json({
      error: redactSecrets(err.message),
      code: err.code,
    });
    return;
  }

  const rawMessage = err instanceof Error ? err.message : 'Unexpected server error';
  logger.error('http', `Unhandled error on ${req.method} ${req.path}`, {
    message: rawMessage,
  });

  res.status(500).json({
    error: 'Internal server error.',
    code: 'INTERNAL_ERROR',
  });
}
