import { useEffect, useState } from 'react';
import { b64decode, type EntryDto, type EntryPlain, type EstateEntryDto } from '../api';
import { decryptEntry } from '../crypto/entries';
import { isEstateType } from '../../shared/entryTypes';

export interface EntryRow {
  dto: EstateEntryDto;
  /** Null when this row could not be decrypted with the current key. */
  plain: EntryPlain | null;
}

/**
 * The estate entries, decrypted in this browser with the in-memory vault key. Null while locked or decrypting.
 * "Before I die" items live in the same table and have their own list.
 */
export function useDecryptedEntries(dtos: EntryDto[] | null, key: CryptoKey | null): EntryRow[] | null {
  const [rows, setRows] = useState<EntryRow[] | null>(null);
  useEffect(() => {
    if (!dtos || !key) {
      setRows(null);
      return;
    }
    let cancelled = false;
    const estate = dtos.filter((e): e is EstateEntryDto => isEstateType(e.entryType));
    void Promise.all(
      estate.map(async (dto): Promise<EntryRow> => {
        try {
          const text = await decryptEntry(b64decode(dto.ciphertext), b64decode(dto.iv), key);
          return { dto, plain: JSON.parse(text) as EntryPlain };
        } catch {
          return { dto, plain: null };
        }
      }),
    ).then((r) => {
      if (!cancelled) setRows(r);
    });
    return () => {
      cancelled = true;
    };
  }, [dtos, key]);
  return rows;
}
