import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { config } from './config.ts';
import { db } from './db.ts';

export type Role = 'customer' | 'admin';

export interface AuthUser {
  id: number;
  role: Role;
}

interface Claims {
  sub: number;
  role: Role;
  exp: number;
}

function sign(data: string): string {
  return createHmac('sha256', config.tokenSecret).update(data).digest('base64url');
}

export function issueToken(user: AuthUser, now = Date.now()): string {
  const claims: Claims = {
    sub: user.id,
    role: user.role,
    exp: Math.floor(now / 1000) + config.tokenTtlSeconds,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token: string, now = Date.now()): AuthUser | null {
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Claims;
  if (Math.floor(now / 1000) > claims.exp + config.clockSkewSeconds) return null;

  return { id: claims.sub, role: claims.role };
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(expected, actual);
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  const user = token ? verifyToken(token) : null;
  if (!user) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  res.locals.user = user;
  next();
}

export function requireRole(role: Role) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const user = res.locals.user as AuthUser | undefined;
    if (!user || user.role !== role) {
      res.status(403).json({ error: 'forbidden' });
      return;
    }
    next();
  };
}

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'email and password are required' });
    return;
  }
  const user = db
    .prepare('SELECT id, role, password_hash AS passwordHash FROM users WHERE email = ?')
    .get(email.toLowerCase()) as { id: number; role: Role; passwordHash: string } | undefined;

  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'invalid credentials' });
    return;
  }
  res.json({ token: issueToken({ id: user.id, role: user.role }), expiresIn: config.tokenTtlSeconds });
});
