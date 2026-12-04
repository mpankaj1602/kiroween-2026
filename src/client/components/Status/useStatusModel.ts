import type { CheckinInfo } from '../../api';
import { COPY } from '../../copy';
import { candleView, type CandleView } from '../../lib/candle';
import { formatEventDate, formatShortDate } from '../../lib/format';
import { currentDay, daysLeft, schedule, type Boundary, type Schedule } from '../../lib/schedule';
import { useOwner } from '../../owner/OwnerProvider';
import type { IconName } from '../Frame/Icon';

export const STATE_TONE: Record<CheckinInfo['state'], { colour: string; text: string; icon: IconName }> = {
  ACTIVE: { colour: '#7FD1C7', text: 'text-jade', icon: 'checkCircle' },
  OVERDUE: { colour: '#F2A31B', text: 'text-marigold', icon: 'bell' },
  FINAL_REMINDER: { colour: '#FF9A7A', text: 'text-coral', icon: 'bell' },
  GRACE: { colour: '#FF9A7A', text: 'text-coral', icon: 'hourglass' },
  RELEASED: { colour: '#C7B8A4', text: 'text-bone-muted', icon: 'keepers' },
};

export interface StatusModel {
  c: CheckinInfo;
  label: string;
  tone: (typeof STATE_TONE)[CheckinInfo['state']];
  s: Schedule;
  /** Nominal day now (demo: the clock readout). */
  day: number;
  candle: CandleView;
  /** The one-line description next to the candle. */
  description: string;
  /** A shorter line for the phone dock. */
  shortLine: string;
  /** The dated events still to come, for OVERDUE to GRACE. */
  events: { label: string; text: string }[];
  daysLeft: { left: number; total: number } | null;
  warning: boolean;
  /** "Day 7" in the demo, else "Sun 3 Jan, 08:12". */
  when: (b: Boundary) => string;
  /** "Day 7" in the demo, else "Tue 5 Jan". */
  whenShort: (b: Boundary) => string;
  keeperCount: number;
}

/** Everything the rail, the dock and Home say about the check-in state, from one place. */
export function useStatusModel(): StatusModel | null {
  const { me, now, readout, clock, contacts } = useOwner();
  const c = me.checkin;
  if (!c) return null;
  const s = schedule(c, me.msPerDay);
  const demo = me.demoMode;
  const day = demo && readout ? readout.day : currentDay(c, me.msPerDay, now);
  const when = (b: Boundary) => (demo ? COPY.status.dayLabel(Math.round(b.day)) : formatEventDate(b.at));
  const whenShort = (b: Boundary) => (demo ? COPY.status.dayLabel(Math.round(b.day)) : formatShortDate(b.at));
  const inDays = (b: Boundary) => COPY.status.inDays(Math.ceil(b.day - day - 1e-9));
  const keeperCount = contacts.contacts?.length ?? 0;

  let description: string;
  let shortLine: string;
  let events: { label: string; text: string }[] = [];
  switch (c.state) {
    case 'ACTIVE':
      description = demo ? COPY.status.nextDueDay(Math.round(s.due.day)) : COPY.status.nextDue(when(s.due));
      shortLine = description;
      break;
    case 'OVERDUE':
      description = COPY.checkin.warning.OVERDUE;
      shortLine = COPY.status.finalSoon(inDays(s.final));
      events = [
        { label: whenShort(s.final), text: COPY.status.finalSoon(inDays(s.final)) },
        { label: whenShort(s.release), text: COPY.status.releaseSoon(inDays(s.release)) },
      ];
      break;
    case 'FINAL_REMINDER':
      description = COPY.checkin.warning.FINAL_REMINDER;
      shortLine = COPY.status.graceSoon(inDays(s.grace));
      events = [
        { label: whenShort(s.grace), text: COPY.status.graceSoon(inDays(s.grace)) },
        { label: whenShort(s.release), text: COPY.status.releaseSoon(inDays(s.release)) },
      ];
      break;
    case 'GRACE':
      description = COPY.status.graceLine(when(s.release));
      shortLine = description;
      events = [{ label: whenShort(s.release), text: COPY.status.releaseSoon(inDays(s.release)) }];
      break;
    case 'RELEASED':
      description = COPY.status.released(when(s.release), keeperCount);
      shortLine = COPY.status.releasedShort(when(s.release));
      break;
  }
  return {
    c,
    label: COPY.checkin.stateLabels[c.state],
    tone: STATE_TONE[c.state],
    s,
    day,
    candle: candleView(c, now, { demoMode: demo, running: clock.running }),
    description,
    shortLine,
    events,
    daysLeft: c.state === 'ACTIVE' ? daysLeft(c, now, me.msPerDay) : null,
    warning: c.state === 'OVERDUE' || c.state === 'FINAL_REMINDER' || c.state === 'GRACE',
    when,
    whenShort,
    keeperCount,
  };
}
