import { describe, it } from 'vitest';
import fc from 'fast-check';
import { toHex, fromHex } from '../../src/client/crypto/hex';

describe('secret sharing properties', () => {
  // Feature: vault-checkin-release, Property 3: Hex share round-trip
  it('Property 3: Hex share round-trip', () => {
    fc.assert(
      fc.property(fc.uint8Array(), (bytes) => {
        const back = fromHex(toHex(bytes));
        return back.length === bytes.length && back.every((b, i) => b === bytes[i]);
      }),
      { numRuns: 200 },
    );
  });
});
