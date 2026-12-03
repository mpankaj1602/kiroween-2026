import { useEffect, useState } from 'react';
import { api, ApiError, b64decode, demoSharesKey, type EstateEntryDto, type EntryPlain } from '../../api';
import { decryptEntry } from '../../crypto/entries';
import { fromHex } from '../../crypto/hex';
import { combineShares } from '../../crypto/shares';
import { importVaultKey } from '../../crypto/vaultKey';
import { COPY } from '../../copy';
import { MemorialCandles } from './MemorialCandles';

interface Verified {
  ownerName: string | null;
  entryCount: number;
  thresholdK: number | null;
  demoOwnerId: string | null;
}

interface Opened {
  id: string;
  type: EstateEntryDto['entryType'];
  title: string;
  body: string;
}

const calmRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700';
const calmButton = `rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-50 ${calmRing}`;
const calmInput = `w-full rounded-lg border border-stone-500 bg-white px-3 py-2 font-mono text-sm text-stone-900 focus:border-stone-600 ${calmRing}`;

/** Messages that are safe to show a trusted contact. Anything else (including the owner-side jokes) becomes a calm fallback. */
const CALM_MESSAGES: ReadonlySet<string> = new Set([
  COPY.errors.shareInvalid,
  COPY.errors.vaultNotReleased,
  COPY.errors.releaseLinkInvalid,
  COPY.releaseErrors.serverError,
  COPY.releaseErrors.network,
  COPY.releaseErrors.decryptionFailed,
]);

/** Pick the calm text for an error on the portal. `api()` and the Worker still return their own messages. */
function releaseMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return COPY.releaseErrors.serverError;
  if (e.status === 0 || e.message === COPY.errors.network) return COPY.releaseErrors.network;
  return CALM_MESSAGES.has(e.message) ? e.message : COPY.releaseErrors.serverError;
}

/**
 * Release portal. Calm tone, no ghost. Shares are typed or pasted by the visitor and combined in
 * this browser; the server only supplies ciphertext and never sees shares, keys or plaintext.
 */
export function ShareCollector({ token }: { token: string | null }) {
  const [info, setInfo] = useState<Verified | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [shares, setShares] = useState<string[]>([]);
  const [opened, setOpened] = useState<Opened[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) {
      setFatal(COPY.errors.releaseLinkInvalid);
      return;
    }
    api<Verified>(`/api/release/verify?token=${encodeURIComponent(token)}`)
      .then((v) => {
        setInfo(v);
        setShares(Array(v.thresholdK ?? 2).fill(''));
      })
      .catch((e) => setFatal(releaseMessage(e)));
  }, [token]);

  if (fatal) return <p role="alert">{fatal}</p>;
  if (!info) return <p>{COPY.release.loading}</p>;

  const name = info.ownerName ?? COPY.release.unnamedOwner;
  const need = info.thresholdK ?? 2;
  const have = shares.filter((s) => s.trim() !== '').length;

  const demoShares = (() => {
    if (!info.demoOwnerId) return null;
    try {
      const raw = localStorage.getItem(demoSharesKey(info.demoOwnerId));
      return raw ? (JSON.parse(raw) as string[]) : null;
    } catch {
      return null;
    }
  })();

  const unlock = async () => {
    setBusy(true);
    setError(null);
    try {
      let raw: Uint8Array;
      try {
        raw = await combineShares(shares.filter((s) => s.trim() !== '').map((s) => fromHex(s.trim())));
      } catch {
        setError(COPY.errors.shareInvalid);
        return;
      }
      const key = await importVaultKey(raw);
      const { entries } = await api<{ entries: EstateEntryDto[] }>(`/api/release/entries?token=${encodeURIComponent(token!)}`);
      const out: Opened[] = [];
      for (const e of entries) {
        let plain: EntryPlain;
        try {
          plain = JSON.parse(await decryptEntry(b64decode(e.ciphertext), b64decode(e.iv), key)) as EntryPlain;
        } catch {
          setError(COPY.releaseErrors.decryptionFailed);
          return;
        }
        out.push({ id: e.id, type: e.entryType, title: plain.title, body: plain.body });
      }
      setOpened(out);
    } catch (e) {
      setError(e instanceof ApiError ? releaseMessage(e) : COPY.releaseErrors.decryptionFailed);
    } finally {
      setBusy(false);
    }
  };

  if (opened) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">{COPY.release.heading}</h1>
        <p>{COPY.release.decrypted(name)}</p>
        {opened.map((o) => (
          <article key={o.id} data-testid="released-entry" className="rounded-lg border border-stone-300 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-stone-500">{COPY.vault.types[o.type]}</p>
            <h2 className="text-lg font-medium">{o.title}</h2>
            <p className="whitespace-pre-wrap">{o.body}</p>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{COPY.release.heading}</h1>
      <p>{COPY.release.intro(name)}</p>
      <p className="text-sm text-stone-600">{COPY.release.enterShares(need)}</p>
      {shares.map((s, i) => (
        <label key={i} className="block text-sm">
          {COPY.release.shareLabel}
          {need > 1 ? ` ${i + 1}` : ''}
          <textarea
            className={`${calmInput} mt-1`}
            rows={2}
            value={s}
            onChange={(e) => setShares(shares.map((v, j) => (j === i ? e.target.value : v)))}
          />
        </label>
      ))}
      <MemorialCandles total={need} lit={have} />
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button className={calmButton} disabled={busy || have < need} onClick={() => void unlock()}>
          {COPY.release.unlock}
        </button>
        {demoShares && (
          <button
            className={`rounded-lg border border-stone-500 px-4 py-2 text-sm text-stone-900 ${calmRing}`}
            onClick={() => setShares(Array.from({ length: need }, (_, i) => demoShares[i] ?? ''))}
          >
            {COPY.release.fillDemoShares}
          </button>
        )}
      </div>
    </div>
  );
}
