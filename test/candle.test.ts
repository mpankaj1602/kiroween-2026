import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { candleFraction, candleMode, candleView } from '../src/client/lib/candle';

describe('candleFraction', () => {
  it('is full at check-in, half at the midpoint and empty at the due time', () => {
    expect(candleFraction(1000, 0, 0)).toBe(1);
    expect(candleFraction(1000, 0, 500)).toBe(0.5);
    expect(candleFraction(1000, 0, 1000)).toBe(0);
  });

  it('is 0 past the due time and for a zero or negative span', () => {
    expect(candleFraction(1000, 0, 5000)).toBe(0);
    expect(candleFraction(1000, 1000, 1000)).toBe(0);
    expect(candleFraction(500, 1000, 700)).toBe(0);
  });

  it('burns out in about 7 seconds for the 7-day demo interval at 1 day = 1 second', () => {
    const msPerDay = 1000;
    const start = 1_000_000;
    const due = start + 7 * msPerDay;
    expect(candleFraction(due, start, start)).toBe(1);
    expect(candleFraction(due, start, start + 3500)).toBeCloseTo(0.5, 5);
    expect(candleFraction(due, start, start + 7000)).toBe(0);
  });

  it('stays within 0 and 1 and never rises as time passes (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.integer({ min: 0, max: 2_000_000 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        (last, span, now, later) => {
          const due = last + span;
          const a = candleFraction(due, last, now);
          const b = candleFraction(due, last, now + later);
          return a >= 0 && a <= 1 && b >= 0 && b <= 1 && b <= a;
        },
      ),
    );
  });
});

describe('candleMode', () => {
  it('maps each check-in state', () => {
    expect(candleMode('ACTIVE')).toBe('burning');
    expect(candleMode('OVERDUE')).toBe('unsteady');
    expect(candleMode('FINAL_REMINDER')).toBe('unsteady');
    expect(candleMode('GRACE')).toBe('steady-low');
    expect(candleMode('RELEASED')).toBe('out');
  });
});

describe('candleView', () => {
  const active = { state: 'ACTIVE' as const, dueAt: 7000, lastCheckinAt: 0 };

  it('shows a full, paused candle while a demo clock is paused, even long after the due time', () => {
    expect(candleView(active, 60_000, { demoMode: true, running: false })).toEqual({ fraction: 1, mode: 'burning', paused: true });
  });

  it('burns down once the demo clock is running', () => {
    const v = candleView(active, 3500, { demoMode: true, running: true });
    expect(v.paused).toBe(false);
    expect(v.fraction).toBeCloseTo(0.5, 5);
  });

  it('never pauses outside demo mode', () => {
    expect(candleView(active, 3500, { demoMode: false, running: false }).paused).toBe(false);
  });

  it('shows the real state when the demo clock is paused but the state has moved on', () => {
    const overdue = { ...active, state: 'OVERDUE' as const };
    const v = candleView(overdue, 9000, { demoMode: true, running: false });
    expect(v.paused).toBe(false);
    expect(v.mode).toBe('unsteady');
  });

  it('uses short fixed heights after ACTIVE and a nearly spent candle at RELEASED', () => {
    const run = { demoMode: true, running: true };
    expect(candleView({ ...active, state: 'OVERDUE' }, 9000, run).fraction).toBe(0.15);
    expect(candleView({ ...active, state: 'GRACE' }, 9000, run).fraction).toBe(0.1);
    const out = candleView({ ...active, state: 'RELEASED' }, 9000, run);
    expect(out.mode).toBe('out');
    expect(out.fraction).toBe(0.05);
  });
});
