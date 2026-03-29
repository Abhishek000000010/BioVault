import { Request, Response, NextFunction } from 'express';
import { verifySessionToken } from '../lib/session.js';

function getBearerToken(headerValue: string | undefined) {
  if (!headerValue) return null;
  const [scheme, token] = headerValue.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = getBearerToken(req.headers.authorization);

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const payload = verifySessionToken(token);
    req.auth = { username: payload.username };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
};
