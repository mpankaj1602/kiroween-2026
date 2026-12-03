import type { CheckinInfo } from '../api';

export type CandleMode = 'burning' | 'unsteady' | 'steady-low' | 'out';

/** Share of the check-in interval that remains, from 1 (just checked in) to 0 (due). The only place the candle reads the clock. */
export function candleFraction(dueAt: number, lastCheckinAt: number, now: number): number {
  const span = dueAt - lastCheckinAt;
  if (!(span > 0)) return 0;
  return Math.min(1, Math.max(0, (dueAt - now) / span));
}

/** Fixed wax heights for the states where time no longer counts down. */
const FIXED_HEIGHT: Record<CheckinInfo['state'], number | null> = {
  ACTIVE: null,
  OVERDUE: 0.15,
  FINAL_REMINDER: 0.15,
  GRACE: 0.1,
  RELEASED: 0.05,
};

export function candleMode(state: CheckinInfo['state']): CandleMode {
  switch (state) {
    case 'ACTIVE':
      return 'burning';
    case 'OVERDUE':
    case 'FINAL_REMINDER':
      return 'unsteady';
    case 'GRACE':
      return 'steady-low';
    case 'RELEASED':
      return 'out';
  }
}

export interface CandleView {
  fraction: number;
  mode: CandleMode;
  /** True while a demo clock is paused: the banner shows a full candle and the paused label. */
  paused: boolean;
}

/**
 * What the candle should show. While a demo account's clock is paused (and nothing has moved past ACTIVE),
 * the candle stays full so it does not burn out before the visitor starts the clock.
 */
export function candleView(
  c: Pick<CheckinInfo, 'state' | 'dueAt' | 'lastCheckinAt'>,
  now: number,
  demo: { demoMode: boolean; running: boolean },
): CandleView {
  if (demo.demoMode && !demo.running && c.state === 'ACTIVE') return { fraction: 1, mode: 'burning', paused: true };
  const fixed = FIXED_HEIGHT[c.state];
  return {
    fraction: fixed ?? candleFraction(c.dueAt, c.lastCheckinAt, now),
    mode: candleMode(c.state),
    paused: false,
  };
}
