import { describe, expect, it } from 'vitest';
import { COPY } from '../src/client/copy';
import type { Env } from '../src/worker/env';
import { hashToken } from '../src/worker/lib/tokens';
import { checkinRoutes } from '../src/worker/routes/checkin';

/**
 * A minimal in-memory D1 for the check-in link routes: just the statements they run, matched by SQL text.
 * Every statement is recorded, so a test can show that a GET never touches the database.
 */
function fakeDb() {
  const calls: string[] = [];
  const links: { id: string; owner_id: string; token_hash: string; expires_at: number; used_at: number | null }[] = [];
  const states = new Map<string, Record<string, unknown>>();
  const owners = new Map<string, { display_name: string | null; demo_mode: number }>();
  const norm = (sql: string) => sql.replace(/\s+/g, ' ').trim();

  const exec = (sql: string, args: unknown[]) => {
    calls.push(sql);
    if (sql.startsWith('SELECT id, owner_id, expires_at, used_at FROM checkin_links WHERE token_hash = ?')) {
      return { row: links.find((l) => l.token_hash === args[0]) ?? null, changes: 0 };
    }
    if (sql.startsWith('UPDATE checkin_links SET used_at = ? WHERE id = ? AND used_at IS NULL')) {
      const l = links.find((x) => x.id === args[1] && x.used_at === null);
      if (l) l.used_at = args[0] as number;
      return { row: null, changes: l ? 1 : 0 };
    }
    if (sql.startsWith('SELECT * FROM checkin_state WHERE owner_id = ?')) {
      return { row: states.get(args[0] as string) ?? null, changes: 0 };
    }
    if (sql.startsWith('SELECT demo_mode FROM owners WHERE id = ?')) {
      return { row: owners.get(args[0] as string) ?? null, changes: 0 };
    }
    if (sql.startsWith('SELECT display_name FROM owners WHERE id = ?')) {
      return { row: owners.get(args[0] as string) ?? null, changes: 0 };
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
      all: async () => ({ results: [exec(sql, args).row].filter(Boolean) }),
      _run: () => exec(sql, args),
    });
    return { bind: (...args: unknown[]) => bound(args), ...bound([]) };
  };
  const DB = {
    prepare,
    batch: async (stmts: { _run: () => unknown }[]) => stmts.map((s) => s._run()),
  };
  return { DB, calls, links, states, owners };
}

const T0 = Date.now();

async function setup(over: { state?: string; expiresIn?: number } = {}) {
  const db = fakeDb();
  db.owners.set('o1', { display_name: 'Sam', demo_mode: 0 });
  db.states.set('o1', {
    owner_id: 'o1',
    state: over.state ?? 'OVERDUE',
    interval_days: 30,
    last_checkin_at: T0 - 31 * 86_400_000,
    overdue_at: T0 - 86_400_000,
    final_reminder_at: null,
    grace_start_at: null,
    released_at: null,
    last_ping_at: null,
    checkin_count: 4,
  });
  db.links.push({ id: 'l1', owner_id: 'o1', token_hash: await hashToken('tok-1'), expires_at: T0 + (over.expiresIn ?? 3_600_000), used_at: null });
  const env = { DB: db.DB } as unknown as Env;
  const post = (body: unknown) =>
    checkinRoutes.request('/api/checkin/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, env);
  return { db, env, post };
}

describe('check-in link: opening it never checks in', () => {
  it('a GET does not exist and touches nothing', async () => {
    const { db, env } = await setup();
    const res = await checkinRoutes.request('/api/checkin/verify?token=tok-1', { method: 'GET' }, env);
    expect(res.status).toBe(404);
    expect(db.calls).toEqual([]);
    expect(db.links[0].used_at).toBeNull();
    expect(db.states.get('o1')!.state).toBe('OVERDUE');
  });
});

describe('check-in link: the deliberate press (POST)', () => {
  it('claims the link once, checks in and adds one to the count', async () => {
    const { db, post } = await setup();
    const res = await post({ token: 'tok-1' });
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json).toMatchObject({ ok: true, message: COPY.checkin.done, displayName: 'Sam', state: 'ACTIVE' });
    expect(typeof json.dueAt).toBe('number');
    expect(db.links[0].used_at).not.toBeNull();
    const s = db.states.get('o1')!;
    expect(s.state).toBe('ACTIVE');
    expect(s.last_checkin_at as number).toBeGreaterThanOrEqual(T0);
    expect(s.overdue_at).toBeNull();
    expect(s.checkin_count).toBe(5);
  });

  it('refuses the same link a second time', async () => {
    const { db, post } = await setup();
    await post({ token: 'tok-1' });
    const again = await post({ token: 'tok-1' });
    expect(again.status).toBe(400);
    expect(await again.json()).toEqual({ error: COPY.errors.checkinLinkExpired });
    expect(db.states.get('o1')!.checkin_count).toBe(5);
  });

  it('refuses an expired token, a missing body and a token that is not a string, claiming nothing', async () => {
    const expired = await setup({ expiresIn: -1000 });
    expect((await expired.post({ token: 'tok-1' })).status).toBe(400);
    expect(expired.db.links[0].used_at).toBeNull();

    const { db, env, post } = await setup();
    const noBody = await checkinRoutes.request('/api/checkin/verify', { method: 'POST' }, env);
    expect(noBody.status).toBe(400);
    expect((await post({ token: 12345 })).status).toBe(400);
    expect((await post({})).status).toBe(400);
    expect(db.links[0].used_at).toBeNull();
    expect(db.states.get('o1')!.checkin_count).toBe(4);
  });

  it('refuses once the vault has been released', async () => {
    const { db, post } = await setup({ state: 'RELEASED' });
    const res = await post({ token: 'tok-1' });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: COPY.errors.alreadyReleased });
    expect(db.states.get('o1')!.checkin_count).toBe(4);
  });
});
