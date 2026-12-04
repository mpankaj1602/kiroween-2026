import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, b64decode, b64encode } from '../api';
import { COPY } from '../copy';
import { generateVaultKey, unwrapVaultKey, wrapVaultKey } from '../crypto/vaultKey';

export type VaultKeyStatus = 'loading' | 'needs-setup' | 'locked' | 'unlocked' | 'error';

interface VaultKeyResponse {
  wrappedVaultKey: string | null;
  pbkdf2Salt: string | null;
  iterationCount: number;
}

/**
 * Session-scoped Vault_Key. The key lives only in React state (memory): it is never written to
 * storage and is discarded when the component unmounts or the tab closes.
 */
export function useVaultKey() {
  const [status, setStatus] = useState<VaultKeyStatus>('loading');
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<VaultKeyResponse>('/api/settings/vault-key')
      .then((r) => !cancelled && setStatus(r.wrappedVaultKey ? 'locked' : 'needs-setup'))
      .catch((e: ApiError) => {
        if (cancelled) return;
        setError(e.message);
        setStatus('error');
      });
    return () => {
      cancelled = true;
      setKey(null); // discard the key at the end of the session
    };
  }, []);

  /** Prompt answer: unwrap the stored key. A wrong passphrase makes AES-KW reject. */
  const unlock = useCallback(async (passphrase: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<VaultKeyResponse>('/api/settings/vault-key');
      if (!r.wrappedVaultKey || !r.pbkdf2Salt) throw new Error('no key');
      const k = await unwrapVaultKey(b64decode(r.wrappedVaultKey).buffer as ArrayBuffer, passphrase, b64decode(r.pbkdf2Salt));
      setKey(k);
      setStatus('unlocked');
      return true;
    } catch {
      setError(COPY.errors.wrongPassphrase);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  /** First run: create a Vault_Key, wrap it with the chosen passphrase, upload the wrapped key. */
  const setup = useCallback(async (passphrase: string) => {
    setBusy(true);
    setError(null);
    try {
      const k = await generateVaultKey();
      const { wrappedKey, salt } = await wrapVaultKey(k, passphrase, crypto.getRandomValues(new Uint8Array(16)));
      await api('/api/settings/vault-key', {
        method: 'PUT',
        body: { wrappedVaultKey: b64encode(new Uint8Array(wrappedKey)), pbkdf2Salt: b64encode(salt), iterationCount: 600_000 },
      });
      setKey(k);
      setStatus('unlocked');
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  /** After a key rotation (contact change) the page holds the new key. */
  const replaceKey = useCallback((k: CryptoKey) => setKey(k), []);

  /** "Lock now" and sign-out: forget the key. The passphrase is needed again to unlock. */
  const lock = useCallback(() => {
    setKey(null);
    setError(null);
    setStatus((s) => (s === 'unlocked' ? 'locked' : s));
  }, []);

  return { status, key, error, busy, unlock, setup, replaceKey, lock };
}

export type VaultKeyApi = ReturnType<typeof useVaultKey>;
