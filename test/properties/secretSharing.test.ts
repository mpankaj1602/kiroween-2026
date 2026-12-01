import { describe, it } from 'vitest';
import fc from 'fast-check';
import { toHex, fromHex } from '../../src/client/crypto/hex';
import { splitKey, combineShares } from '../../src/client/crypto/shares';

const keyArb = fc.uint8Array({ minLength: 32, maxLength: 32 });
const eq = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Pick `count` distinct indices out of [0, n). */
const subsetArb = (n: number, count: number) =>
  fc.shuffledSubarray(Array.from({ length: n }, (_, i) => i), { minLength: count, maxLength: count });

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

  // Feature: vault-checkin-release, Property 1: Secret sharing round-trip
  it('Property 1: any k of n shares reconstruct the key', async () => {
    await fc.assert(
      fc.asyncProperty(
        keyArb,
        fc.integer({ min: 2, max: 5 }).chain((n) => fc.tuple(fc.constant(n), fc.integer({ min: 2, max: n }))),
        fc.nat(),
        async (key, [n, k], seed) => {
          const shares = await splitKey(key, n, k);
          const idx = await fc.sample(subsetArb(n, k), { seed, numRuns: 1 })[0];
          const out = await combineShares(idx.map((i) => shares[i]));
          return eq(out, key);
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: vault-checkin-release, Property 2: Insufficient shares do not reconstruct
  it('Property 2: k-1 shares do not reconstruct the key', async () => {
    await fc.assert(
      fc.asyncProperty(
        keyArb,
        fc.integer({ min: 3, max: 5 }).chain((n) => fc.tuple(fc.constant(n), fc.integer({ min: 3, max: n }))),
        fc.nat(),
        async (key, [n, k], seed) => {
          const shares = await splitKey(key, n, k);
          const idx = fc.sample(subsetArb(n, k - 1), { seed, numRuns: 1 })[0];
          const out = await combineShares(idx.map((i) => shares[i]));
          return !eq(out, key);
        },
      ),
      { numRuns: 100 },
    );
  });
});
