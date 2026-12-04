import { describe, expect, it } from 'vitest';
import type { CheckinInfo } from '../src/client/api';
import { clockReadout } from '../src/client/lib/clockReadout';

const MS = 1000; // demo: 1 day = 1 second
const T0 = 1_800_000_000_000;

function demo(over: Partial<CheckinInfo> = {}): CheckinInfo {
  return {
    state: 'ACTIVE',
    intervalDays: 7,
    lastCheckinAt: T0,
    lastPingAt: null,
    overdueAt: null,
    finalReminderAt: null,
    graceStartAt: null,
    releasedAt: null,
    dueAt: T0 + 7 * MS,
    capAt: T0 + 21 * MS,
    checkinCount: 0,
    ...over,
  };
}

describe('clockReadout', () => {
  it('shows Day 0 of 18 on a fresh, paused demo', () => {
    expect(clockReadout(demo(), MS, T0 + 30_000, false, null)).toMatchObject({ day: 0, total: 18 });
  });

  it('follows the clock while it runs, clamped to the current phase', () => {
    expect(clockReadout(demo(), MS, T0 + 4300, true, null).day).toBe(4);
    expect(clockReadout(demo(), MS, T0 + 9900, true, null).day).toBe(7);
    const c = demo({ state: 'FINAL_REMINDER', overdueAt: T0 + 7400, finalReminderAt: T0 + 9600 });
    expect(clockReadout(c, MS, T0 + 10_700, true, null).day).toBe(10);
  });

  it('holds its value while paused, however much real time passes', () => {
    const c = demo({ state: 'FINAL_REMINDER', overdueAt: T0 + 7400, finalReminderAt: T0 + 9600 });
    const running = clockReadout(c, MS, T0 + 10_700, true, null);
    expect(clockReadout(c, MS, T0 + 99_000, false, running).day).toBe(10);
  });

  it('shows the new phase start after a state change or a check-in while paused', () => {
    const c = demo({ state: 'FINAL_REMINDER', overdueAt: T0 + 7400, finalReminderAt: T0 + 9600 });
    const held = clockReadout(c, MS, T0 + 10_700, true, null);
    const advanced = { ...c, state: 'GRACE' as const, graceStartAt: T0 + 30_000 };
    expect(clockReadout(advanced, MS, T0 + 31_000, false, held).day).toBe(11);
    const checkedIn = demo({ lastCheckinAt: T0 + 40_000, dueAt: T0 + 47_000 });
    expect(clockReadout(checkedIn, MS, T0 + 45_000, false, held).day).toBe(0);
  });

  it('reads the release day once released', () => {
    const c = demo({ state: 'RELEASED', overdueAt: T0 + 7000, finalReminderAt: T0 + 9000, graceStartAt: T0 + 11_000, releasedAt: T0 + 18_500 });
    expect(clockReadout(c, MS, T0 + 60_000, false, null).day).toBe(18);
  });
});
