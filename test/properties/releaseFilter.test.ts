import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { releasableRows } from '../../src/shared/releaseFilter';
import { BUCKET, ESTATE_TYPES } from '../../src/shared/entryTypes';

const rowArb = fc.record({
  id: fc.uuid(),
  entry_type: fc.constantFrom(...ESTATE_TYPES, BUCKET),
  ciphertext: fc.base64String(),
  ai_flag: fc.integer({ min: 0, max: 1 }),
});

describe('release filter properties', () => {
  // Feature: legacy-rehearsal, Property 4: Release filter drops every bucket row
  it('Property 4: no bucket row is ever released; estate rows pass unchanged and in order', () => {
    fc.assert(
      fc.property(fc.array(rowArb, { maxLength: 60 }), (rows) => {
        const out = releasableRows(rows);
        expect(out.some((r) => r.entry_type === BUCKET)).toBe(false);
        const expected = rows.filter((r) => r.entry_type !== BUCKET);
        expect(out.length).toBe(expected.length);
        out.forEach((r, i) => expect(r).toBe(expected[i])); // same objects, same order
      }),
      { numRuns: 200 },
    );
  });

  it('both release routes use the filter', () => {
    const src = readFileSync('src/worker/routes/release.ts', 'utf8');
    expect(src).toContain("from '../../shared/releaseFilter'");
    expect(src).toContain('entryCount: releasableRows(');
    expect(src).toContain('entries: releasableRows(results)');
  });
});
