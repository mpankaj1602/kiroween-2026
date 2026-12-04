import { useEffect, useRef, useState } from 'react';
import { api, type EntryDto } from '../api';
import { templateCalavera } from '../lib/calavera';
import { decryptBucketRow, isBucketRow, type BucketItem } from '../lib/bucket';
import { buildAiRequest, decryptFlagged, postAi, type ClientReason } from '../lib/aiRequest';
import type { CalaveraAi } from '../../shared/aiTypes';

export interface CalaveraState {
  lines: string[] | null;
  source: 'template' | 'ai';
  pending: boolean;
  fallback: ClientReason | null;
}

/**
 * A calavera for each new `trigger` value above 0 (a check-in). Shows a template at once. With an unlocked vault
 * it can tease about unfinished "Before I die" items (decrypted locally), then asks for an AI calavera, sending
 * only items flagged "AI may use this". The server adds the display name. Locked (email link): templates only.
 * The vault key is read when the trigger fires, so unlocking later does not rewrite a calavera already shown.
 */
export function useCalavera(displayName: string | null, vaultKey: CryptoKey | null, trigger: number): CalaveraState {
  const [state, setState] = useState<CalaveraState>({ lines: null, source: 'template', pending: false, fallback: null });
  const key = useRef(vaultKey);
  key.current = vaultKey;
  const name = useRef(displayName);
  name.current = displayName;

  useEffect(() => {
    if (trigger <= 0) return;
    let cancelled = false;
    const vk = key.current;
    const dn = name.current;
    (async () => {
      if (!vk) {
        setState({ lines: templateCalavera(dn, null), source: 'template', pending: false, fallback: null });
        return;
      }
      let dtos: EntryDto[] = [];
      let unfinished: string[] = [];
      try {
        dtos = (await api<{ entries: EntryDto[] }>('/api/vault/entries')).entries;
        const items = await Promise.all(dtos.filter(isBucketRow).map((d) => decryptBucketRow(d, vk)));
        unfinished = items.filter((i): i is BucketItem => i !== null && !i.done).map((i) => i.text);
      } catch {
        /* list unavailable: name-only templates */
      }
      if (cancelled) return;
      setState({ lines: templateCalavera(dn, unfinished), source: 'template', pending: true, fallback: null });
      const flaggedBucket = (await decryptFlagged(dtos.filter(isBucketRow), vk)).filter((r) => r.entryType === 'bucket');
      const r = await postAi<CalaveraAi>('/api/ai/calavera', { items: buildAiRequest(flaggedBucket).items });
      if (cancelled) return;
      if (r.available) setState({ lines: r.result.lines, source: 'ai', pending: false, fallback: null });
      else setState((s) => ({ ...s, pending: false, fallback: r.reason }));
    })();
    return () => {
      cancelled = true;
    };
  }, [trigger]);

  return state;
}
