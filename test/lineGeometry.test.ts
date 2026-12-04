import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { CheckinInfo } from '../src/client/api';
import { lineGeometry } from '../src/client/lib/lineGeometry';
import { schedule } from '../src/client/lib/schedule';

const T0 = 1_800_000_000_000;

function sched(intervalDays: number, msPerDay: number, extraDays = 0) {
  const c: CheckinInfo = {
    state: 'ACTIVE',
    intervalDays,
    lastCheckinAt: T0,
    lastPingAt: null,
    overdueAt: null,
    finalReminderAt: null,
    graceStartAt: null,
    releasedAt: null,
    dueAt: T0 + (intervalDays + extraDays) * msPerDay,
    capAt: T0 + 3 * intervalDays * msPerDay,
    checkinCount: 0,
  };
  return schedule(c, msPerDay);
}

describe('lineGeometry', () => {
  it('draws the 18-day demo to scale from x 112 to x 604, as in the design (27.33 px per day)', () => {
    const g = lineGeometry(sched(7, 1000), 112, 604);
    expect(g.breaks).toEqual([]);
    expect(g.x(0)).toBe(112);
    expect(g.x(7)).toBeCloseTo(303.33, 1);
    expect(g.x(9)).toBeCloseTo(358, 1);
    expect(g.x(11)).toBeCloseTo(412.67, 1);
    expect(g.x(18)).toBe(604);
    expect(g.notches).toHaveLength(19);
  });

  it('shortens a 90-day phase to 30 days and labels the break', () => {
    const g = lineGeometry(sched(90, 86_400_000), 0, 680);
    expect(g.breaks.map((b) => b.days)).toEqual([90, 90]);
    expect(g.segments.filter((s) => s.broken).map((s) => s.phase)).toEqual(['active', 'grace']);
    // 30 + 2 + 2 + 30 drawn days share the width.
    expect(g.segments[1].x1 - g.segments[1].x0).toBeCloseTo((2 / 64) * 680, 6);
  });

  it('is monotone, stays in bounds and keeps px per day equal on unbroken phases (property)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(7, 14, 30, 60, 90),
        fc.integer({ min: 0, max: 40 }),
        fc.array(fc.double({ min: -5, max: 300, noNaN: true }), { minLength: 2, maxLength: 20 }),
        (interval, extra, days) => {
          const s = sched(interval, 1000, extra);
          const g = lineGeometry(s, 10, 500);
          const sorted = [...days].sort((a, b) => a - b);
          const xs = sorted.map(g.x);
          xs.forEach((v, i) => {
            expect(v).toBeGreaterThanOrEqual(10);
            expect(v).toBeLessThanOrEqual(500);
            if (i > 0) expect(v).toBeGreaterThanOrEqual(xs[i - 1] - 1e-9);
          });
          const rates = g.segments.filter((seg) => !seg.broken && seg.toDay > seg.fromDay).map((seg) => (seg.x1 - seg.x0) / (seg.toDay - seg.fromDay));
          rates.forEach((r) => expect(r).toBeCloseTo(rates[0], 6));
          g.segments.forEach((seg) => expect(seg.broken).toBe(seg.toDay - seg.fromDay > 30));
          expect(g.breaks).toHaveLength(g.segments.filter((seg) => seg.broken).length);
        },
      ),
    );
  });
});
