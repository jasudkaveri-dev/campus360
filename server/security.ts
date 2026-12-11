import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

export interface SessionPayload {
  userId: number;
  role: 'student' | 'faculty' | 'admin';
  email: string;
  fullName: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const activeSessions = new Map<string, SessionPayload>();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function verifyEnvPasscode(input: string, envSecret: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(envSecret, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSession(user: {
  id: number;
  role: 'student' | 'faculty' | 'admin';
  email: string;
  full_name: string;
}): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, {
    userId: user.id,
    role: user.role,
    email: user.email,
    fullName: user.full_name,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

export function getSessionFromHeader(authHeader?: string): SessionPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  return session;
}

export function destroySession(authHeader?: string): void {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return;
  const token = authHeader.slice(7).trim();
  activeSessions.delete(token);
}

export interface AuthedRequest extends Request {
  sessionUser?: SessionPayload;
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const session = getSessionFromHeader(req.headers.authorization);
  if (session) {
    req.sessionUser = session;
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = getSessionFromHeader(req.headers.authorization);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  req.sessionUser = session;
  next();
}

export function requireRole(...roles: Array<'student' | 'faculty' | 'admin'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const session = getSessionFromHeader(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(session.role)) {
      res.status(403).json({ error: 'Access restricted for your account role.' });
      return;
    }
    req.sessionUser = session;
    next();
  };
}

const ALLOWED_DATA_PREFIXES = [
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/webp;base64,',
  'data:application/pdf;base64,',
  'data:text/plain;base64,',
];

export function validateSafeDataUrl(dataUrl?: string | null, maxBytes = 1_500_000): string | null {
  if (!dataUrl) return null;
  const trimmed = String(dataUrl).trim();
  if (!trimmed) return null;
  const validPrefix = ALLOWED_DATA_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
  if (!validPrefix) {
    throw new Error('Unsupported file format. Upload PNG, JPG, WEBP, PDF, or TXT under 1.5 MB.');
  }
  if (trimmed.length > maxBytes * 1.4) {
    throw new Error('Uploaded file exceeds maximum allowed size (1.5 MB).');
  }
  return trimmed;
}

export function sanitizeExternalHttpUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = String(url).trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
