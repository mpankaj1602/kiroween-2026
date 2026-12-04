import type { CheckinInfo } from '../api';

/** What the demo visitor has done or seen with this demo account. Every flag only ever goes from false to true. */
export interface GuideFlags {
  checkedIn: boolean;
  drilled: boolean;
  overdue: boolean;
  final: boolean;
  grace: boolean;
  released: boolean;
  openedLink: boolean;
}

export type GuideFlag = keyof GuideFlags;

export const NO_PROGRESS: GuideFlags = {
  checkedIn: false,
  drilled: false,
  overdue: false,
  final: false,
  grace: false,
  released: false,
  openedLink: false,
};

const REACHED: Record<CheckinInfo['state'], GuideFlag[]> = {
  ACTIVE: [],
  OVERDUE: ['overdue'],
  FINAL_REMINDER: ['overdue', 'final'],
  GRACE: ['overdue', 'final', 'grace'],
  RELEASED: ['overdue', 'final', 'grace', 'released'],
};

/**
 * Merge what was just observed into the progress so far. Reaching a state ticks it and every state before it.
 * Nothing unticks: a check-in that sends the vault back to ACTIVE leaves Overdue ticked.
 */
export function observe(prev: GuideFlags, state: CheckinInfo['state'] | null, done: GuideFlag[] = []): GuideFlags {
  const next = { ...prev };
  for (const f of state ? REACHED[state] : []) next[f] = true;
  for (const f of done) next[f] = true;
  return next;
}

/** Which of the three steps are done: check in, rehearse, see the release (a keeper's link opened). */
export function stepsDone(p: GuideFlags): [boolean, boolean, boolean] {
  return [p.checkedIn, p.drilled, p.openedLink];
}

/** The current step, 1 to 3: the first one not done. Null once all three are done. */
export function currentStep(p: GuideFlags): 1 | 2 | 3 | null {
  const i = stepsDone(p).indexOf(false);
  return i === -1 ? null : ((i + 1) as 1 | 2 | 3);
}
