import jwt from 'jsonwebtoken';

const DEFAULT_JWT_SECRET = 'biovault-dev-secret';
const DEFAULT_EXPIRES_IN = '24h';

export interface SessionPayload {
  username: string;
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET || DEFAULT_JWT_SECRET;

  if (secret === DEFAULT_JWT_SECRET) {
    console.warn('JWT_SECRET is not configured. Falling back to a development-only secret.');
  }

  return secret;
}

export function signSessionToken(payload: SessionPayload) {
  const expiresIn = process.env.JWT_EXPIRES_IN || DEFAULT_EXPIRES_IN;

  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifySessionToken(token: string) {
  return jwt.verify(token, getJwtSecret()) as SessionPayload;
}
