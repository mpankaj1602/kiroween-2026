import { describe, it } from 'vitest';
import fc from 'fast-check';
import { encryptEntry, decryptEntry } from '../../src/client/crypto/entries';
import { generateVaultKey } from '../../src/client/crypto/vaultKey';

describe('encryption properties', () => {
  // Feature: vault-checkin-release, Property 4: Encryption round-trip
  it('Property 4: Encryption round-trip', async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ unit: 'binary' }), async (plaintext) => {
        const key = await generateVaultKey();
        const { ciphertext, iv } = await encryptEntry(plaintext, key);
        return (await decryptEntry(ciphertext, iv, key)) === plaintext;
      }),
      { numRuns: 100 },
    );
  });

  // Feature: vault-checkin-release, Property 5: Tampered ciphertext fails authentication
  it('Property 5: Tampered ciphertext fails authentication', async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ unit: 'binary' }), fc.nat(), async (plaintext, pos) => {
        const key = await generateVaultKey();
        const { ciphertext, iv } = await encryptEntry(plaintext, key);
        const tampered = new Uint8Array(ciphertext);
        tampered[pos % tampered.length] ^= 0x01;
        try {
          await decryptEntry(tampered, iv, key);
          return false; // must not decrypt
        } catch {
          return true;
        }
      }),
      { numRuns: 100 },
    );
  });
});
