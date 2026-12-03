import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { LINE_MAX, renderCalavera, TEMPLATES, templatesFor } from '../../src/client/lib/calavera';
import { charCount } from '../../src/shared/text';

const nastyName = fc.oneof(
  fc.constant(null),
  fc.constant(''),
  fc.constant('   \t  '),
  fc.string({ maxLength: 500 }),
  fc.string({ unit: 'grapheme', maxLength: 200 }),
  fc.string({ maxLength: 50 }).map((s) => `${s}\n\r\u0000\u2028${s}`),
  fc.string({ maxLength: 30 }).map((s) => `{name}{item}{count}${s}{`),
  fc.constant('\u{1F47B}'.repeat(300)),
);

describe('calavera template properties', () => {
  it('the bank has the required mix of templates', () => {
    const by = (n: string) => TEMPLATES.filter((t) => t.needs === n).length;
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(12);
    expect(by('none')).toBeGreaterThanOrEqual(6);
    expect(by('item')).toBeGreaterThanOrEqual(4);
    expect(by('count')).toBeGreaterThanOrEqual(2);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    expect(templatesFor('locked').every((t) => t.needs === 'none')).toBe(true);
  });

  // Feature: legacy-rehearsal, Property 3: Every template renders for any name
  it('Property 3: every template renders 4–6 clean lines for any name and item', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...TEMPLATES),
        nastyName,
        nastyName,
        fc.integer({ min: 2, max: 10 }),
        (t, name, item, count) => {
          const lines = renderCalavera(t, { name, item: item ?? 'x', count });
          expect(lines.length).toBeGreaterThanOrEqual(4);
          expect(lines.length).toBeLessThanOrEqual(6);
          for (const l of lines) {
            expect(l.trim().length).toBeGreaterThan(0);
            expect(charCount(l)).toBeLessThanOrEqual(LINE_MAX);
            expect(l).not.toMatch(/\{(name|item|count)\}/);
            expect(l).not.toMatch(/[\n\r\u0000\u2028]/);
          }
        },
      ),
      { numRuns: 500 },
    );
  });
});
