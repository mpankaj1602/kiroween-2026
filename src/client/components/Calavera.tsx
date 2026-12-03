import { useEffect, useState } from 'react';
import { COPY } from '../copy';
import { templateCalavera } from '../lib/calavera';
import { loadBucketItems } from '../lib/bucket';
import { ghostButtonClass } from './Shell';

/**
 * Owner screens only. Shows a template calavera at once. With an unlocked vault it can tease about
 * unfinished "Before I die" items (decrypted locally; nothing here leaves the browser).
 */
export function Calavera({ displayName, vaultKey }: { displayName: string | null; vaultKey: CryptoKey | null }) {
  const [lines, setLines] = useState<string[] | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let unfinished: string[] | null = null;
      if (vaultKey) {
        try {
          const { items } = await loadBucketItems(vaultKey);
          unfinished = items.filter((i) => !i.done).map((i) => i.text);
        } catch {
          unfinished = []; // list unavailable: fall back to name-only templates
        }
      }
      if (!cancelled) setLines(templateCalavera(displayName, unfinished));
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
    <figure data-testid="calavera" className="mt-4 rounded-lg border border-violet-800/60 bg-violet-950/30 p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-violet-300">{COPY.calavera.heading}</h3>
        <button className={ghostButtonClass} onClick={() => void copy()}>
          {COPY.calavera.copy}
        </button>
      </div>
      <blockquote className="mt-2 space-y-0.5 font-serif italic text-slate-100">
        {lines.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </blockquote>
      <figcaption className="mt-3 text-xs text-slate-400">{COPY.calavera.credit}</figcaption>
      {copyState === 'copied' && <p className="mt-1 text-xs text-emerald-300">{COPY.calavera.copied}</p>}
      {copyState === 'failed' && <p className="mt-1 text-xs text-rose-300">{COPY.calavera.copyFailed}</p>}
    </figure>
  );
}
