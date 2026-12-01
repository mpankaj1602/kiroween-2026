import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { tick, dueAt, type CheckInEvent } from '../../src/shared/stateMachine';
import type { CheckInState, StateMachineState } from '../../src/shared/types';

const ORDER: StateMachineState[] = ['ACTIVE', 'OVERDUE', 'FINAL_REMINDER', 'GRACE', 'RELEASED'];
const INTERVALS = [7, 14, 30, 60, 90];

const msPerDayArb = fc.integer({ min: 24, max: 100_000 }).map((n) => n - (n % 24)); // multiple of 24 keeps msPerDay/24 integral
const intervalArb = fc.constantFrom(...INTERVALS);
const eventArb = fc.constantFrom<CheckInEvent>('CRON', 'CHECKIN', 'PING');
/** An event plus a time step (0..100 quarter-days). */
const stepArb = fc.record({ e: eventArb, steps: fc.integer({ min: 0, max: 100 }) });
const scheduleArb = fc.array(stepArb, { maxLength: 200 });

const fresh = (intervalDays: number): CheckInState => ({
  ownerId: 'o',
  state: 'ACTIVE',
  intervalDays,
  lastCheckinAt: 0,
  overdueAt: null,
  finalReminderAt: null,
  graceStartAt: null,
  releasedAt: null,
  lastPingAt: null,
});

type Timed = { e: CheckInEvent; at: number };
const toTimed = (sched: { e: CheckInEvent; steps: number }[], msPerDay: number): Timed[] => {
  let t = 0;
  return sched.map(({ e, steps }) => {
    t += (steps * msPerDay) / 4;
    return { e, at: t };
  });
};

/** Returns the time of the first RELEASED state, or null. */
function run(events: Timed[], intervalDays: number, msPerDay: number): number | null {
  let s = fresh(intervalDays);
  for (const { e, at } of events) {
    s = tick(s, e, at, msPerDay);
    if (s.state === 'RELEASED') return s.releasedAt;
  }
  return null;
}

describe('state machine properties', () => {
  // Feature: vault-checkin-release, Property 6: State machine never releases early
  it('Property 6: never releases before graceStartAt + interval', () => {
    fc.assert(
      fc.property(scheduleArb, intervalArb, msPerDayArb, (sched, intervalDays, msPerDay) => {
        let s = fresh(intervalDays);
        for (const { e, at } of toTimed(sched, msPerDay)) {
          const next = tick(s, e, at, msPerDay);
          if (next.state === 'RELEASED' && s.state !== 'RELEASED') {
            if (!(next.graceStartAt !== null && at >= next.graceStartAt + intervalDays * msPerDay)) return false;
          }
          s = next;
        }
        return true;
      }),
      { numRuns: 300 },
    );
  });

  // Feature: vault-checkin-release, Property 7: State machine transition rules
  it('Property 7: transition rules', () => {
    fc.assert(
      fc.property(scheduleArb, intervalArb, msPerDayArb, (sched, intervalDays, msPerDay) => {
        let s = fresh(intervalDays);
        for (const { e, at } of toTimed(sched, msPerDay)) {
          const before = s;
          const next = tick(s, e, at, msPerDay);
          const bi = ORDER.indexOf(before.state);
          const ni = ORDER.indexOf(next.state);
          if (before.state === 'RELEASED' && next !== before && next.state !== 'RELEASED') return false; // (d)
          if (before.state === 'RELEASED' && JSON.stringify(next) !== JSON.stringify(before)) return false; // (d)
          if (e === 'CRON' && !(ni === bi || ni === bi + 1)) return false; // (a)
          if (e === 'CHECKIN' && before.state !== 'RELEASED' && next.state !== 'ACTIVE') return false; // (b)
          if (e === 'PING' && before.state === 'OVERDUE') {
            const recalculated = dueAt({ ...before, lastPingAt: at }, msPerDay);
            if ((next.state === 'ACTIVE') !== recalculated > at) return false; // (c)
          } else if (e === 'PING' && before.state !== 'RELEASED' && next.state !== before.state) {
            return false; // (c) other states unchanged
          }
          s = next;
        }
        return true;
      }),
      { numRuns: 300 },
    );
  });

  // Feature: vault-checkin-release, Property 8: Check-in resets the machine and requires a full interval before re-entering OVERDUE
  it('Property 8: check-in resets and needs a full interval', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<StateMachineState>('OVERDUE', 'FINAL_REMINDER', 'GRACE'),
        intervalArb,
        msPerDayArb,
        fc.integer({ min: 1, max: 1000 }),
        (stateName, intervalDays, msPerDay, checkinAt) => {
          const interval = intervalDays * msPerDay;
          const start: CheckInState = {
            ...fresh(intervalDays),
            state: stateName,
            overdueAt: 1,
            finalReminderAt: stateName === 'OVERDUE' ? null : 2,
            graceStartAt: stateName === 'GRACE' ? 3 : null,
          };
          const afterCheckin = tick(start, 'CHECKIN', checkinAt, msPerDay);
          if (afterCheckin.state !== 'ACTIVE') return false;
          return tick(afterCheckin, 'CRON', checkinAt + interval - 1, msPerDay).state === 'ACTIVE';
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: vault-checkin-release, Property 9: Pings never trigger or hasten release
  it('Property 9: pings never trigger or hasten release', () => {
    fc.assert(
      fc.property(scheduleArb, intervalArb, msPerDayArb, (sched, intervalDays, msPerDay) => {
        const timed = toTimed(sched, msPerDay);
        const tPing = run(timed, intervalDays, msPerDay);
        if (tPing === null) return true;
        const tNoPing = run(timed.filter((x) => x.e !== 'PING'), intervalDays, msPerDay);
        // null >= number is evaluated numerically in JS, so assert reachability first.
        if (tNoPing === null) return false;
        return tPing >= tNoPing;
      }),
      { numRuns: 500 },
    );
  });

  // Feature: vault-checkin-release, Property 10: Passive extension is bounded
  it('Property 10: passive extension is bounded', () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { minLength: 50, maxLength: 200 }),
        intervalArb,
        msPerDayArb,
        fc.constantFrom(1, 2, 4),
        (pingFlags, intervalDays, msPerDay, perDay) => {
          const step = msPerDay / perDay;
          const interval = intervalDays * msPerDay;
          const cap = 3 * interval;
          let s = fresh(intervalDays);
          let firstOverdueAt: number | null = null;
          for (let at = 0, i = 0; at <= cap + 2 * step; at += step, i++) {
            if (pingFlags[i % pingFlags.length]) s = tick(s, 'PING', at, msPerDay);
            s = tick(s, 'CRON', at, msPerDay);
            if (s.state !== 'ACTIVE' && firstOverdueAt === null) firstOverdueAt = at;
          }
          return firstOverdueAt !== null && firstOverdueAt <= cap + step;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('ping ignore window scales with demo mode (msPerDay / 24)', async () => {
    const { pingIgnoreWindowMs } = await import('../../src/shared/stateMachine');
    expect(pingIgnoreWindowMs(86_400_000)).toBe(3_600_000);
    expect(pingIgnoreWindowMs(1_000)).toBeCloseTo(41.67, 1);
  });
});
