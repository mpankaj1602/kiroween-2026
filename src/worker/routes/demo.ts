import { Hono } from 'hono';
import { COPY } from '../../client/copy';
import { DEMO_DAY_MS, type AppEnv } from '../env';
import { baseUrl, getCheckinState } from '../lib/db';
import { generateToken, hashToken } from '../lib/tokens';
import { runCronTick } from '../jobs/stateMachine';
import { requireAuth, SESSION_TTL_MS } from '../middleware/auth';
import { setSessionCookie } from './auth';
import { recordCheckin } from './checkin';

export const DEMO_TTL_MS = 2 * 3_600_000;
export const DEMO_PASSPHRASE = 'demo-passphrase';
/** Cap on live throwaway accounts so the public endpoint cannot be used to fill D1. */
const MAX_LIVE_DEMOS = 300;

export const demoRoutes = new Hono<AppEnv>();

// Creates only a bare owner row. The browser seeds the vault (key, wrapping, sample entries) itself,
// so the server never sees the Vault_Key, the passphrase, or the plaintext sample entries.
demoRoutes.post('/api/demo/create', async (c) => {
  const live = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM demo_sessions').first<{ n: number }>();
  if ((live?.n ?? 0) >= MAX_LIVE_DEMOS) return c.json({ error: COPY.errors.serverError }, 503);

  const now = Date.now();
  const ownerId = crypto.randomUUID();
  const sessionToken = await generateToken();
  await c.env.DB.batch([
    c.env.DB.prepare(
      'INSERT INTO owners (id, email, display_name, demo_mode, created_at, updated_at) VALUES (?, NULL, ?, 1, ?, ?)',
    ).bind(ownerId, 'Alex', now, now),
    // 7-day interval: 7 s + 2 s + 2 s + 7 s of compressed time.
    c.env.DB.prepare(
      `INSERT INTO checkin_state (owner_id, state, interval_days, last_checkin_at) VALUES (?, 'ACTIVE', 7, ?)`,
    ).bind(ownerId, now),
    c.env.DB.prepare('INSERT INTO demo_sessions (owner_id, created_at, expires_at) VALUES (?, ?, ?)').bind(
      ownerId,
      now,
      now + DEMO_TTL_MS,
    ),
    c.env.DB.prepare(
      'INSERT INTO sessions (id, owner_id, token_hash, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(crypto.randomUUID(), ownerId, await hashToken(sessionToken), now, now, now + Math.min(SESSION_TTL_MS, DEMO_TTL_MS)),
  ]);

  setSessionCookie(c, sessionToken);
  return c.json({ ownerId, demoPassphrase: DEMO_PASSPHRASE, expiresAt: now + DEMO_TTL_MS }, 201);
});

// Runs the Cron logic now, for this owner only, with 1 day = 1 second.
demoRoutes.post('/api/demo/advance-clock', requireAuth, async (c) => {
  const ownerId = c.get('ownerId');
  const owner = await c.env.DB.prepare('SELECT demo_mode FROM owners WHERE id = ?').bind(ownerId).first<{ demo_mode: number }>();
  if (!owner?.demo_mode) return c.json({ error: COPY.errors.badRequest }, 400);

  const result = await runCronTick(c.env, c.executionCtx, {
    ownerId,
    msPerDay: DEMO_DAY_MS,
    baseUrl: baseUrl(c.env, c.req.url),
    awaitEmails: true,
  });
  const state = await getCheckinState(c.env, ownerId);
  return c.json({ ok: true, transitions: result.transitions, state: state?.state ?? null });
});

// "Start the clock": restarts the countdown with the CHECKIN transition, but is not a check-in, so the
// check-in count (and the marigolds) stay as they are (spec 5).
demoRoutes.post('/api/demo/restart-clock', requireAuth, async (c) => {
  const ownerId = c.get('ownerId');
  const owner = await c.env.DB.prepare('SELECT demo_mode FROM owners WHERE id = ?').bind(ownerId).first<{ demo_mode: number }>();
  if (!owner?.demo_mode) return c.json({ error: COPY.errors.badRequest }, 400);
  const out = await recordCheckin(c.env, ownerId, { count: false });
  if (out === 'RELEASED') return c.json({ error: COPY.errors.alreadyReleased }, 409);
  if (!out) return c.json({ error: COPY.errors.notFound }, 404);
  return c.json({ ok: true, ...out });
});

demoRoutes.get('/api/demo/outbox', requireAuth, async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, recipient, subject, body, created_at FROM demo_outbox WHERE owner_id = ? ORDER BY created_at DESC',
  )
    .bind(c.get('ownerId'))
    .all<{ id: string; recipient: string; subject: string; body: string; created_at: number }>();
  return c.json({
    messages: results.map((r) => ({ id: r.id, recipient: r.recipient, subject: r.subject, body: r.body, createdAt: r.created_at })),
  });
});
