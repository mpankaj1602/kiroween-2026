import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { NO_PROGRESS, type GuideFlags } from '../src/client/lib/guideProgress';
import {
  advance,
  applyEvent,
  beatIndex,
  BEATS,
  chapterOf,
  finishFromPortal,
  initialStore,
  NEW_TOUR,
  parseStore,
  tourView,
  watchPhase,
  type Beat,
  type TourEvent,
  type TourFacts,
  type TourStore,
} from '../src/client/lib/tour';

const base: TourFacts = { demo: true, state: 'ACTIVE', flags: NO_PROGRESS, unlocked: false, clockRunning: false, hasReport: false, route: '/' };
const facts = (over: Partial<TourFacts> = {}, flags: Partial<GuideFlags> = {}): TourFacts => ({ ...base, ...over, flags: { ...NO_PROGRESS, ...flags } });
const at = (beat: Beat, over: Partial<TourStore> = {}): TourStore => ({ ...NEW_TOUR, beat, ...over });
const ev = (type: Exclude<TourEvent['type'], 'copied'>): TourEvent => ({ type }) as TourEvent;

describe('the tour, beat by beat', () => {
  it('starts on the first Home load of a demo account, and only there', () => {
    expect(initialStore(null, { demo: true, route: '/' })).toEqual(NEW_TOUR);
    expect(initialStore(null, { demo: true, route: '/vault' })).toBeNull();
    expect(initialStore(null, { demo: false, route: '/' })).toBeNull();
    expect(initialStore(at('gaps'), { demo: true, route: '/' })).toEqual(at('gaps'));
  });

  it('waits at the welcome card for "Start the tour"; "Explore on my own" ends it', () => {
    expect(tourView(NEW_TOUR, base)).toEqual({ kind: 'welcome' });
    expect(advance(NEW_TOUR, facts({}, { checkedIn: true }))).toBe(NEW_TOUR);
    expect(applyEvent(NEW_TOUR, ev('start'), base).beat).toBe('checkin');
    expect(applyEvent(NEW_TOUR, ev('skip'), base).ended).toBe('skipped');
  });

  it('step 1: the check-in moves to the reward, and Next moves to the unlock', () => {
    const s = advance(at('checkin'), facts({}, { checkedIn: true }));
    expect(s.beat).toBe('reward');
    expect(tourView(s, base)).toEqual({ kind: 'beat', beat: 'reward', show: 'reward', chapter: 1 });
    expect(applyEvent(s, ev('next'), facts({ route: '/vault/drill' }, { checkedIn: true })).beat).toBe('unlock');
  });

  it('step 2: unlocking, then the report, then Next', () => {
    const f = facts({ route: '/vault/drill' }, { checkedIn: true });
    expect(advance(at('unlock'), { ...f, unlocked: true }).beat).toBe('rehearse');
    expect(advance(at('rehearse'), { ...f, unlocked: true, hasReport: true }).beat).toBe('gaps');
    expect(advance(at('gaps'), { ...f, unlocked: true, hasReport: true }).beat).toBe('gaps');
    expect(applyEvent(at('gaps'), ev('next'), { ...f, route: '/' }).beat).toBe('clock');
  });

  it('step 3: the clock starts (from the bubble or the rail), then the release', () => {
    expect(advance(at('clock'), facts({ clockRunning: true })).beat).toBe('watch');
    expect(advance(at('watch'), facts({ clockRunning: true, state: 'GRACE' })).beat).toBe('watch');
    expect(advance(at('watch'), facts({ state: 'RELEASED' })).beat).toBe('released');
  });

  it('step 4: the outbox, two copied shares (or Next), the link, then the other tab', () => {
    const f = facts({ state: 'RELEASED', route: '/outbox' });
    expect(advance(at('released'), f).beat).toBe('shares');
    const one = applyEvent(at('shares'), { type: 'copied', keeper: 'keeper-one@demo.invalid' }, f);
    expect(one.beat).toBe('shares');
    expect(applyEvent(one, { type: 'copied', keeper: 'keeper-one@demo.invalid' }, f).beat).toBe('shares');
    expect(applyEvent(one, { type: 'copied', keeper: 'keeper-two@demo.invalid' }, f).beat).toBe('keeper');
    expect(applyEvent(at('shares'), ev('next'), f).beat).toBe('keeper');
    expect(advance(at('keeper'), facts({ state: 'RELEASED', route: '/outbox' }, { openedLink: true })).beat).toBe('otherTab');
    expect(applyEvent(at('otherTab'), ev('finish'), f)).toMatchObject({ beat: 'done', ended: 'finished' });
  });

  it('the portal finishes an active tour, but leaves a skipped one alone', () => {
    expect(finishFromPortal(at('otherTab'))).toMatchObject({ beat: 'done', ended: 'finished', closed: false });
    expect(finishFromPortal(at('keeper', { ended: 'skipped' }))).toMatchObject({ beat: 'keeper', ended: 'skipped' });
    expect(finishFromPortal(null)).toBeNull();
  });

  it('the done card closes to the launcher', () => {
    const done = applyEvent(at('otherTab'), ev('finish'), base);
    expect(tourView(done, base)).toEqual({ kind: 'done' });
    expect(tourView(applyEvent(done, ev('close'), base), facts({ state: 'RELEASED' }))).toEqual({ kind: 'launcher', released: true, canContinue: false });
  });

  it('jumps to the first beat the state still allows', () => {
    // The clock ran out during a reload while the tour was still in step 2.
    expect(advance(at('rehearse'), facts({ state: 'RELEASED' })).beat).toBe('released');
    expect(advance(at('reward'), facts({ state: 'FINAL_REMINDER' }, { checkedIn: true })).beat).toBe('watch');
    // The visitor checked in and drilled on their own before the tour got there.
    expect(advance(at('checkin'), facts({ unlocked: true, hasReport: true }, { checkedIn: true, drilled: true })).beat).toBe('gaps');
  });

  it('after a reload, a beat that needs the vault unlocked or the clock running shows that step first', () => {
    expect(tourView(at('rehearse'), base)).toMatchObject({ beat: 'rehearse', show: 'unlock', chapter: 2 });
    expect(tourView(at('watch'), facts({ state: 'OVERDUE' }))).toMatchObject({ beat: 'watch', show: 'clock', chapter: 3 });
    expect(tourView(at('watch'), facts({ state: 'OVERDUE', clockRunning: true }))).toMatchObject({ show: 'watch' });
  });

  it('"Take the tour" resumes a skipped tour at the first beat the state allows', () => {
    const skipped = at('welcome', { ended: 'skipped' });
    expect(tourView(skipped, base)).toEqual({ kind: 'launcher', released: false, canContinue: true });
    expect(applyEvent(skipped, ev('resume'), facts({ unlocked: true }, { checkedIn: true })).beat).toBe('rehearse');
    expect(applyEvent(at('gaps', { ended: 'skipped' }), ev('resume'), facts({ state: 'RELEASED' }))).toMatchObject({ ended: null, beat: 'released' });
  });

  it('the watch reads overdue from the due day on, even before the state catches up', () => {
    expect(watchPhase('ACTIVE', 6, 7)).toBe('quiet');
    expect(watchPhase('ACTIVE', 7, 7)).toBe('overdue');
    expect(watchPhase('OVERDUE', 7, 7)).toBe('overdue');
    expect(watchPhase('FINAL_REMINDER', 9, 7)).toBe('final');
    expect(watchPhase('GRACE', 11, 7)).toBe('grace');
    // No schedule yet: stay quiet rather than guess.
    expect(watchPhase('ACTIVE', 0, null)).toBe('quiet');
  });

  it('labels the chapters "Step N of 4"', () => {
    expect(BEATS.map(chapterOf)).toEqual([null, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 4, null]);
  });

  it('reads back only what it wrote', () => {
    expect(parseStore(JSON.stringify(at('keeper', { copied: ['a@b'] })))).toEqual(at('keeper', { copied: ['a@b'] }));
    expect(parseStore('{"beat":"nowhere"}')).toBeNull();
    expect(parseStore('not json')).toBeNull();
    expect(parseStore(null)).toBeNull();
  });
});

// Properties

const STATES = ['ACTIVE', 'OVERDUE', 'FINAL_REMINDER', 'GRACE', 'RELEASED'] as const;
const ROUTES = ['/', '/vault', '/vault/drill', '/outbox', '/keepers', '/settings'];
const flagsArb = fc.record({
  checkedIn: fc.boolean(),
  drilled: fc.boolean(),
  overdue: fc.boolean(),
  final: fc.boolean(),
  grace: fc.boolean(),
  released: fc.boolean(),
  openedLink: fc.boolean(),
});
const factsArb = (demo: boolean) =>
  fc.record({
    demo: fc.constant(demo),
    state: fc.option(fc.constantFrom(...STATES), { nil: null }),
    flags: flagsArb,
    unlocked: fc.boolean(),
    clockRunning: fc.boolean(),
    hasReport: fc.boolean(),
    route: fc.constantFrom(...ROUTES),
  });
const eventArb: fc.Arbitrary<TourEvent> = fc.oneof(
  fc.constantFrom<TourEvent>({ type: 'start' }, { type: 'next' }, { type: 'skip' }, { type: 'finish' }, { type: 'close' }, { type: 'resume' }),
  fc.constantFrom('keeper-one@demo.invalid', 'keeper-two@demo.invalid', 'keeper-three@demo.invalid').map((keeper): TourEvent => ({ type: 'copied', keeper })),
);
const storeArb: fc.Arbitrary<TourStore> = fc.record({
  beat: fc.constantFrom(...BEATS),
  ended: fc.constantFrom(null, 'skipped' as const, 'finished' as const),
  closed: fc.boolean(),
  copied: fc.subarray(['keeper-one@demo.invalid', 'keeper-two@demo.invalid']),
});
/** One step of a session: new facts arrive (advance), or the visitor presses something (an event). */
const stepArb = fc.record({ facts: factsArb(true), event: fc.option(eventArb, { nil: null }) });
const run = (s: TourStore, step: { facts: TourFacts; event: TourEvent | null }) =>
  step.event ? applyEvent(s, step.event, step.facts) : advance(s, step.facts);

describe('tour properties', () => {
  it('never moves backwards without a fresh demo', () => {
    fc.assert(
      fc.property(storeArb, fc.array(stepArb, { maxLength: 40 }), (start, steps) => {
        let s = start;
        for (const step of steps) {
          const next = run(s, step);
          expect(beatIndex(next.beat)).toBeGreaterThanOrEqual(beatIndex(s.beat));
          s = next;
        }
      }),
    );
  });

  it('skip persists until the visitor chooses "Take the tour"', () => {
    const noResume = fc.record({ facts: factsArb(true), event: fc.option(eventArb.filter((e) => e.type !== 'resume'), { nil: null }) });
    fc.assert(
      fc.property(storeArb, fc.array(noResume, { maxLength: 40 }), (start, steps) => {
        let s = applyEvent({ ...start, ended: null }, { type: 'skip' }, base);
        const beat = s.beat;
        for (const step of steps) {
          s = run(s, step);
          expect(s.ended).toBe('skipped');
          expect(s.beat).toBe(beat);
        }
        expect(finishFromPortal(s)).toEqual(s);
      }),
    );
  });

  it('finish persists, whatever happens next', () => {
    fc.assert(
      fc.property(storeArb, fc.array(stepArb, { maxLength: 40 }), (start, steps) => {
        let s = applyEvent({ ...start, ended: null }, { type: 'finish' }, base);
        for (const step of steps) {
          s = run(s, step);
          expect(s.ended).toBe('finished');
          expect(s.beat).toBe('done');
        }
        expect(['done', 'launcher']).toContain(tourView(s, base).kind);
      }),
    );
  });

  it('a non-demo account always gets no tour and changes nothing', () => {
    fc.assert(
      fc.property(fc.option(storeArb, { nil: null }), factsArb(false), eventArb, (s, f, e) => {
        expect(tourView(s, f)).toEqual({ kind: 'none' });
        expect(initialStore(null, f)).toBeNull();
        if (s) {
          expect(advance(s, f)).toBe(s);
          expect(applyEvent(s, e, f)).toBe(s);
        }
      }),
    );
  });
});
