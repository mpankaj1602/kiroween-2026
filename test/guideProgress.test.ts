import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { currentStep, NO_PROGRESS, observe, stepsDone, type GuideFlag, type GuideFlags } from '../src/client/lib/guideProgress';

const STATES = ['ACTIVE', 'OVERDUE', 'FINAL_REMINDER', 'GRACE', 'RELEASED'] as const;
const FLAGS: GuideFlag[] = ['checkedIn', 'drilled', 'overdue', 'final', 'grace', 'released', 'openedLink'];

describe('guide progress', () => {
  it('starts at step 1 with nothing ticked', () => {
    expect(currentStep(NO_PROGRESS)).toBe(1);
    expect(stepsDone(NO_PROGRESS)).toEqual([false, false, false]);
  });

  it('ticks a state and every state before it', () => {
    const p = observe(NO_PROGRESS, 'GRACE');
    expect([p.overdue, p.final, p.grace, p.released]).toEqual([true, true, true, false]);
  });

  it('keeps Overdue ticked after a check-in sends the vault back to ACTIVE', () => {
    const p = observe(observe(NO_PROGRESS, 'OVERDUE'), 'ACTIVE', ['checkedIn']);
    expect(p.overdue).toBe(true);
    expect(p.checkedIn).toBe(true);
  });

  it('allows the steps in any order: the current step is the first one not done', () => {
    expect(currentStep(observe(NO_PROGRESS, null, ['drilled']))).toBe(1);
    expect(currentStep(observe(NO_PROGRESS, null, ['checkedIn']))).toBe(2);
    expect(currentStep(observe(NO_PROGRESS, null, ['checkedIn', 'drilled']))).toBe(3);
    expect(currentStep(observe(NO_PROGRESS, 'RELEASED', ['checkedIn', 'drilled', 'openedLink']))).toBeNull();
  });

  it('never unticks, whatever happens next (property)', () => {
    const event = fc.record({
      state: fc.option(fc.constantFrom(...STATES), { nil: null }),
      done: fc.subarray(FLAGS),
    });
    fc.assert(
      fc.property(fc.array(event, { maxLength: 30 }), (events) => {
        let p: GuideFlags = NO_PROGRESS;
        for (const e of events) {
          const next = observe(p, e.state, e.done);
          for (const f of FLAGS) if (p[f]) expect(next[f]).toBe(true);
          p = next;
        }
      }),
    );
  });
});
