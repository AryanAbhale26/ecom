import crypto from 'crypto';
import jwt from 'jsonwebtoken';

/**
 * Signed session tokens. The secret comes from JWT_SECRET; it is never hardcoded.
 * Without it (local dev), a random per-process secret is used, so every sign-in
 * is invalidated when the service restarts.
 */
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(48).toString('hex');
if (!process.env.JWT_SECRET) {
  console.warn('[auth] JWT_SECRET is not set: using a random secret. Sessions will reset on restart.');
}

const ISSUER = 'boutique-auth';
export const ACCESS_TTL = '2h';
export const REFRESH_TTL = '7d';

export type TokenKind = 'access' | 'refresh';

export interface TokenClaims {
  sub: string; // user id
  role: string;
  kind: TokenKind;
}

export const signToken = (userId: string, role: string, kind: TokenKind): string =>
  jwt.sign({ role, kind }, SECRET, {
    subject: userId,
    issuer: ISSUER,
    expiresIn: kind === 'access' ? ACCESS_TTL : REFRESH_TTL,
    algorithm: 'HS256',
  });

/** Returns the claims, or null if the token is missing, forged, expired or the wrong kind. */
export const verifyToken = (token: string | undefined, kind: TokenKind): TokenClaims | null => {
  if (!token) return null;
  try {
    const claims = jwt.verify(token, SECRET, { issuer: ISSUER, algorithms: ['HS256'] }) as jwt.JwtPayload;
    if (claims.kind !== kind || typeof claims.sub !== 'string') return null;
    return { sub: claims.sub, role: String(claims.role), kind };
  } catch {
    return null;
  }
};

export const bearer = (header: string | undefined): string | undefined =>
  header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
