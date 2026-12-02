import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import { SESSION_COOKIE, type AppEnv } from '../env';
import { hashToken } from '../lib/tokens';

export const SESSION_TTL_MS = 7 * 86_400_000;

/**
 * Requires a valid session cookie. The cookie is HttpOnly, so JavaScript never reads it.
 * Looks up sessions by SHA-256(cookie value); the plaintext token is never stored.
 */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return c.json({ error: 'Unauthorized' }, 401);

  const hash = await hashToken(token);
  const now = Date.now();
  const row = await c.env.DB.prepare('SELECT id, owner_id, expires_at FROM sessions WHERE token_hash = ?')
    .bind(hash)
    .first<{ id: string; owner_id: string; expires_at: number }>();
  if (!row || row.expires_at <= now) return c.json({ error: 'Unauthorized' }, 401);

  // Rolling 7-day expiry.
  await c.env.DB.prepare('UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?')
    .bind(now, now + SESSION_TTL_MS, row.id)
    .run();

  c.set('ownerId', row.owner_id);
  await next();
});
