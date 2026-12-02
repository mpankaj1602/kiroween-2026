import { api, b64decode, b64encode, demoSharesKey, type ContactDto, type EntryDto } from '../api';
import { decryptEntry, encryptEntry } from '../crypto/entries';
import { fromHex, toHex } from '../crypto/hex';
import { combineShares, splitKey } from '../crypto/shares';
import { exportVaultKey, generateVaultKey, unwrapVaultKey, wrapVaultKey } from '../crypto/vaultKey';

export interface SetupResult {
  newKey: CryptoKey;
  /** Plaintext shares as hex, same order as the emails. Held in memory only (and localStorage for demo owners). */
  shares: string[];
  contacts: ContactDto[];
}

/**
 * Rotate the Vault_Key, re-encrypt every entry, split the new key, encrypt each share with it and
 * upload everything in ONE request (atomic on the server). Plaintext shares never leave the browser.
 *
 * Throws if the passphrase does not unwrap the stored key (so a typo cannot lock the owner out).
 */
export async function setupContacts(opts: {
  currentKey: CryptoKey;
  passphrase: string;
  emails: string[];
  k: number;
  /** Throwaway demo accounts keep their plaintext shares in localStorage under this owner id. */
  demoOwnerId?: string;
}): Promise<SetupResult> {
  const { currentKey, passphrase, emails, k } = opts;

  // 1. Prove the passphrase is right before replacing the wrapped key.
  const stored = await api<{ wrappedVaultKey: string; pbkdf2Salt: string }>('/api/settings/vault-key');
  await unwrapVaultKey(b64decode(stored.wrappedVaultKey).buffer as ArrayBuffer, passphrase, b64decode(stored.pbkdf2Salt));

  // 2. Decrypt every entry with the old key, re-encrypt with the new one.
  const newKey = await generateVaultKey();
  const { entries } = await api<{ entries: EntryDto[] }>('/api/vault/entries');
  const reEncrypted = await Promise.all(
    entries.map(async (e) => {
      const plain = await decryptEntry(b64decode(e.ciphertext), b64decode(e.iv), currentKey);
      const enc = await encryptEntry(plain, newKey);
      return { id: e.id, ciphertext: b64encode(enc.ciphertext), iv: b64encode(enc.iv) };
    }),
  );

  // 3. Split the new key and encrypt each share with it (for re-sends).
  const rawShares = await splitKey(await exportVaultKey(newKey), emails.length, k);
  const shares = rawShares.map(toHex);
  const encShares = await Promise.all(shares.map((s) => encryptEntry(s, newKey)));

  // 4. Re-wrap the new key with the passphrase (fresh salt).
  const { wrappedKey, salt } = await wrapVaultKey(newKey, passphrase, crypto.getRandomValues(new Uint8Array(16)));

  const res = await api<{ contacts: ContactDto[] }>('/api/contacts', {
    body: {
      thresholdK: k,
      contacts: emails.map((email, i) => ({
        email,
        encryptedShare: b64encode(encShares[i].ciphertext),
        shareIv: b64encode(encShares[i].iv),
      })),
      rekey: { wrappedVaultKey: b64encode(new Uint8Array(wrappedKey)), pbkdf2Salt: b64encode(salt), entries: reEncrypted },
    },
  });

  if (opts.demoOwnerId) localStorage.setItem(demoSharesKey(opts.demoOwnerId), JSON.stringify(shares));
  return { newKey, shares, contacts: res.contacts };
}

/** Re-send flow: fetch the stored encrypted share, decrypt it in the browser with the session key. */
export async function fetchShareHex(contactId: string, vaultKey: CryptoKey): Promise<string> {
  const r = await api<{ encryptedShare: string; shareIv: string }>(`/api/contacts/${contactId}/resend-share`, { body: {} });
  return decryptEntry(b64decode(r.encryptedShare), b64decode(r.shareIv), vaultKey);
}

/** Build the mailto: link in the browser. The share never touches our server or email provider. */
export function buildMailto(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Combine hex shares back into key bytes (used by the release portal). */
export async function combineHexShares(hexShares: string[]): Promise<Uint8Array> {
  return combineShares(hexShares.map((h) => fromHex(h.trim())));
}
