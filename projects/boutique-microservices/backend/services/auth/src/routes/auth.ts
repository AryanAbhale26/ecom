import express from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../database/connection';
import { bearer, signToken, verifyToken } from '../tokens';

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

// Errors are sent as both `error` and `message` so any client can read them.
const fail = (res: express.Response, status: number, text: string) =>
  res.status(status).json({ error: text, message: text });

const publicUser = (u: any) => ({
  id: u.id,
  email: u.email,
  firstName: u.first_name,
  lastName: u.last_name,
  role: u.role,
  createdAt: u.created_at,
  updatedAt: u.updated_at,
});

const session = (u: any) => ({
  user: publicUser(u),
  token: signToken(u.id, u.role, 'access'),
  refreshToken: signToken(u.id, u.role, 'refresh'),
});

router.post('/register', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const firstName = String(req.body?.firstName ?? '').trim();
    const lastName = String(req.body?.lastName ?? '').trim();

    if (!firstName) return fail(res, 400, 'Enter your name.');
    if (!EMAIL_RE.test(email)) return fail(res, 400, 'Enter an email like name@example.com.');
    if (password.length < MIN_PASSWORD) return fail(res, 400, `Use at least ${MIN_PASSWORD} characters for your password.`);
    if (firstName.length > 100 || lastName.length > 100 || email.length > 255 || password.length > 200) {
      return fail(res, 400, 'One of the fields is too long.');
    }

    const existing = await query('SELECT id FROM users WHERE lower(email) = $1', [email]);
    if (existing.rows.length > 0) return fail(res, 409, 'An account with this email already exists. Sign in instead.');

    const hash = await bcrypt.hash(password, 12);
    const result = await query(
      `INSERT INTO users (email, password_hash, first_name, last_name, role)
       VALUES ($1, $2, $3, $4, 'customer')
       RETURNING id, email, first_name, last_name, role, created_at, updated_at`,
      [email, hash, firstName, lastName]
    );
    res.status(201).json(session(result.rows[0]));
  } catch (error) {
    console.error('Registration error:', error);
    fail(res, 500, 'Could not create your account. Try again in a moment.');
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!email || !password) return fail(res, 400, 'Enter your email and password.');

    const result = await query(
      `SELECT id, email, password_hash, first_name, last_name, role, created_at, updated_at
       FROM users WHERE lower(email) = $1`,
      [email]
    );
    const user = result.rows[0];
    // Same message whether the email or the password is wrong, so accounts can't be probed.
    const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
    if (!ok) return fail(res, 401, 'That email and password don’t match.');

    res.json(session(user));
  } catch (error) {
    console.error('Login error:', error);
    fail(res, 500, 'Could not sign you in. Try again in a moment.');
  }
});

router.post('/refresh', async (req, res) => {
  const claims = verifyToken(req.body?.refreshToken, 'refresh');
  if (!claims) return fail(res, 401, 'Your session has ended. Sign in again.');
  try {
    // Re-read the user so a deleted account (or changed role) can't keep refreshing.
    const result = await query('SELECT id, role FROM users WHERE id = $1', [claims.sub]);
    const user = result.rows[0];
    if (!user) return fail(res, 401, 'Your session has ended. Sign in again.');
    res.json({ token: signToken(user.id, user.role, 'access') });
  } catch (error) {
    console.error('Refresh error:', error);
    fail(res, 500, 'Could not refresh your session.');
  }
});

// Tokens are stateless; the client discards them. Kept so existing clients get a 200.
router.post('/logout', (_req, res) => {
  res.json({ message: 'Signed out.' });
});

router.get('/me', async (req, res) => {
  const claims = verifyToken(bearer(req.headers.authorization), 'access');
  if (!claims) return fail(res, 401, 'Not signed in.');
  try {
    const result = await query(
      'SELECT id, email, first_name, last_name, role, created_at, updated_at FROM users WHERE id = $1',
      [claims.sub]
    );
    const user = result.rows[0];
    if (!user) return fail(res, 401, 'Not signed in.');
    res.json(publicUser(user));
  } catch (error) {
    console.error('Get user error:', error);
    fail(res, 500, 'Could not load your account.');
  }
});

export { router as authRoutes };
