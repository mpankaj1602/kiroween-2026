import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { isMilestone, marigoldMarks, MAX_MARKS } from '../src/client/lib/marigolds';

describe('marigoldMarks', () => {
  it('draws one mark per check-in up to 12', () => {
    expect(marigoldMarks(0)).toEqual({ marks: [], extra: 0 });
    expect(marigoldMarks(2).marks.map((m) => m.ordinal)).toEqual([1, 2]);
    expect(marigoldMarks(12)).toMatchObject({ extra: 0 });
    expect(marigoldMarks(12).marks).toHaveLength(12);
  });

  it('shows the latest 12 and counts the rest as extra', () => {
    const r = marigoldMarks(25);
    expect(r.extra).toBe(13);
    expect(r.marks.map((m) => m.ordinal)).toEqual([14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25]);
    expect(r.marks.filter((m) => m.milestone).map((m) => m.ordinal)).toEqual([20]);
  });

  it('treats bad counts as zero', () => {
    expect(marigoldMarks(-3)).toEqual({ marks: [], extra: 0 });
    expect(marigoldMarks(Number.NaN)).toEqual({ marks: [], extra: 0 });
    expect(marigoldMarks(2.9).marks).toHaveLength(2);
  });

  it('marks every 10th check-in as a milestone', () => {
    expect([1, 9, 10, 11, 20, 30, 0].map(isMilestone)).toEqual([false, false, true, false, true, true, false]);
  });

  it('always accounts for every check-in, newest last (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000 }), (n) => {
        const { marks, extra } = marigoldMarks(n);
        expect(marks.length).toBe(Math.min(n, MAX_MARKS));
        expect(marks.length + extra).toBe(n);
        if (n > 0) expect(marks[marks.length - 1].ordinal).toBe(n);
        marks.forEach((m, i) => {
          if (i > 0) expect(m.ordinal).toBe(marks[i - 1].ordinal + 1);
          expect(m.milestone).toBe(m.ordinal % 10 === 0);
        });
      }),
    );
  });
});
