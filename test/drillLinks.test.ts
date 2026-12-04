import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ESTATE_TYPES } from '../src/shared/entryTypes';
import { drillGapHref, gapHref } from '../src/client/lib/drill';

describe('drillGapHref', () => {
  it('opens the editor with the type chosen and the gap to return to (1-based)', () => {
    expect(drillGapHref('account', 0)).toBe('/vault/new?type=account&from=drill&gap=1');
    expect(drillGapHref('contact', 2)).toBe('/vault/new?type=contact&from=drill&gap=3');
  });

  it('never carries anything but the type and a whole number (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom(...ESTATE_TYPES), fc.oneof(fc.integer({ min: -5, max: 50 }), fc.double()), (type, index) => {
        expect(drillGapHref(type, index)).toMatch(/^\/vault\/new\?type=(letter|account|wish|contact)&from=drill&gap=\d+$/);
      }),
    );
  });

  it('leaves the old link format alone, which redirects to the new route', () => {
    expect(gapHref('wish')).toBe('/vault?new=wish');
  });
});
