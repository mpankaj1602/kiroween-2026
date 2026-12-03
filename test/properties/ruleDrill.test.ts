import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ruleDrill } from '../../src/client/lib/ruleDrill';
import { BUCKET, ESTATE_TYPES } from '../../src/shared/entryTypes';

const rowArb = fc.record({
  entryType: fc.constantFrom(...ESTATE_TYPES, BUCKET),
  aiFlag: fc.boolean(),
});

describe('rule-based drill properties', () => {
  // Feature: legacy-rehearsal, Property 2: Rule_Drill is deterministic and complete
  it('Property 2: same output in any order, a gap for every missing type, bucket rows ignored', () => {
    fc.assert(
      fc.property(
        fc.array(rowArb, { maxLength: 40 }).chain((rows) => fc.tuple(fc.constant(rows), fc.shuffledSubarray(rows, { minLength: rows.length }))),
        ([rows, shuffled]) => {
          const out = ruleDrill(rows);
          expect(ruleDrill(shuffled)).toEqual(out);
          expect(ruleDrill(rows.filter((r) => r.entryType !== BUCKET))).toEqual(out);

          for (const t of ESTATE_TYPES) {
            const n = rows.filter((r) => r.entryType === t).length;
            const gapsForT = out.gaps.filter((g) => g.entryType === t).length;
            if (n === 0) expect(gapsForT).toBe(1);
            expect(gapsForT).toBeLessThanOrEqual(1);
          }
          const accounts = rows.filter((r) => r.entryType === 'account').length;
          if (accounts === 1) expect(out.gaps.some((g) => g.entryType === 'account')).toBe(true);

          const anyFlagged = rows.some((r) => r.entryType !== BUCKET && r.aiFlag);
          expect(out.note === null).toBe(anyFlagged);
          for (const d of ['day1', 'day3', 'day7', 'day30'] as const) expect(out.story[d].length).toBeGreaterThan(0);
        },
      ),
      { numRuns: 300 },
    );
  });
});
