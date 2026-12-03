import { useEffect, useState } from 'react';
import { api, type EntryDto } from '../api';
import { COPY } from '../copy';
import { templateCalavera } from '../lib/calavera';
import { decryptBucketRow, isBucketRow, type BucketItem } from '../lib/bucket';
import { buildAiRequest, decryptFlagged, postAi, type ClientReason } from '../lib/aiRequest';
import type { CalaveraAi } from '../../shared/aiTypes';
import { ghostButtonClass } from './Shell';

/**
 * Owner screens only. Shows a template calavera at once. With an unlocked vault it can tease about
 * unfinished "Before I die" items (decrypted locally) and then asks for an AI calavera, sending only
 * items flagged "AI may use this". The server adds the display name. Locked (email link): templates only.
 */
export function Calavera({ displayName, vaultKey }: { displayName: string | null; vaultKey: CryptoKey | null }) {
  const [lines, setLines] = useState<string[] | null>(null);
  const [pending, setPending] = useState(false);
  const [source, setSource] = useState<'template' | 'ai'>('template');
  const [fallback, setFallback] = useState<ClientReason | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!vaultKey) {
        setLines(templateCalavera(displayName, null));
        return;
      }
      let dtos: EntryDto[] = [];
      let unfinished: string[] = [];
      try {
        dtos = (await api<{ entries: EntryDto[] }>('/api/vault/entries')).entries;
        const items = await Promise.all(dtos.filter(isBucketRow).map((d) => decryptBucketRow(d, vaultKey)));
        unfinished = items.filter((i): i is BucketItem => i !== null && !i.done).map((i) => i.text);
      } catch {
        /* list unavailable: name-only templates */
      }
      if (cancelled) return;
      setLines(templateCalavera(displayName, unfinished));

      setPending(true);
      const flaggedBucket = (await decryptFlagged(dtos.filter(isBucketRow), vaultKey)).filter((r) => r.entryType === 'bucket');
      const r = await postAi<CalaveraAi>('/api/ai/calavera', { items: buildAiRequest(flaggedBucket).items });
      if (cancelled) return;
      setPending(false);
      if (r.available) {
        setLines(r.result.lines);
        setSource('ai');
      }
      else setFallback(r.reason);
    })();
    return () => {
      cancelled = true;
    };
  }, [displayName, vaultKey]);

  if (!lines) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${lines.join('\n')}\n\n${COPY.calavera.credit}`);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <figure data-testid="calavera" data-source={source} className="mt-4 rounded-lg border border-violet-800/60 bg-violet-950/30 p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-violet-300">{COPY.calavera.heading}</h3>
        <button className={ghostButtonClass} onClick={() => void copy()}>
          {COPY.calavera.copy}
        </button>
      </div>
      {/* Plain text only: each line is a text node, never HTML or Markdown. */}
      <blockquote className="mt-2 space-y-0.5 font-serif italic text-slate-100">
        {lines.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </blockquote>
      <figcaption className="mt-3 text-xs text-slate-400">{COPY.calavera.credit}</figcaption>
      {pending && <p className="mt-1 text-xs text-slate-400">{COPY.calavera.writing}</p>}
      {fallback && <p className="mt-1 text-xs text-slate-400">{COPY.ai.fallback[fallback]}</p>}
      {copyState === 'copied' && <p className="mt-1 text-xs text-emerald-300">{COPY.calavera.copied}</p>}
      {copyState === 'failed' && <p className="mt-1 text-xs text-rose-300">{COPY.calavera.copyFailed}</p>}
    </figure>
  );
}
