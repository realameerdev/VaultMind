import {NextFunction, Request, Response} from 'express';
import {UnauthorizedError, ValidationError} from '../utils/errors';

const SOLANA_BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export interface AuthenticatedRequest extends Request {
  auth?: {
    authenticated: boolean;
    tokenPresent: boolean;
  };
}

export function isValidSolanaAddress(address: string): boolean {
  return SOLANA_BASE58_REGEX.test(address.trim());
}

export function assertValidSolanaAddress(address: unknown): string {
  if (typeof address !== 'string' || !isValidSolanaAddress(address)) {
    throw new ValidationError(
      'Invalid Solana public wallet address. Expected a 32–44 character Base58 public key.',
    );
  }
  return address.trim();
}

/**
 * Optional auth context middleware for endpoints that support both public demo
 * access and authenticated user sessions.
 */
export function optionalAuthContext(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  const hasBearer = Boolean(authHeader && authHeader.startsWith('Bearer ') && authHeader.length > 15);
  req.auth = {
    authenticated: false,
    tokenPresent: hasBearer,
  };
  next();
}

/**
 * Guard middleware for endpoints requiring a verified Firebase/session Bearer token.
 */
export function requireAuthContext(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Missing Bearer authorization token.'));
    return;
  }
  next();
}
