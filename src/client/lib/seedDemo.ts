import { api, b64encode, demoSharesKey, type EntryType } from '../api';
import { DEMO_CONTENT } from '../copy';
import { encryptEntry } from '../crypto/entries';
import { encryptBucket } from './bucket';
import { BUCKET } from '../../shared/entryTypes';
import { toHex } from '../crypto/hex';
import { splitKey } from '../crypto/shares';
import { exportVaultKey, generateVaultKey, wrapVaultKey } from '../crypto/vaultKey';

const ENTRY_ORDER: EntryType[] = ['letter', 'account', 'wish', 'contact'];
/** Fixed demo passphrase (spec 1 Requirement 18.7); shown on screen and pre-filled in the gate. */
export const DEMO_PASSPHRASE = 'demo-passphrase';

/**
 * Create a throwaway demo owner and seed it entirely in the browser. The server receives only the
 * wrapped key, ciphertext, and encrypted shares. Plaintext shares go to localStorage (demo only).
 */
export async function createAndSeedDemo(): Promise<string> {
  const { ownerId, demoPassphrase } = await api<{ ownerId: string; demoPassphrase: string }>('/api/demo/create', { body: {} });
  // Spec 4: the one-line disclaimer sits directly above "Try the demo" (and the demo banner's "Start a fresh
  // demo"), so pressing it is the acknowledgement. Record it now that the account exists: no modal, no wall.
  await api('/api/settings/disclaimer-ack', { method: 'PUT', body: {} });

  const key = await generateVaultKey();
  const { wrappedKey, salt } = await wrapVaultKey(key, demoPassphrase, crypto.getRandomValues(new Uint8Array(16)));
  await api('/api/settings/vault-key', {
    method: 'PUT',
    body: { wrappedVaultKey: b64encode(new Uint8Array(wrappedKey)), pbkdf2Salt: b64encode(salt), iterationCount: 600_000 },
  });

  for (const type of ENTRY_ORDER) {
    const { title, body, aiFlag } = DEMO_CONTENT.entries[type];
    const enc = await encryptEntry(JSON.stringify({ title, body }), key);
    await api('/api/vault/entries', {
      body: { entryType: type, ciphertext: b64encode(enc.ciphertext), iv: b64encode(enc.iv), aiFlag },
    });
  }
  // "Before I die" items: encrypted like entries; the server accepts a past createdAt on demo accounts only.
  const now = Date.now();
  for (const item of DEMO_CONTENT.bucket) {
    const enc = await encryptBucket({ text: item.text, done: false }, key);
    await api('/api/vault/entries', {
      body: { entryType: BUCKET, ...enc, aiFlag: item.aiFlag, createdAt: now - item.ageDays * 86_400_000 },
    });
  }

  const emails = DEMO_CONTENT.contactEmails;
  const shares = (await splitKey(await exportVaultKey(key), emails.length, 2)).map(toHex);
  const encShares = await Promise.all(shares.map((s) => encryptEntry(s, key)));
  await api('/api/contacts', {
    body: {
      thresholdK: 2,
      contacts: emails.map((email, i) => ({
        email,
        encryptedShare: b64encode(encShares[i].ciphertext),
        shareIv: b64encode(encShares[i].iv),
      })),
    },
  });
  localStorage.setItem(demoSharesKey(ownerId), JSON.stringify(shares));
  return ownerId;
}
