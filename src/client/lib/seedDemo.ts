import { api, b64encode, demoSharesKey, type EntryType } from '../api';
import { DEMO_CONTENT } from '../copy';
import { encryptEntry } from '../crypto/entries';
import { toHex } from '../crypto/hex';
import { splitKey } from '../crypto/shares';
import { exportVaultKey, generateVaultKey, wrapVaultKey } from '../crypto/vaultKey';

const ENTRY_ORDER: EntryType[] = ['letter', 'account', 'wish', 'contact'];

/**
 * Create a throwaway demo owner and seed it entirely in the browser. The server receives only the
 * wrapped key, ciphertext, and encrypted shares. Plaintext shares go to localStorage (demo only).
 */
export async function createAndSeedDemo(): Promise<string> {
  const { ownerId, demoPassphrase } = await api<{ ownerId: string; demoPassphrase: string }>('/api/demo/create', { body: {} });

  const key = await generateVaultKey();
  const { wrappedKey, salt } = await wrapVaultKey(key, demoPassphrase, crypto.getRandomValues(new Uint8Array(16)));
  await api('/api/settings/vault-key', {
    method: 'PUT',
    body: { wrappedVaultKey: b64encode(new Uint8Array(wrappedKey)), pbkdf2Salt: b64encode(salt), iterationCount: 600_000 },
  });

  for (const type of ENTRY_ORDER) {
    const enc = await encryptEntry(JSON.stringify(DEMO_CONTENT.entries[type]), key);
    await api('/api/vault/entries', {
      body: { entryType: type, ciphertext: b64encode(enc.ciphertext), iv: b64encode(enc.iv), aiFlag: false },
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
