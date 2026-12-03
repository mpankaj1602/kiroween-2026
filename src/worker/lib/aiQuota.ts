import type { Env } from '../env';

export type AiRoute = 'calavera' | 'drill' | 'release';

/** Per-owner limits. Live owners: per UTC day. Demo owners: for the life of the throwaway account. */
export const LIMITS: Record<'live' | 'demo', Record<AiRoute, number>> = {
  live: { calavera: 20, drill: 5, release: 5 },
  demo: { calavera: 10, drill: 3, release: 5 },
};
/** All demo owners together, all routes, per UTC day. */
export const DEMO_GLOBAL_DAILY = 300;

const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10);

/**
 * Count this attempt and say whether it is within the limits. Attempts are counted before the provider
 * is called, so failed or rejected calls still use quota. Stores counters only.
 */
export async function consumeQuota(env: Env, ownerId: string, route: AiRoute, isDemo: boolean, now = Date.now()): Promise<boolean> {
  const day = utcDay(now);
  const own = await env.DB.prepare(
    `INSERT INTO ai_usage (owner_id, route, win, count) VALUES (?, ?, ?, 1)
     ON CONFLICT (owner_id, route) DO UPDATE
       SET count = CASE WHEN ai_usage.win = excluded.win THEN ai_usage.count + 1 ELSE 1 END,
           win = excluded.win
     RETURNING count`,
  )
    .bind(ownerId, route, isDemo ? 'life' : day)
    .first<{ count: number }>();
  if (!own || own.count > LIMITS[isDemo ? 'demo' : 'live'][route]) return false;
  if (!isDemo) return true;

  const all = await env.DB.prepare(
    `INSERT INTO ai_usage_global (scope, win, count) VALUES ('demo', ?, 1)
     ON CONFLICT (scope) DO UPDATE
       SET count = CASE WHEN ai_usage_global.win = excluded.win THEN ai_usage_global.count + 1 ELSE 1 END,
           win = excluded.win
     RETURNING count`,
  )
    .bind(day)
    .first<{ count: number }>();
  return !!all && all.count <= DEMO_GLOBAL_DAILY;
}
