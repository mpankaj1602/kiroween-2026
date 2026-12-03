import { describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { buildAiRequest, decryptFlagged, type DecryptedRow } from '../../src/client/lib/aiRequest';
import { BUCKET, ESTATE_TYPES } from '../../src/shared/entryTypes';
import type { EntryDto } from '../../src/client/api';

// Decoy fields a careless builder might copy across.
const decoys = fc.record({
  ciphertext: fc.base64String(),
  iv: fc.base64String(),
  vaultKey: fc.string(),
  share: fc.string({ unit: fc.constantFrom(...'0123456789abcdef') }),
  passphrase: fc.string(),
  displayName: fc.string(),
  createdAt: fc.integer(),
});

const estateRow = fc
  .record({ id: fc.uuid(), entryType: fc.constantFrom(...ESTATE_TYPES), aiFlag: fc.boolean(), title: fc.string(), body: fc.string() })
  .chain((r) => decoys.map((d) => ({ ...d, ...r })));
const bucketRow = fc
  .record({ id: fc.uuid(), entryType: fc.constant(BUCKET), aiFlag: fc.boolean(), text: fc.string(), done: fc.boolean() })
  .chain((r) => decoys.map((d) => ({ ...d, ...r })));

const rowsArb = fc.uniqueArray(fc.oneof(estateRow, bucketRow), { selector: (r) => r.id, maxLength: 40 });

describe('AI request builder properties', () => {
  // Feature: legacy-rehearsal, Property 1: AI request contains only flagged rows
  it('Property 1: only flagged rows, only allowlisted fields, for any mix of flags', () => {
    fc.assert(
      fc.property(rowsArb, (rows) => {
        const out = buildAiRequest(rows as unknown as DecryptedRow[]);
        expect(Object.keys(out).sort()).toEqual(['entries', 'items']);

        const flagged = rows.filter((r) => r.aiFlag);
        const outIds = [...out.entries.map((e) => e.id), ...out.items.map((i) => i.id)].sort();
        expect(outIds).toEqual(flagged.map((r) => r.id).sort());

        for (const e of out.entries) {
          expect(Object.keys(e).sort()).toEqual(['body', 'entryType', 'id', 'title']);
          expect(e.entryType).not.toBe(BUCKET);
        }
        for (const i of out.items) expect(Object.keys(i).sort()).toEqual(['done', 'id', 'text']);
        expect(out.items.length).toBe(flagged.filter((r) => r.entryType === BUCKET).length);

        const json = JSON.stringify(out);
        for (const k of ['ciphertext', 'iv', 'vaultKey', 'share', 'passphrase', 'displayName', 'aiFlag', 'createdAt']) {
          expect(json).not.toContain(`"${k}"`);
        }
      }),
      { numRuns: 300 },
    );
  });

  it('decryptFlagged never decrypts an unflagged row', async () => {
    const dto = (id: string, entryType: EntryDto['entryType'], aiFlag: boolean): EntryDto => ({
      id,
      entryType,
      aiFlag,
      ciphertext: btoa(id),
      iv: btoa('iv'),
      createdAt: 0,
      updatedAt: 0,
    });
    const dtos = [dto('a', 'letter', true), dto('b', 'account', false), dto('c', 'bucket', true), dto('d', 'bucket', false)];
    const decrypt = vi.fn(async (ct: Uint8Array) => {
      const id = new TextDecoder().decode(ct);
      return JSON.stringify(id === 'c' ? { text: 'see the lights', done: false } : { title: 't', body: 'b' });
    });
    const rows = await decryptFlagged(dtos, {} as CryptoKey, decrypt);
    expect(decrypt).toHaveBeenCalledTimes(2);
    const seen = decrypt.mock.calls.map((c) => new TextDecoder().decode(c[0]));
    expect(seen.sort()).toEqual(['a', 'c']);
    expect(rows.map((r) => r.id).sort()).toEqual(['a', 'c']);
  });
});
