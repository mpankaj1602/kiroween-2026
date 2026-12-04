import type { CheckInState } from '../../shared/types';
import { DAY_MS, DEMO_DAY_MS, type Env } from '../env';

/** Binary values are stored base64-encoded (D1 returns BLOBs as number arrays, which is awkward). */
export function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function base64ToBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function msPerDayFor(demoMode: boolean | number): number {
  return demoMode ? DEMO_DAY_MS : DAY_MS;
}

type StateRow = {
  owner_id: string;
  state: CheckInState['state'];
  interval_days: number;
  last_checkin_at: number;
  overdue_at: number | null;
  final_reminder_at: number | null;
  grace_start_at: number | null;
  released_at: number | null;
  last_ping_at: number | null;
};

export function rowToState(r: StateRow): CheckInState {
  return {
    ownerId: r.owner_id,
    state: r.state,
    intervalDays: r.interval_days,
    lastCheckinAt: r.last_checkin_at,
    overdueAt: r.overdue_at,
    finalReminderAt: r.final_reminder_at,
    graceStartAt: r.grace_start_at,
    releasedAt: r.released_at,
    lastPingAt: r.last_ping_at,
  };
}

export async function getCheckinState(env: Env, ownerId: string): Promise<CheckInState | null> {
  const row = await env.DB.prepare('SELECT * FROM checkin_state WHERE owner_id = ?').bind(ownerId).first<StateRow>();
  return row ? rowToState(row) : null;
}

/** The check-in state plus the check-in count (spec 4), from the same row. `CheckInState` itself is unchanged. */
export async function getCheckinStateAndCount(env: Env, ownerId: string): Promise<{ state: CheckInState; checkinCount: number } | null> {
  const row = await env.DB.prepare('SELECT * FROM checkin_state WHERE owner_id = ?')
    .bind(ownerId)
    .first<StateRow & { checkin_count?: number | null }>();
  return row ? { state: rowToState(row), checkinCount: row.checkin_count ?? 0 } : null;
}

/** Add one to the owner's check-in count. Run in the same batch as the state update of a check-in. */
export function incrementCheckinCountStatement(env: Env, ownerId: string): D1PreparedStatement {
  return env.DB.prepare('UPDATE checkin_state SET checkin_count = checkin_count + 1 WHERE owner_id = ?').bind(ownerId);
}

export function saveStateStatement(env: Env, s: CheckInState): D1PreparedStatement {
  return env.DB.prepare(
    `UPDATE checkin_state SET state = ?, interval_days = ?, last_checkin_at = ?, overdue_at = ?,
       final_reminder_at = ?, grace_start_at = ?, released_at = ?, last_ping_at = ? WHERE owner_id = ?`,
  ).bind(
    s.state,
    s.intervalDays,
    s.lastCheckinAt,
    s.overdueAt,
    s.finalReminderAt,
    s.graceStartAt,
    s.releasedAt,
    s.lastPingAt,
    s.ownerId,
  );
}

export async function saveCheckinState(env: Env, s: CheckInState): Promise<void> {
  await saveStateStatement(env, s).run();
}

/** Create the checkin_state row for a new owner (30-day default interval). */
export function initStateStatement(env: Env, ownerId: string, now: number): D1PreparedStatement {
  return env.DB.prepare(
    `INSERT OR IGNORE INTO checkin_state (owner_id, state, interval_days, last_checkin_at) VALUES (?, 'ACTIVE', 30, ?)`,
  ).bind(ownerId, now);
}

export async function getOwnerDemoMode(env: Env, ownerId: string): Promise<boolean> {
  const row = await env.DB.prepare('SELECT demo_mode FROM owners WHERE id = ?').bind(ownerId).first<{ demo_mode: number }>();
  return !!row?.demo_mode;
}

export function baseUrl(env: Env, requestUrl: string): string {
  return (env.APP_URL ?? new URL(requestUrl).origin).replace(/\/$/, '');
}

/** Recipient label for demo owners, who have no email address (mail goes to the in-app outbox). */
export const DEMO_OWNER_EMAIL = 'demo-owner@last-will.invalid';
