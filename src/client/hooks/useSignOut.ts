import { api } from '../api';
import type { VaultKeyApi } from './useVaultKey';

/** Sign out: end the session on the server, forget the vault key, and load the sign-in page afresh. */
export function useSignOut(vault: VaultKeyApi) {
  return async () => {
    try {
      await api('/api/auth/logout', { body: {} });
    } catch {
      // If the server could not be reached the session may survive; the key is still forgotten below.
    }
    vault.lock();
    window.location.assign('/signin');
  };
}
