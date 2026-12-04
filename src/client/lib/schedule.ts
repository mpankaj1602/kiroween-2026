import type { CheckinInfo } from '../api';
import { REMINDER_GAP_DAYS } from '../../shared/stateMachine';

export type BoundaryKind = 'due' | 'final' | 'grace' | 'release';

export interface Boundary {
  kind: BoundaryKind;
  /** When it happened (recorded by the server) or will happen if nobody checks in (derived). */
  at: number;
  /** True when the server has recorded it, so it has already happened. */
  recorded: boolean;
  /**
   * Nominal day, counted from the last check-in (day 0): due day, +2, +4, then + one interval. The server only
   * moves on cron ticks, so recorded times can lag; nominal days keep "Day N of 18" and the drawn line steady.
   */
  day: number;
}

export interface Schedule {
  /** The last check-in, day 0. */
  start: number;
  due: Boundary;
  final: Boundary;
  grace: Boundary;
  release: Boundary;
  /** The four boundaries in order. */
  boundaries: Boundary[];
  /** Total nominal days from the last check-in to the release (18 for the 7-day demo). */
  totalDays: number;
}

type ScheduleInput = Pick<
  CheckinInfo,
  'lastCheckinAt' | 'dueAt' | 'intervalDays' | 'overdueAt' | 'finalReminderAt' | 'graceStartAt' | 'releasedAt'
>;

/**
 * The escalation schedule, worked out in the browser from `/api/me`: due (Overdue), the final reminder
 * 2 days later, the grace period 2 days after that, and the release one interval after grace starts.
 * Times the server has recorded replace the derived ones.
 */
export function schedule(c: ScheduleInput, msPerDay: number): Schedule {
  const gapMs = REMINDER_GAP_DAYS * msPerDay;
  const intervalMs = c.intervalDays * msPerDay;
  const dueDay = Math.max(0, (c.dueAt - c.lastCheckinAt) / msPerDay);

  const dueAt = c.overdueAt ?? c.dueAt;
  const finalAt = c.finalReminderAt ?? dueAt + gapMs;
  const graceAt = c.graceStartAt ?? finalAt + gapMs;
  const releaseAt = c.releasedAt ?? graceAt + intervalMs;

  const due: Boundary = { kind: 'due', at: dueAt, recorded: c.overdueAt !== null, day: dueDay };
  const final: Boundary = { kind: 'final', at: finalAt, recorded: c.finalReminderAt !== null, day: dueDay + REMINDER_GAP_DAYS };
  const grace: Boundary = { kind: 'grace', at: graceAt, recorded: c.graceStartAt !== null, day: dueDay + 2 * REMINDER_GAP_DAYS };
  const release: Boundary = {
    kind: 'release',
    at: releaseAt,
    recorded: c.releasedAt !== null,
    day: dueDay + 2 * REMINDER_GAP_DAYS + c.intervalDays,
  };
  return { start: c.lastCheckinAt, due, final, grace, release, boundaries: [due, final, grace, release], totalDays: release.day };
}

/** The next boundary for the current state: what happens next if nobody checks in. Null once released. */
export function nextBoundary(state: CheckinInfo['state'], s: Schedule): Boundary | null {
  switch (state) {
    case 'ACTIVE':
      return s.due;
    case 'OVERDUE':
      return s.final;
    case 'FINAL_REMINDER':
      return s.grace;
    case 'GRACE':
      return s.release;
    case 'RELEASED':
      return null;
  }
}

/** Nominal day on which the current state began. */
export function phaseStartDay(state: CheckinInfo['state'], s: Schedule): number {
  switch (state) {
    case 'ACTIVE':
      return 0;
    case 'OVERDUE':
      return s.due.day;
    case 'FINAL_REMINDER':
      return s.final.day;
    case 'GRACE':
      return s.grace.day;
    case 'RELEASED':
      return s.release.day;
  }
}

/**
 * Where "now" is, in nominal days since the last check-in. Time spent in the current state is added to the day
 * that state began, and clamped to that state's window, so the day never runs ahead of the server's state.
 */
export function currentDay(c: ScheduleInput & Pick<CheckinInfo, 'state'>, msPerDay: number, now: number): number {
  const s = schedule(c, msPerDay);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  switch (c.state) {
    case 'ACTIVE':
      return clamp((now - s.start) / msPerDay, 0, s.due.day);
    case 'OVERDUE':
      return clamp(s.due.day + (now - s.due.at) / msPerDay, s.due.day, s.final.day);
    case 'FINAL_REMINDER':
      return clamp(s.final.day + (now - s.final.at) / msPerDay, s.final.day, s.grace.day);
    case 'GRACE':
      return clamp(s.grace.day + (now - s.grace.at) / msPerDay, s.grace.day, s.release.day);
    case 'RELEASED':
      return s.release.day;
  }
}

/** Whole days until `at`, rounded up and never negative. */
export function daysUntil(at: number, now: number, msPerDay: number): number {
  return Math.max(0, Math.ceil((at - now) / msPerDay));
}

/** "12 of 30 days left" for the ACTIVE state: whole days left before the due time, and the whole span. */
export function daysLeft(c: Pick<CheckinInfo, 'dueAt' | 'lastCheckinAt'>, now: number, msPerDay: number): { left: number; total: number } {
  const total = Math.max(1, Math.round((c.dueAt - c.lastCheckinAt) / msPerDay));
  return { left: Math.min(total, daysUntil(c.dueAt, now, msPerDay)), total };
}
