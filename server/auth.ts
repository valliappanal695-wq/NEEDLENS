import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

export type UserRole = 'Doctor' | 'Patient' | 'Hospital Admin';

export interface AuthUser {
  id: string;
  login_id: string;
  name: string;
  role: UserRole;
  access_description: string;
  status: 'Active' | 'Disabled';
  created_at: string;
  last_login_at: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionTokenHash?: string;
      authViaCookie?: boolean;
    }
  }
}

export const SESSION_COOKIE_NAME = 'needlens_session';

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string') {
    return xfProto.split(',')[0].trim() === 'https';
  }
  return req.secure;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAge = 86400; // 24h
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${maxAge}`,
  ];
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
  ];
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  return rawToken;
}

export function deleteSessionByHash(tokenHash: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function logAudit(params: {
  eventType: string;
  actorUserId?: string | null;
  actorLoginId: string;
  actorName: string;
  actorRole: string;
  targetEntity: string;
  targetId?: string | null;
  summary: string;
  details?: Record<string, unknown>;
}): void {
  const id = `aud-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO audit_logs (
      id, event_type, actor_user_id, actor_login_id, actor_name, actor_role,
      target_entity, target_id, summary, details_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.eventType,
    params.actorUserId ?? null,
    params.actorLoginId,
    params.actorName,
    params.actorRole,
    params.targetEntity,
    params.targetId ?? null,
    params.summary,
    JSON.stringify(params.details ?? {}),
    now
  );
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  let rawToken = cookies[SESSION_COOKIE_NAME];
  let viaCookie = Boolean(rawToken);

  if (!rawToken) {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      rawToken = authHeader.slice(7).trim();
      viaCookie = false;
    }
  }

  if (!rawToken) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  // CSRF check for cookie-authenticated mutations
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const xrw = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
    let originMatchesHost = false;
    if (typeof origin === 'string' && host) {
      try {
        originMatchesHost = new URL(origin).host === host;
      } catch {
        originMatchesHost = false;
      }
    }
    if (xrw !== 'XMLHttpRequest' && !originMatchesHost) {
      res.status(403).json({ error: 'Blocked cross-origin mutation without required header.' });
      return;
    }
  }

  const tokenHash = hashToken(rawToken);
  const row = db.prepare(`
    SELECT u.id, u.login_id, u.name, u.role, u.access_description, u.status, u.created_at, u.last_login_at, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(tokenHash) as (AuthUser & { expires_at: string }) | undefined;

  if (!row) {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    return;
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    deleteSessionByHash(tokenHash);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  if (row.status !== 'Active') {
    res.status(403).json({ error: 'Account is currently disabled.' });
    return;
  }

  req.user = {
    id: row.id,
    login_id: row.login_id,
    name: row.name,
    role: row.role,
    access_description: row.access_description,
    status: row.status,
    created_at: row.created_at,
    last_login_at: row.last_login_at,
  };
  req.sessionTokenHash = tokenHash;
  req.authViaCookie = viaCookie;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      logAudit({
        eventType: 'UNAUTHORIZED_ACCESS_BLOCKED',
        actorUserId: req.user.id,
        actorLoginId: req.user.login_id,
        actorName: req.user.name,
        actorRole: req.user.role,
        targetEntity: 'RouteAuthorization',
        targetId: req.path,
        summary: `Blocked ${req.user.role} (${req.user.login_id}) from ${req.method} ${req.originalUrl}`,
      });
      res.status(403).json({ error: `Access denied. ${req.user.role} role is not authorized for this resource.` });
      return;
    }
    next();
  };
}
