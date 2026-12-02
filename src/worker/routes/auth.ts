import { Hono, type Context } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { COPY } from '../../client/copy';
import { SESSION_COOKIE, type AppEnv } from '../env';
import { baseUrl, initStateStatement } from '../lib/db';
import { generateToken, hashToken } from '../lib/tokens';
import { sendEmail } from '../jobs/emailDispatch';
import { SESSION_TTL_MS } from '../middleware/auth';

export const MAGIC_LINK_TTL_MS = 15 * 60_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const authRoutes = new Hono<AppEnv>();

authRoutes.post('/api/auth/request-link', async (c) => {
  const body = await c.req.json<{ email?: string }>().catch(() => ({}) as { email?: string });
  const email = (body.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) return c.json({ error: COPY.errors.invalidEmail }, 400);

  const now = Date.now();
  let owner = await c.env.DB.prepare('SELECT id FROM owners WHERE email = ?').bind(email).first<{ id: string }>();
  if (!owner) {
    const id = crypto.randomUUID();
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO owners (id, email, created_at, updated_at) VALUES (?, ?, ?, ?)').bind(id, email, now, now),
      initStateStatement(c.env, id, now),
    ]);
    owner = { id };
  }

  const token = await generateToken();
  await c.env.DB.prepare('INSERT INTO magic_links (id, owner_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), owner.id, await hashToken(token), now + MAGIC_LINK_TTL_MS)
    .run();

  const link = `${baseUrl(c.env, c.req.url)}/api/auth/verify?token=${token}`;
  void sendEmail(c.env, owner.id, email, COPY.email.magicLinkSubject, COPY.email.magicLinkBody(link), c.executionCtx);

  return c.json({ ok: true });
});

authRoutes.get('/api/auth/verify', async (c) => {
  const token = c.req.query('token') ?? '';
  const now = Date.now();
  const row = token
    ? await c.env.DB.prepare('SELECT id, owner_id, expires_at, used_at FROM magic_links WHERE token_hash = ?')
        .bind(await hashToken(token))
        .first<{ id: string; owner_id: string; expires_at: number; used_at: number | null }>()
    : null;
  if (!row || row.used_at !== null || row.expires_at <= now) return linkError(c);

  // Single use: only one concurrent request can flip used_at from NULL.
  const claimed = await c.env.DB.prepare('UPDATE magic_links SET used_at = ? WHERE id = ? AND used_at IS NULL')
    .bind(now, row.id)
    .run();
  if (!claimed.meta.changes) return linkError(c);

  const sessionToken = await generateToken();
  await c.env.DB.prepare(
    'INSERT INTO sessions (id, owner_id, token_hash, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), row.owner_id, await hashToken(sessionToken), now, now, now + SESSION_TTL_MS)
    .run();

  setSessionCookie(c, sessionToken);
  return c.redirect('/vault');
});

/** Browsers get sent to the sign-in page with a friendly message; API clients get the 400 JSON. */
function linkError(c: Context<AppEnv>) {
  if ((c.req.header('accept') ?? '').includes('text/html')) return c.redirect('/?error=link');
  return c.json({ error: COPY.errors.magicLinkExpired }, 400);
}

authRoutes.post('/api/auth/logout', async (c) => {
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

export function setSessionCookie(c: Parameters<typeof setCookie>[0], token: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'Strict',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });
}
