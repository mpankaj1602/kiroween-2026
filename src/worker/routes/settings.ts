import { Hono } from 'hono';
import { COPY } from '../../client/copy';
import { dueAt } from '../../shared/stateMachine';
import type { AppEnv } from '../env';
import { DEMO_OWNER_EMAIL, getCheckinState, getCheckinStateAndCount, msPerDayFor, saveCheckinState } from '../lib/db';
import { sendEmail } from '../jobs/emailDispatch';
import { requireAuth } from '../middleware/auth';

export const ALLOWED_INTERVALS = [7, 14, 30, 60, 90];

export const settingsRoutes = new Hono<AppEnv>();
settingsRoutes.use('/api/settings/*', requireAuth);
settingsRoutes.use('/api/me', requireAuth);

type OwnerRow = {
  email: string | null;
  display_name: string | null;
  demo_mode: number;
  disclaimer_acknowledged_at: number | null;
  wrapped_vault_key: string | null;
  threshold_k: number | null;
  ping_token_hash: string | null;
};

/** Current owner profile plus check-in status. Never includes key material. */
settingsRoutes.get('/api/me', async (c) => {
  const ownerId = c.get('ownerId');
  const o = await c.env.DB.prepare(
    'SELECT email, display_name, demo_mode, disclaimer_acknowledged_at, wrapped_vault_key, threshold_k, ping_token_hash FROM owners WHERE id = ?',
  )
    .bind(ownerId)
    .first<OwnerRow>();
  if (!o) return c.json({ error: COPY.errors.sessionInvalid }, 401);
  const row = await getCheckinStateAndCount(c.env, ownerId);
  const state = row?.state ?? null;
  const msPerDay = msPerDayFor(o.demo_mode);
  return c.json({
    ownerId,
    email: o.email,
    displayName: o.display_name,
    demoMode: !!o.demo_mode,
    disclaimerAcknowledgedAt: o.disclaimer_acknowledged_at,
    hasVaultKey: !!o.wrapped_vault_key,
    thresholdK: o.threshold_k,
    hasPingToken: !!o.ping_token_hash,
    msPerDay,
    checkin: state && {
      ...state,
      dueAt: dueAt(state, msPerDay),
      capAt: state.lastCheckinAt + 3 * state.intervalDays * msPerDay,
      checkinCount: row?.checkinCount ?? 0,
    },
  });
});

settingsRoutes.put('/api/settings/disclaimer-ack', async (c) => {
  const now = Date.now();
  await c.env.DB.prepare('UPDATE owners SET disclaimer_acknowledged_at = ?, updated_at = ? WHERE id = ?')
    .bind(now, now, c.get('ownerId'))
    .run();
  return c.json({ ok: true, disclaimerAcknowledgedAt: now });
});

settingsRoutes.put('/api/settings/vault-key', async (c) => {
  const b = await c.req
    .json<{ wrappedVaultKey?: string; pbkdf2Salt?: string; iterationCount?: number }>()
    .catch(() => ({}) as Record<string, never>);
  const { wrappedVaultKey, pbkdf2Salt } = b as { wrappedVaultKey?: string; pbkdf2Salt?: string };
  const iterationCount = (b as { iterationCount?: number }).iterationCount ?? 600_000;
  if (
    typeof wrappedVaultKey !== 'string' ||
    typeof pbkdf2Salt !== 'string' ||
    !wrappedVaultKey ||
    !pbkdf2Salt ||
    !Number.isInteger(iterationCount) ||
    iterationCount < 100_000
  ) {
    return c.json({ error: COPY.errors.badRequest }, 400);
  }
  await c.env.DB.prepare(
    'UPDATE owners SET wrapped_vault_key = ?, pbkdf2_salt = ?, iteration_count = ?, updated_at = ? WHERE id = ?',
  )
    .bind(wrappedVaultKey, pbkdf2Salt, iterationCount, Date.now(), c.get('ownerId'))
    .run();
  return c.json({ ok: true });
});

settingsRoutes.get('/api/settings/vault-key', async (c) => {
  const r = await c.env.DB.prepare('SELECT wrapped_vault_key, pbkdf2_salt, iteration_count FROM owners WHERE id = ?')
    .bind(c.get('ownerId'))
    .first<{ wrapped_vault_key: string | null; pbkdf2_salt: string | null; iteration_count: number }>();
  return c.json({
    wrappedVaultKey: r?.wrapped_vault_key ?? null,
    pbkdf2Salt: r?.pbkdf2_salt ?? null,
    iterationCount: r?.iteration_count ?? 600_000,
  });
});

settingsRoutes.put('/api/settings/interval', async (c) => {
  const { intervalDays } = await c.req.json<{ intervalDays?: number }>().catch(() => ({}) as { intervalDays?: number });
  if (typeof intervalDays !== 'number' || !ALLOWED_INTERVALS.includes(intervalDays)) {
    return c.json({ error: COPY.errors.invalidInterval }, 400);
  }
  const ownerId = c.get('ownerId');
  const state = await getCheckinState(c.env, ownerId);
  if (!state) return c.json({ error: COPY.errors.notFound }, 404);

  const next = { ...state, intervalDays };
  await saveCheckinState(c.env, next);

  const owner = await c.env.DB.prepare('SELECT email, demo_mode FROM owners WHERE id = ?')
    .bind(ownerId)
    .first<{ email: string | null; demo_mode: number }>();
  const due = new Date(dueAt(next, msPerDayFor(owner?.demo_mode ?? 0))).toUTCString();
  void sendEmail(
    c.env,
    ownerId,
    owner?.email ?? DEMO_OWNER_EMAIL,
    COPY.email.intervalSubject,
    COPY.email.intervalBody(intervalDays, due),
    c.executionCtx,
  );
  return c.json({ ok: true, intervalDays });
});

settingsRoutes.put('/api/settings/demo-mode', async (c) => {
  const { enabled } = await c.req.json<{ enabled?: boolean }>().catch(() => ({}) as { enabled?: boolean });
  if (typeof enabled !== 'boolean') return c.json({ error: COPY.errors.badRequest }, 400);
  const ownerId = c.get('ownerId');

  if (enabled) {
    const row = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM vault_entries WHERE owner_id = ?')
      .bind(ownerId)
      .first<{ n: number }>();
    if ((row?.n ?? 0) > 0) return c.json({ error: COPY.errors.demoModeBlocked }, 400);
  }
  await c.env.DB.prepare('UPDATE owners SET demo_mode = ?, updated_at = ? WHERE id = ?')
    .bind(enabled ? 1 : 0, Date.now(), ownerId)
    .run();
  return c.json({ ok: true, demoMode: enabled });
});
