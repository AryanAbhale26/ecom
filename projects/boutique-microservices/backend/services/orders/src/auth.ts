import express from 'express';
import axios from 'axios';

/**
 * Who is calling? The auth service owns the signing key, so instead of sharing
 * the secret we ask it to verify the bearer token (GET /me).
 */
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3002';

export interface AuthedUser {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
}

export type AuthedRequest = express.Request & { user?: AuthedUser };

export const requireUser: express.RequestHandler = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Sign in to continue.' });
  }
  try {
    const { data } = await axios.get(`${AUTH_SERVICE_URL}/me`, {
      headers: { Authorization: header },
      timeout: 4000,
    });
    if (!data?.id) return res.status(401).json({ success: false, error: 'Sign in to continue.' });
    (req as AuthedRequest).user = data;
    next();
  } catch (err: any) {
    if (err?.response?.status === 401) {
      return res.status(401).json({ success: false, error: 'Your session has ended. Sign in again.' });
    }
    console.error('Auth check failed:', err?.message);
    res.status(503).json({ success: false, error: 'Sign-in is unavailable right now. Try again in a moment.' });
  }
};

export const currentUser = (req: express.Request): AuthedUser => (req as AuthedRequest).user!;
