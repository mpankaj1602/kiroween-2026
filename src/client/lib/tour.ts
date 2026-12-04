import type { CheckinInfo } from '../api';
import type { GuideFlags } from './guideProgress';

/**
 * The demo tour (spec 5), as pure functions of the stored position, the guide flags, the check-in state and the
 * route. The views only read `tourView` and send events; every rule about where the tour is lives here.
 */
export const BEATS = [
  'welcome',
  'checkin',
  'reward',
  'unlock',
  'rehearse',
  'gaps',
  'clock',
  'watch',
  'released',
  'shares',
  'keeper',
  'otherTab',
  'done',
] as const;
export type Beat = (typeof BEATS)[number];
export type Chapter = 1 | 2 | 3 | 4;

const CHAPTER: Record<Beat, Chapter | null> = {
  welcome: null,
  checkin: 1,
  reward: 1,
  unlock: 2,
  rehearse: 2,
  gaps: 2,
  clock: 3,
  watch: 3,
  released: 4,
  shares: 4,
  keeper: 4,
  otherTab: 4,
  done: null,
};

/** "Step N of 4" for a beat; the welcome and done cards have none. */
export function chapterOf(beat: Beat): Chapter | null {
  return CHAPTER[beat];
}

export function beatIndex(beat: Beat): number {
  return BEATS.indexOf(beat);
}

/** What `localStorage` holds per demo owner. `copied` holds keeper addresses only, never a share. */
export interface TourStore {
  beat: Beat;
  ended: 'skipped' | 'finished' | null;
  /** The done card was closed, so the launcher shows. */
  closed: boolean;
  copied: string[];
}

export const NEW_TOUR: TourStore = { beat: 'welcome', ended: null, closed: false, copied: [] };

export function tourKey(ownerId: string): string {
  return `tour:${ownerId}`;
}

/** What the owner tab knows right now. */
export interface TourFacts {
  /** A throwaway demo account: the tour runs for nobody else. */
  demo: boolean;
  state: CheckinInfo['state'] | null;
  flags: GuideFlags;
  unlocked: boolean;
  clockRunning: boolean;
  hasReport: boolean;
  route: string;
}

export type TourEvent =
  | { type: 'start' }
  | { type: 'next' }
  | { type: 'skip' }
  | { type: 'finish' }
  | { type: 'close' }
  | { type: 'resume' }
  | { type: 'copied'; keeper: string };

/** Beats that move on a press of the bubble's "Next". */
const NEXT_BEATS: ReadonlySet<Beat> = new Set<Beat>(['reward', 'gaps', 'shares']);

const later = (a: Beat, b: Beat): Beat => (beatIndex(a) >= beatIndex(b) ? a : b);
const after = (b: Beat): Beat => BEATS[Math.min(beatIndex(b) + 1, BEATS.length - 1)];

/** The clock is running, or has already moved the vault on. */
function clockHasRun(f: TourFacts): boolean {
  return f.clockRunning || f.state === 'OVERDUE' || f.state === 'FINAL_REMINDER' || f.state === 'GRACE' || f.state === 'RELEASED';
}

/**
 * The earliest beat the check-in state still allows. Once released, the tour is in step 4. Once the clock runs,
 * the release is about 20 seconds away, so the tour goes to the watch.
 */
export function floorBeat(f: TourFacts): Beat {
  if (f.state === 'RELEASED') return 'released';
  if (clockHasRun(f)) return 'watch';
  return 'checkin';
}

/** Has what this beat asks for already happened? Beats that wait for a press of their own never pass by facts. */
function passed(b: Beat, s: TourStore, f: TourFacts): boolean {
  const drilled = f.hasReport || f.flags.drilled;
  const copiedTwo = s.copied.length >= 2;
  switch (b) {
    case 'checkin':
      return f.flags.checkedIn;
    case 'reward':
      return f.unlocked || drilled || clockHasRun(f);
    case 'unlock':
      return f.unlocked || drilled;
    case 'rehearse':
      return drilled;
    case 'gaps':
    case 'clock':
      return clockHasRun(f);
    case 'watch':
      return f.state === 'RELEASED';
    case 'released':
      return f.route === '/outbox' || copiedTwo || f.flags.openedLink;
    case 'shares':
      return copiedTwo || f.flags.openedLink;
    case 'keeper':
      return f.flags.openedLink;
    default:
      return false;
  }
}

/**
 * Move the tour forward to the first beat that has not happened yet, never back. Nothing moves while the tour
 * is at the welcome card, has ended, or for an account that is not a demo.
 */
export function advance(s: TourStore, f: TourFacts): TourStore {
  if (!f.demo || s.ended !== null || s.beat === 'welcome' || s.beat === 'done') return s;
  let b = later(s.beat, floorBeat(f));
  while (passed(b, s, f)) b = after(b);
  return b === s.beat ? s : { ...s, beat: b };
}

/** A press in the tour, or a share copied in the outbox. */
export function applyEvent(s: TourStore, e: TourEvent, f: TourFacts): TourStore {
  if (!f.demo) return s;
  switch (e.type) {
    case 'start':
      return s.beat === 'welcome' && s.ended === null ? advance({ ...s, beat: 'checkin' }, f) : s;
    case 'next':
      return s.ended === null && NEXT_BEATS.has(s.beat) ? advance({ ...s, beat: after(s.beat) }, f) : s;
    case 'skip':
      return s.ended === null ? { ...s, ended: 'skipped' } : s;
    case 'finish':
      return s.ended === null ? { ...s, beat: 'done', ended: 'finished', closed: false } : s;
    case 'close':
      return s.ended === 'finished' && !s.closed ? { ...s, closed: true } : s;
    case 'resume':
      // A finished tour stays finished: only a fresh demo starts it again.
      if (s.ended !== 'skipped' || s.beat === 'done') return s;
      return advance({ ...s, ended: null, beat: later(s.beat, 'checkin') }, f);
    case 'copied':
      return s.copied.includes(e.keeper) ? s : advance({ ...s, copied: [...s.copied, e.keeper] }, f);
  }
}

/** The tour starts on the first Home load of a demo account; until then there is no store. */
export function initialStore(stored: TourStore | null, f: Pick<TourFacts, 'demo' | 'route'>): TourStore | null {
  if (stored) return stored;
  return f.demo && f.route === '/' ? NEW_TOUR : null;
}

export type TourView =
  | { kind: 'none' }
  | { kind: 'launcher'; released: boolean; canContinue: boolean }
  | { kind: 'welcome' }
  | { kind: 'done' }
  /** `show` is the beat whose bubble to draw: a beat that needs the vault unlocked or the clock running shows that step first. */
  | { kind: 'beat'; beat: Beat; show: Beat; chapter: Chapter };

export function tourView(s: TourStore | null, f: TourFacts): TourView {
  if (!f.demo || !s) return { kind: 'none' };
  if (s.ended === 'skipped' || (s.ended === 'finished' && s.closed)) {
    return { kind: 'launcher', released: f.state === 'RELEASED', canContinue: s.ended === 'skipped' && s.beat !== 'done' };
  }
  if (s.ended === 'finished' || s.beat === 'done') return { kind: 'done' };
  if (s.beat === 'welcome') return { kind: 'welcome' };
  let show: Beat = s.beat;
  if (s.beat === 'rehearse' && !f.unlocked) show = 'unlock';
  if (s.beat === 'watch' && !f.clockRunning && f.state !== 'RELEASED') show = 'clock';
  return { kind: 'beat', beat: s.beat, show, chapter: chapterOf(s.beat)! };
}

/**
 * Which `watch` text to show. The day readout reaches the due day up to one clock tick (2 s) before the server
 * moves the state to OVERDUE, so from the due day on an ACTIVE state already reads as overdue: never "Day 7.
 * Nothing happens until Day 7.".
 */
export function watchPhase(state: CheckinInfo['state'] | null, today: number, dueDay: number | null): 'quiet' | 'overdue' | 'final' | 'grace' {
  if (state === 'FINAL_REMINDER') return 'final';
  if (state === 'GRACE') return 'grace';
  if (state === 'OVERDUE' || (state === 'ACTIVE' && dueDay !== null && today >= dueDay)) return 'overdue';
  return 'quiet';
}

/** The release portal opened the vault: the owner tab moves to the done card. A skipped tour stays skipped. */
export function finishFromPortal(s: TourStore | null): TourStore | null {
  return s && s.ended === null ? { ...s, beat: 'done', ended: 'finished', closed: false } : s;
}

/** A stored tour, or null for anything this version did not write. */
export function parseStore(raw: string | null): TourStore | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<TourStore>;
    if (!v || typeof v !== 'object' || !BEATS.includes(v.beat as Beat)) return null;
    const ended = v.ended === 'skipped' || v.ended === 'finished' ? v.ended : null;
    const copied = Array.isArray(v.copied) ? v.copied.filter((x): x is string => typeof x === 'string') : [];
    return { beat: v.beat as Beat, ended, closed: v.closed === true, copied };
  } catch {
    return null;
  }
}
