import type { CheckinInfo } from '../api';
import { currentDay, phaseStartDay, schedule } from './schedule';

type ReadoutInput = Pick<
  CheckinInfo,
  'state' | 'lastCheckinAt' | 'dueAt' | 'intervalDays' | 'overdueAt' | 'finalReminderAt' | 'graceStartAt' | 'releasedAt'
>;

export interface Readout {
  /** The whole day shown as "Day N". */
  day: number;
  /** "of T": the nominal days from the last check-in to the release. */
  total: number;
  /** What the readout was computed for: a new state or a new check-in starts a new phase. */
  key: string;
}

function phaseKey(c: ReadoutInput): string {
  return `${c.state}:${c.lastCheckinAt}`;
}

/**
 * The demo clock's "Day N of T". While the clock runs, it follows `currentDay`. While it is paused, it holds the
 * last value it showed, because real time keeps passing but the server state does not move. After a state change
 * or a new check-in (Advance clock, Check in now), a paused readout shows the start day of the new phase.
 * Pass the previous result back in as `last`.
 */
export function clockReadout(c: ReadoutInput, msPerDay: number, now: number, running: boolean, last: Readout | null): Readout {
  const s = schedule(c, msPerDay);
  const total = Math.round(s.totalDays);
  const key = phaseKey(c);
  if (running) return { day: Math.floor(currentDay(c, msPerDay, now) + 1e-9), total, key };
  if (last && last.key === key) return { ...last, total };
  return { day: Math.floor(phaseStartDay(c.state, s) + 1e-9), total, key };
}
