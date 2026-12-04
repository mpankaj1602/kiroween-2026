import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { CheckinInfo } from '../src/client/api';
import { currentDay, daysLeft, daysUntil, nextBoundary, phaseStartDay, schedule } from '../src/client/lib/schedule';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 4, 8, 12);

function info(over: Partial<CheckinInfo> = {}): CheckinInfo {
  const intervalDays = over.intervalDays ?? 30;
  const msPerDay = DAY;
  return {
    state: 'ACTIVE',
    intervalDays,
    lastCheckinAt: T0,
    lastPingAt: null,
    overdueAt: null,
    finalReminderAt: null,
    graceStartAt: null,
    releasedAt: null,
    dueAt: T0 + intervalDays * msPerDay,
    capAt: T0 + 3 * intervalDays * msPerDay,
    checkinCount: 0,
    ...over,
  };
}

describe('schedule', () => {
  it('derives due, final reminder 2 days later, grace 2 days after that, release one interval later', () => {
    const s = schedule(info(), DAY);
    expect(s.due.at).toBe(T0 + 30 * DAY);
    expect(s.final.at).toBe(T0 + 32 * DAY);
    expect(s.grace.at).toBe(T0 + 34 * DAY);
    expect(s.release.at).toBe(T0 + 64 * DAY);
    expect(s.boundaries.map((b) => b.recorded)).toEqual([false, false, false, false]);
    expect(s.boundaries.map((b) => b.day)).toEqual([30, 32, 34, 64]);
  });

  it('gives 18 days in all for the 7-day demo (due 7, final 9, grace 11, release 18)', () => {
    const msPerDay = 1000;
    const s = schedule(info({ intervalDays: 7, dueAt: T0 + 7 * msPerDay }), msPerDay);
    expect(s.boundaries.map((b) => b.day)).toEqual([7, 9, 11, 18]);
    expect(s.totalDays).toBe(18);
  });

  it('uses the times the server recorded', () => {
    const overdueAt = T0 + 30 * DAY + 3_600_000;
    const finalReminderAt = overdueAt + 2 * DAY + 60_000;
    const s = schedule(info({ state: 'FINAL_REMINDER', overdueAt, finalReminderAt }), DAY);
    expect(s.due).toMatchObject({ at: overdueAt, recorded: true, day: 30 });
    expect(s.final).toMatchObject({ at: finalReminderAt, recorded: true, day: 32 });
    expect(s.grace).toMatchObject({ at: finalReminderAt + 2 * DAY, recorded: false });
    expect(s.release.at).toBe(finalReminderAt + 2 * DAY + 30 * DAY);
  });

  it('counts a ping-extended due date from the last check-in', () => {
    const s = schedule(info({ dueAt: T0 + 45 * DAY }), DAY);
    expect(s.due.day).toBe(45);
    expect(s.totalDays).toBe(45 + 4 + 30);
  });

  it('boundaries strictly increase and release minus grace is one interval (property)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(7, 14, 30, 60, 90),
        fc.constantFrom(1000, DAY),
        fc.integer({ min: 0, max: 60 }),
        fc.boolean(),
        fc.integer({ min: 0, max: 5_000 }),
        (intervalDays, msPerDay, extraDays, recorded, lag) => {
          const dueAt = T0 + (intervalDays + extraDays) * msPerDay;
          const overdueAt = recorded ? dueAt + lag : null;
          const s = schedule(info({ intervalDays, dueAt, overdueAt, state: recorded ? 'OVERDUE' : 'ACTIVE' }), msPerDay);
          for (let i = 1; i < 4; i++) {
            expect(s.boundaries[i].at).toBeGreaterThan(s.boundaries[i - 1].at);
            expect(s.boundaries[i].day).toBeGreaterThan(s.boundaries[i - 1].day);
          }
          expect(s.release.at - s.grace.at).toBe(intervalDays * msPerDay);
          expect(s.release.day - s.grace.day).toBe(intervalDays);
          expect(s.due.at).toBeGreaterThan(s.start);
        },
      ),
    );
  });
});

describe('nextBoundary and phaseStartDay', () => {
  it('follows the state', () => {
    const s = schedule(info(), DAY);
    expect(nextBoundary('ACTIVE', s)?.kind).toBe('due');
    expect(nextBoundary('OVERDUE', s)?.kind).toBe('final');
    expect(nextBoundary('FINAL_REMINDER', s)?.kind).toBe('grace');
    expect(nextBoundary('GRACE', s)?.kind).toBe('release');
    expect(nextBoundary('RELEASED', s)).toBeNull();
    expect(['ACTIVE', 'OVERDUE', 'FINAL_REMINDER', 'GRACE', 'RELEASED'].map((st) => phaseStartDay(st as CheckinInfo['state'], s))).toEqual([
      0, 30, 32, 34, 64,
    ]);
  });
});

describe('currentDay', () => {
  const msPerDay = 1000;
  const demo = (over: Partial<CheckinInfo>) => info({ intervalDays: 7, dueAt: T0 + 7 * msPerDay, ...over });

  it('counts days in ACTIVE but stops at the due day until the server moves on', () => {
    expect(currentDay(demo({}), msPerDay, T0 + 3500)).toBeCloseTo(3.5);
    expect(currentDay(demo({}), msPerDay, T0 + 9000)).toBe(7);
  });

  it('starts each later phase at its nominal day, even when the cron tick was late', () => {
    const overdueAt = T0 + 8400; // the tick came 1.4 s after the due time
    expect(currentDay(demo({ state: 'OVERDUE', overdueAt }), msPerDay, overdueAt + 500)).toBeCloseTo(7.5);
    expect(currentDay(demo({ state: 'OVERDUE', overdueAt }), msPerDay, overdueAt + 9000)).toBe(9);
  });

  it('is the release day once released', () => {
    expect(currentDay(demo({ state: 'RELEASED', releasedAt: T0 + 20_000 }), msPerDay, T0 + 99_000)).toBe(18);
  });

  it('never leaves 0..total (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom('ACTIVE', 'OVERDUE', 'FINAL_REMINDER', 'GRACE', 'RELEASED'), fc.integer({ min: -50_000, max: 200_000 }), (state, dt) => {
        const c = demo({
          state: state as CheckinInfo['state'],
          overdueAt: state === 'ACTIVE' ? null : T0 + 7000,
          finalReminderAt: ['FINAL_REMINDER', 'GRACE', 'RELEASED'].includes(state) ? T0 + 9000 : null,
          graceStartAt: ['GRACE', 'RELEASED'].includes(state) ? T0 + 11_000 : null,
          releasedAt: state === 'RELEASED' ? T0 + 18_000 : null,
        });
        const d = currentDay(c, msPerDay, T0 + dt);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(18);
      }),
    );
  });
});

describe('daysUntil and daysLeft', () => {
  it('rounds up and never goes negative', () => {
    expect(daysUntil(T0 + 1.2 * DAY, T0, DAY)).toBe(2);
    expect(daysUntil(T0 - DAY, T0, DAY)).toBe(0);
  });
  it('says 30 of 30 just after a check-in and 12 of 30 eighteen days later', () => {
    expect(daysLeft(info(), T0 + 1000, DAY)).toEqual({ left: 30, total: 30 });
    expect(daysLeft(info(), T0 + 18 * DAY, DAY)).toEqual({ left: 12, total: 30 });
  });
});
