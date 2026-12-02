import { Hono } from 'hono';
import { COPY } from '../../client/copy';
import { pingIgnoreWindowMs, tick } from '../../shared/stateMachine';
import type { AppEnv } from '../env';
import { baseUrl, getCheckinState, msPerDayFor, saveCheckinState } from '../lib/db';
import { generateToken, hashToken } from '../lib/tokens';
import { requireAuth } from '../middleware/auth';

export const pingRoutes = new Hono<AppEnv>();

// Session-free: the secret token in the URL is the credential.
pingRoutes.post('/api/ping/:token', async (c) => {
  const hash = await hashToken(c.req.param('token'));
  const owner = await c.env.DB.prepare('SELECT id, demo_mode FROM owners WHERE ping_token_hash = ?')
    .bind(hash)
    .first<{ id: string; demo_mode: number }>();
  if (!owner) return c.json({ error: COPY.errors.pingTokenUnknown }, 404);

  const state = await getCheckinState(c.env, owner.id);
  if (!state) return c.json({ error: COPY.errors.pingTokenUnknown }, 404);

  const now = Date.now();
  const msPerDay = msPerDayFor(owner.demo_mode);

  // Rate limit: ignore pings within msPerDay / 24 of the last one (1 hour live, scales in demo mode). No D1 write.
  if (state.lastPingAt !== null && now - state.lastPingAt < pingIgnoreWindowMs(msPerDay)) {
    return c.json({ ok: true, recorded: false });
  }
  if (state.state === 'RELEASED') return c.json({ ok: true, recorded: false });

  // tick() applies the ping to the state machine (ACTIVE: record only; OVERDUE: back to ACTIVE if the
  // recalculated due date is in the future; later states: no effect). The ping time is always recorded.
  const ticked = tick(state, 'PING', now, msPerDay);
  await saveCheckinState(c.env, { ...ticked, lastPingAt: now });
  return c.json({ ok: true, recorded: true, state: ticked.state });
});

pingRoutes.post('/api/settings/ping-token', requireAuth, async (c) => {
  const token = await generateToken();
  await c.env.DB.prepare('UPDATE owners SET ping_token_hash = ?, updated_at = ? WHERE id = ?')
    .bind(await hashToken(token), Date.now(), c.get('ownerId'))
    .run();
  // Plaintext token is returned once and never stored. Rotating invalidates the previous token.
  return c.json({ token, url: `${baseUrl(c.env, c.req.url)}/api/ping/${token}` }, 201);
});

pingRoutes.delete('/api/settings/ping-token', requireAuth, async (c) => {
  await c.env.DB.prepare('UPDATE owners SET ping_token_hash = NULL, updated_at = ? WHERE id = ?')
    .bind(Date.now(), c.get('ownerId'))
    .run();
  return c.json({ ok: true });
});
