import { useEffect, useRef, useState } from 'react';
import { api, ApiError, b64decode, demoSharesKey, type EstateEntryDto, type EntryPlain } from '../../api';
import { decryptEntry } from '../../crypto/entries';
import { fromHex } from '../../crypto/hex';
import { combineShares } from '../../crypto/shares';
import { importVaultKey } from '../../crypto/vaultKey';
import { COPY } from '../../copy';
import { ESTATE_TYPES } from '../../../shared/entryTypes';
import { finishTourFromPortal } from '../../hooks/useTour';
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

/** The calm register's moss button and paper fields (design-ref/option-b/B-Phone-Release). */
const calmButton =
  'inline-flex w-full cursor-pointer items-center justify-center rounded-primary border-0 bg-moss min-h-[52px] text-[17px] font-bold text-paper disabled:cursor-default disabled:opacity-60';
const calmSecondary =
  'inline-flex min-h-11 cursor-pointer items-center rounded-control border-[1.5px] border-moss bg-transparent px-3.5 text-[15px] font-bold text-moss';
const calmInput =
  'mt-1.5 block w-full resize-none rounded-control border-[1.5px] border-ink-muted bg-paper px-3 py-2.5 font-mono text-[14px] leading-[1.45] text-ink';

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
 * Release portal. Calm tone, no ghost, no timers. Shares are typed or pasted by the visitor and combined in
 * this browser; the server only supplies ciphertext and never sees shares, keys or plaintext.
 * "Open the vault" stays enabled: with too few shares it says how many are missing and moves focus to the
 * first empty field, instead of a button that silently does nothing.
 */
export function ShareCollector({ token, onDemo }: { token: string | null; onDemo?: (thresholdK: number) => void }) {
  const [info, setInfo] = useState<Verified | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [shares, setShares] = useState<string[]>([]);
  const [opened, setOpened] = useState<Opened[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const fields = useRef<(HTMLTextAreaElement | null)[]>([]);
  const readHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!token) {
      setFatal(COPY.errors.releaseLinkInvalid);
      return;
    }
    api<Verified>(`/api/release/verify?token=${encodeURIComponent(token)}`)
      .then((v) => {
        setInfo(v);
        setShares(Array(v.thresholdK ?? 2).fill(''));
        // Only demo-mode vaults expose their owner id, so this is the portal's demo signal.
        if (v.demoOwnerId) onDemo?.(v.thresholdK ?? 2);
      })
      .catch((e) => setFatal(releaseMessage(e)));
    // The link is verified once per token; onDemo only sets the bar on the page.
  }, [token]);

  useEffect(() => {
    if (opened) readHeading.current?.focus();
  }, [opened]);

  if (fatal)
    return (
      <main id="main" className="mx-auto w-full max-w-[36em] px-[22px] pt-5">
        <h1 className="m-0 font-display text-[32px] font-[480] leading-[1.1] text-ink">{COPY.release.heading}</h1>
        <p role="alert" className="m-0 mt-3.5 text-[17px] leading-[1.55] text-alert-ink">
          {fatal}
        </p>
      </main>
    );
  if (!info)
    return (
      <main id="main" className="mx-auto w-full max-w-[36em] px-[22px] pt-5">
        <p role="status" className="m-0 text-[17px] text-ink-muted">
          {COPY.release.loading}
        </p>
      </main>
    );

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
      // A demo opened from the tour: the owner's tab moves to its done card (spec 5). Nothing is shown here.
      if (info?.demoOwnerId) finishTourFromPortal(info.demoOwnerId);
    } catch (e) {
      setError(e instanceof ApiError ? releaseMessage(e) : COPY.releaseErrors.decryptionFailed);
    } finally {
      setBusy(false);
    }
  };

  /** "Open the vault": with too few shares, say how many are missing and go to the first empty field. */
  const open = () => {
    if (have < need) {
      setMissing(need - have);
      fields.current[shares.findIndex((s) => s.trim() === '')]?.focus();
      return;
    }
    setMissing(null);
    void unlock();
  };

  if (opened) {
    return (
      <main id="main" className="mx-auto w-full max-w-[36em] px-[22px] pb-12 pt-5">
        <h1 ref={readHeading} tabIndex={-1} className="m-0 font-display text-[32px] font-[480] leading-[1.1] text-ink">
          {COPY.release.heading}
        </h1>
        <p className="m-0 mt-3.5 text-[18.5px] leading-[1.55] text-ink">{COPY.release.decrypted(name)}</p>
        {ESTATE_TYPES.filter((t) => opened.some((o) => o.type === t)).map((t) => (
          <section key={t} aria-labelledby={`type-${t}`} className="mt-8">
            <h2 id={`type-${t}`} className="m-0 text-[13px] font-bold uppercase tracking-[.09em] text-ink-muted">
              {COPY.release.groups[t]}
            </h2>
            {opened
              .filter((o) => o.type === t)
              .map((o) => (
                <article key={o.id} data-testid="released-entry" className="mt-3 border-t border-linen-line pt-4">
                  <h3 className="m-0 font-display text-[21px] font-[500] text-ink">{o.title}</h3>
                  <p className="m-0 mt-2 whitespace-pre-wrap text-[16.5px] leading-[1.6] text-ink">{o.body}</p>
                </article>
              ))}
          </section>
        ))}
        <p className="m-0 mt-10 text-[16.5px] leading-[1.55] text-ink-muted">{COPY.release.afterReading}</p>
      </main>
    );
  }

  return (
    <>
      <main id="main" className="mx-auto w-full max-w-[36em] flex-1 px-[22px] pb-6 pt-5">
        <h1 className="m-0 font-display text-[32px] font-[480] leading-[1.1] text-ink">{COPY.release.heading}</h1>
        <p className="m-0 mt-3.5 text-[18.5px] leading-[1.55] text-ink">{COPY.release.intro(name)}</p>
        <p className="m-0 mt-3.5 text-[16.5px] leading-[1.55] text-ink-muted">{COPY.release.enterShares(need)}</p>
        {shares.map((s, i) => {
          const id = `share${i + 1}`;
          const entered = s.trim() !== '';
          return (
            <div key={i} className={i === 0 ? 'mt-[26px]' : 'mt-[22px]'}>
              <label htmlFor={id} className="block text-[16.5px] font-bold text-ink">
                {COPY.release.shareFieldLabel(i + 1)} <span className="font-normal text-ink-muted">· {i === 0 ? COPY.release.shareYours : COPY.release.shareOther}</span>
              </label>
              <textarea
                id={id}
                ref={(el) => {
                  fields.current[i] = el;
                }}
                rows={2}
                spellCheck={false}
                autoComplete="off"
                aria-describedby={entered ? `${id}-ok` : undefined}
                className={calmInput}
                value={s}
                onChange={(e) => {
                  setShares(shares.map((v, j) => (j === i ? e.target.value : v)));
                  setMissing(null);
                }}
              />
              {entered && (
                <p id={`${id}-ok`} className="m-0 mt-1.5 flex items-center gap-1.5 text-[14px] font-bold text-moss">
                  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#3D6B5A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                  {COPY.release.shareEntered}
                </p>
              )}
            </div>
          );
        })}
        {demoShares && (
          <button type="button" className={`${calmSecondary} mt-4`} onClick={() => setShares(Array.from({ length: need }, (_, i) => demoShares[i] ?? ''))}>
            {COPY.release.fillDemoShares}
          </button>
        )}
        <div className="mt-4 space-y-1 text-[15.5px]">
          <details>
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-moss underline underline-offset-[3px]">{COPY.release.cantFind}</summary>
            <p className="m-0 pb-2 text-[16px] leading-[1.55] text-ink">{COPY.release.cantFindText(name)}</p>
          </details>
          <details>
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-moss underline underline-offset-[3px]">{COPY.release.whatIsThis}</summary>
            <p className="m-0 pb-2 text-[16px] leading-[1.55] text-ink">{COPY.release.whatIsThisText(name, need)}</p>
          </details>
        </div>
        {error && (
          <p role="alert" className="m-0 mt-4 text-[16px] leading-[1.5] text-alert-ink">
            {error}
          </p>
        )}
      </main>
      <footer className="sticky bottom-0 border-t border-linen-line bg-paper px-[22px] pb-5 pt-3.5 shadow-calm-footer">
        <div className="mx-auto max-w-[36em]">
          <MemorialCandles total={need} lit={have} />
          {missing !== null && have < need && (
            <p role="alert" className="m-0 mt-2.5 text-[15px] font-bold text-alert-ink">
              {COPY.release.moreShares(need - have)}
            </p>
          )}
          <button type="button" className={`${calmButton} mt-3.5`} disabled={busy} onClick={open}>
            {busy ? COPY.release.opening : COPY.release.unlock}
          </button>
        </div>
      </footer>
    </>
  );
}
