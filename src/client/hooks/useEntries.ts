import { useCallback, useEffect, useState } from 'react';
import { api, type EntryDto } from '../api';
import { isEstateType } from '../../shared/entryTypes';

/**
 * The vault's rows as the server stores them: type, AI flag, dates and ciphertext. Nothing is decrypted here,
 * so the counts (setup checklist, "the AI read 3 of 4 entries") are right while the vault is locked.
 */
export function useEntries() {
  const [dtos, setDtos] = useState<EntryDto[] | null>(null);
  const reload = useCallback(async () => {
    try {
      setDtos((await api<{ entries: EntryDto[] }>('/api/vault/entries')).entries);
    } catch {
      // Leave the last known list; the views that need entries show their own errors.
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  const estateCount = dtos === null ? null : dtos.filter((d) => isEstateType(d.entryType)).length;
  return { dtos, estateCount, reload };
}

export type EntriesApi = ReturnType<typeof useEntries>;
