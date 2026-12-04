import { describe, expect, it } from 'vitest';
import { COPY } from '../src/client/copy';
import type { Env } from '../src/worker/env';
import { hashToken } from '../src/worker/lib/tokens';
import { checkinRoutes } from '../src/worker/routes/checkin';
import { demoRoutes } from '../src/worker/routes/demo';

/**
 * An in-memory D1 for "Start the clock" (spec 5): sessions for requireAuth, owners and checkin_state, matched by
 * SQL text. Anything else throws, so the routes cannot touch a table the test does not expect.
 */
function fakeDb() {
  const sessions: { id: string; owner_id: string; token_hash: string; expires_at: number }[] = [];
  const owners = new Map<string, { demo_mode: number }>();
  const states = new Map<string, Record<string, unknown>>();
  const norm = (sql: string) => sql.replace(/\s+/g, ' ').trim();
  const exec = (sql: string, args: unknown[]) => {
    if (sql.startsWith('SELECT id, owner_id, expires_at FROM sessions WHERE token_hash = ?')) {
      return { row: sessions.find((s) => s.token_hash === args[0]) ?? null, changes: 0 };
    }
    if (sql.startsWith('UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?')) {
      return { row: null, changes: 1 };
    }
    if (sql.startsWith('SELECT demo_mode FROM owners WHERE id = ?')) {
      return { row: owners.get(args[0] as string) ?? null, changes: 0 };
    }
    if (sql.startsWith('SELECT * FROM checkin_state WHERE owner_id = ?')) {
      return { row: states.get(args[0] as string) ?? null, changes: 0 };
    }
    if (sql.startsWith('UPDATE checkin_state SET state = ?')) {
      const s = states.get(args[8] as string);
      if (s) {
        Object.assign(s, {
          state: args[0],
          interval_days: args[1],
          last_checkin_at: args[2],
          overdue_at: args[3],
          final_reminder_at: args[4],
          grace_start_at: args[5],
          released_at: args[6],
          last_ping_at: args[7],
        });
      }
      return { row: null, changes: s ? 1 : 0 };
    }
    if (sql.startsWith('UPDATE checkin_state SET checkin_count = checkin_count + 1 WHERE owner_id = ?')) {
      const s = states.get(args[0] as string);
      if (s) s.checkin_count = (s.checkin_count as number) + 1;
      return { row: null, changes: s ? 1 : 0 };
    }
    throw new Error(`unexpected SQL: ${sql}`);
  };
  const prepare = (raw: string) => {
    const sql = norm(raw);
    const bound = (args: unknown[]) => ({
      first: async () => exec(sql, args).row,
      run: async () => ({ meta: { changes: exec(sql, args).changes } }),
      _run: () => exec(sql, args),
    });
    return { bind: (...args: unknown[]) => bound(args), ...bound([]) };
  };
  return {
    DB: { prepare, batch: async (stmts: { _run: () => unknown }[]) => stmts.map((s) => s._run()) },
    sessions,
    owners,
    states,
  };
}

const T0 = Date.now();
const DEMO_DAY = 1_000;

async function setup(over: { demo?: boolean; state?: string } = {}) {
  const db = fakeDb();
  db.owners.set('o1', { demo_mode: over.demo === false ? 0 : 1 });
  db.sessions.push({ id: 's1', owner_id: 'o1', token_hash: await hashToken('tok'), expires_at: T0 + 3_600_000 });
  // Day 8 of a 7-day demo: one real check-in so far, and the vault overdue.
  db.states.set('o1', {
    owner_id: 'o1',
    state: over.state ?? 'OVERDUE',
    interval_days: 7,
    last_checkin_at: T0 - 8 * DEMO_DAY,
    overdue_at: T0 - DEMO_DAY,
    final_reminder_at: null,
    grace_start_at: null,
    released_at: null,
    last_ping_at: null,
    checkin_count: 1,
  });
  const env = { DB: db.DB } as unknown as Env;
  const init = { method: 'POST', headers: { Cookie: 'session=tok', 'Content-Type': 'application/json' }, body: '{}' };
  return {
    db,
    restart: () => demoRoutes.request('/api/demo/restart-clock', init, env),
    checkIn: () => checkinRoutes.request('/api/checkin', init, env),
  };
}

describe('Start the clock: POST /api/demo/restart-clock', () => {
  it('restarts the countdown with the CHECKIN transition and leaves the count alone', async () => {
    const { db, restart } = await setup();
    const res = await restart();
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json).toMatchObject({ ok: true, state: 'ACTIVE' });
    expect(json.dueAt).toBe((json.lastCheckinAt as number) + 7 * DEMO_DAY);
    const s = db.states.get('o1')!;
    expect(s.state).toBe('ACTIVE');
    expect(s.last_checkin_at as number).toBeGreaterThanOrEqual(T0);
    expect(s.overdue_at).toBeNull();
    expect(s.checkin_count).toBe(1);
  });

  it('a real check-in still adds 1, and a restart after it adds nothing', async () => {
    const { db, restart, checkIn } = await setup();
    expect((await checkIn()).status).toBe(200);
    expect(db.states.get('o1')!.checkin_count).toBe(2);
    expect((await restart()).status).toBe(200);
    expect(db.states.get('o1')!.checkin_count).toBe(2);
  });

  it('a non-demo owner gets 400 and nothing changes', async () => {
    const { db, restart } = await setup({ demo: false });
    const res = await restart();
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: COPY.errors.badRequest });
    expect(db.states.get('o1')!.state).toBe('OVERDUE');
    expect(db.states.get('o1')!.checkin_count).toBe(1);
  });

  it('a released vault gets 409 and stays released', async () => {
    const { db, restart } = await setup({ state: 'RELEASED' });
    const res = await restart();
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: COPY.errors.alreadyReleased });
    expect(db.states.get('o1')!.state).toBe('RELEASED');
  });

  it('needs a session', async () => {
    const { db } = await setup();
    const env = { DB: db.DB } as unknown as Env;
    const res = await demoRoutes.request('/api/demo/restart-clock', { method: 'POST', body: '{}' }, env);
    expect(res.status).toBe(401);
  });
});
