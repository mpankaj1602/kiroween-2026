import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { demoSharesKey } from '../src/client/api';
import { COPY } from '../src/client/copy';
import { copyShare, readDemoShares, shareEmails } from '../src/client/lib/shareEmails';

const OWNER = 'owner-1';
const SHARES = ['08a1b2c3d4e5f60718293a4b5c6d7e8f9', '08f1e2d3c4b5a69788796a5b4c3d2e1f0', '0811223344556677889900aabbccddeef'];
const CONTACTS = [{ email: 'keeper-one@demo.invalid' }, { email: 'keeper-two@demo.invalid' }, { email: 'keeper-three@demo.invalid' }];

function memoryStorage(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  return { getItem: (k: string) => map.get(k) ?? null };
}

/** Every request the code under test makes, with its body as text. */
let requests: { url: string; body: string }[] = [];
const realFetch = globalThis.fetch;
beforeEach(() => {
  requests = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ url: String(input), body: typeof init?.body === 'string' ? init.body : init?.body ? String(init.body) : '' });
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('share emails in the demo outbox (spec 5)', () => {
  it('no request body contains a share: reading, building, opening and copying the rows makes no request', async () => {
    const storage = memoryStorage({ [demoSharesKey(OWNER)]: JSON.stringify(SHARES) });
    const shares = readDemoShares(OWNER, storage);
    expect(shares).toEqual(SHARES);
    const rows = shareEmails(shares!, CONTACTS, 'Alex', 'https://example.test');
    const copied: string[] = [];
    for (const row of rows) await copyShare(row.share, { writeText: async (t: string) => void copied.push(t) });
    expect(requests).toEqual([]);
    for (const r of requests) for (const s of SHARES) expect(r.body).not.toContain(s);
    expect(copied).toEqual(SHARES);
  });

  it('builds the setup email each keeper got, from the copy', () => {
    const rows = shareEmails(SHARES, CONTACTS, 'Alex', 'https://example.test');
    expect(rows.map((r) => r.to)).toEqual(CONTACTS.map((c) => c.email));
    expect(rows[0].subject).toBe('A piece of Alex\u2019s key, for safekeeping');
    expect(rows[1].body).toBe(COPY.contacts.mailBody('Alex', SHARES[1], 'https://example.test/release'));
  });

  it('skips keepers with no share, and reads nothing it cannot trust', () => {
    expect(shareEmails(SHARES.slice(0, 2), CONTACTS, 'Alex', 'https://x.test').map((r) => r.to)).toEqual(CONTACTS.slice(0, 2).map((c) => c.email));
    expect(readDemoShares(OWNER, memoryStorage())).toBeNull();
    expect(readDemoShares(OWNER, memoryStorage({ [demoSharesKey(OWNER)]: 'not json' }))).toBeNull();
    expect(readDemoShares(OWNER, memoryStorage({ [demoSharesKey(OWNER)]: '{"a":1}' }))).toBeNull();
    expect(readDemoShares(OWNER, memoryStorage({ [demoSharesKey(OWNER)]: '[]' }))).toBeNull();
    expect(readDemoShares(OWNER, null)).toBeNull();
  });

  it('every row holds its own share, copies only that share and sends nothing (property)', async () => {
    const hex = fc.stringMatching(/^[0-9a-f]{10,80}$/);
    await fc.assert(
      fc.asyncProperty(fc.uniqueArray(hex, { minLength: 1, maxLength: 5 }), fc.string({ minLength: 1, maxLength: 40 }), async (shares, name) => {
        requests = [];
        const contacts = shares.map((_, i) => ({ email: `k${i}@demo.invalid` }));
        const rows = shareEmails(shares, contacts, name, 'https://example.test');
        expect(rows).toHaveLength(shares.length);
        for (const [i, row] of rows.entries()) {
          expect(row.share).toBe(shares[i]);
          expect(row.body).toContain(shares[i]);
          let written = '';
          await copyShare(row.share, { writeText: async (t: string) => void (written = t) });
          expect(written).toBe(shares[i]);
        }
        expect(requests).toEqual([]);
      }),
    );
  });
});
