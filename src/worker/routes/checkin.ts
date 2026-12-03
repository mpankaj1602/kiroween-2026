import { Hono } from 'hono';
import { COPY } from '../../client/copy';
import { dueAt, tick } from '../../shared/stateMachine';
import type { AppEnv, Env } from '../env';
import { getCheckinState, getOwnerDemoMode, msPerDayFor, saveCheckinState } from '../lib/db';
import { hashToken } from '../lib/tokens';
import { requireAuth } from '../middleware/auth';

export const checkinRoutes = new Hono<AppEnv>();

async function recordCheckin(env: Env, ownerId: string) {
  const state = await getCheckinState(env, ownerId);
  if (!state) return null;
  if (state.state === 'RELEASED') return 'RELEASED' as const;
  const msPerDay = msPerDayFor(await getOwnerDemoMode(env, ownerId));
  const next = tick(state, 'CHECKIN', Date.now(), msPerDay);
  await saveCheckinState(env, next);
  return { state: next.state, lastCheckinAt: next.lastCheckinAt, dueAt: dueAt(next, msPerDay) };
}

checkinRoutes.post('/api/checkin', requireAuth, async (c) => {
  const out = await recordCheckin(c.env, c.get('ownerId'));
  if (out === 'RELEASED') return c.json({ error: COPY.errors.alreadyReleased }, 409);
  if (!out) return c.json({ error: COPY.errors.notFound }, 404);
  return c.json({ ok: true, ...out });
});

// Link from a reminder email. The SPA page at /checkin/verify calls this endpoint.
checkinRoutes.get('/api/checkin/verify', async (c) => {
  const token = c.req.query('token') ?? '';
  const now = Date.now();
  const link = token
    ? await c.env.DB.prepare('SELECT id, owner_id, expires_at, used_at FROM checkin_links WHERE token_hash = ?')
        .bind(await hashToken(token))
        .first<{ id: string; owner_id: string; expires_at: number; used_at: number | null }>()
    : null;
  if (!link || link.used_at !== null || link.expires_at <= now) {
    return c.json({ error: COPY.errors.checkinLinkExpired }, 400);
  }
  const claimed = await c.env.DB.prepare('UPDATE checkin_links SET used_at = ? WHERE id = ? AND used_at IS NULL')
    .bind(now, link.id)
    .run();
  if (!claimed.meta.changes) return c.json({ error: COPY.errors.checkinLinkExpired }, 400);

  const out = await recordCheckin(c.env, link.owner_id);
  if (out === 'RELEASED') return c.json({ error: COPY.errors.alreadyReleased }, 409);
  if (!out) return c.json({ error: COPY.errors.checkinLinkExpired }, 400);
  // The confirmation page shows a template calavera, which needs the owner's name.
  const owner = await c.env.DB.prepare('SELECT display_name FROM owners WHERE id = ?')
    .bind(link.owner_id)
    .first<{ display_name: string | null }>();
  return c.json({ ok: true, message: COPY.checkin.done, displayName: owner?.display_name ?? null, ...out });
});
