import type { CheckInState } from './types';

export type CheckInEvent = 'CRON' | 'CHECKIN' | 'PING';

/** Gap between OVERDUE to FINAL_REMINDER and FINAL_REMINDER to GRACE, in days. */
export const REMINDER_GAP_DAYS = 2;

/**
 * Next check-in due date:
 *   max(lastCheckinAt, min(lastPingAt, lastCheckinAt + 2 * interval)) + interval
 * Passive pings can therefore extend the deadline up to lastCheckinAt + 3 * interval.
 */
export function dueAt(s: CheckInState, msPerDay: number): number {
  const interval = s.intervalDays * msPerDay;
  const pingCredit = s.lastPingAt === null ? s.lastCheckinAt : Math.min(s.lastPingAt, s.lastCheckinAt + 2 * interval);
  return Math.max(s.lastCheckinAt, pingCredit) + interval;
}

/** Ping rate-limit window: 1 hour live, 1/24 second in demo mode (msPerDay / 24). */
export function pingIgnoreWindowMs(msPerDay: number): number {
  return msPerDay / 24;
}

/**
 * Pure state transition. No I/O. msPerDay is 86_400_000 live and 1_000 in demo mode.
 */
export function tick(state: CheckInState, event: CheckInEvent, now: number, msPerDay: number): CheckInState {
  const interval = state.intervalDays * msPerDay;
  const gap = REMINDER_GAP_DAYS * msPerDay;

  if (state.state === 'RELEASED') return state;

  switch (event) {
    case 'CHECKIN':
      return {
        ...state,
        state: 'ACTIVE',
        lastCheckinAt: now,
        overdueAt: null,
        finalReminderAt: null,
        graceStartAt: null,
        releasedAt: null,
      };

    case 'PING': {
      if (state.state === 'ACTIVE') return { ...state, lastPingAt: now };
      if (state.state === 'OVERDUE') {
        const candidate = { ...state, lastPingAt: now };
        if (dueAt(candidate, msPerDay) > now) {
          return { ...candidate, state: 'ACTIVE', overdueAt: null };
        }
      }
      return state;
    }

    case 'CRON':
      switch (state.state) {
        case 'ACTIVE':
          return now >= dueAt(state, msPerDay) ? { ...state, state: 'OVERDUE', overdueAt: now } : state;
        case 'OVERDUE':
          return now >= (state.overdueAt ?? now) + gap ? { ...state, state: 'FINAL_REMINDER', finalReminderAt: now } : state;
        case 'FINAL_REMINDER':
          return now >= (state.finalReminderAt ?? now) + gap ? { ...state, state: 'GRACE', graceStartAt: now } : state;
        case 'GRACE':
          return now >= (state.graceStartAt ?? now) + interval ? { ...state, state: 'RELEASED', releasedAt: now } : state;
      }
  }
  return state;
}
