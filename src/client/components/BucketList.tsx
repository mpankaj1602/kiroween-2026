import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { COPY } from '../copy';
import { BUCKET, BUCKET_MAX } from '../../shared/entryTypes';
import { BUCKET_TEXT_MAX, daysSince, encryptBucket, loadBucketItems, type BucketItem } from '../lib/bucket';
import { useFirstSaveReminder } from './Disclaimer';
import { InputWarning } from './InputWarning';
import { ui } from './ui';
import { GhostSvg } from './Visual/GhostSvg';

interface Draft {
  id: string | null;
  text: string;
  aiFlag: boolean;
}

/**
 * "Before I die I want to…" list. Owner-only: stored as encrypted `bucket` vault rows, never released.
 * Text and done are inside the ciphertext; only the AI tick and creation time are plaintext metadata.
 */
export function BucketList({ vaultKey, onChanged }: { vaultKey: CryptoKey; onChanged?: () => void }) {
  const [items, setItems] = useState<BucketItem[] | null>(null);
  const [unreadable, setUnreadable] = useState(0);
  const [draft, setDraft] = useState<Draft>({ id: null, text: '', aiFlag: false });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reminder = useFirstSaveReminder();

  const load = useCallback(async () => {
    try {
      const r = await loadBucketItems(vaultKey);
      setItems([...r.items].sort((a, b) => a.createdAt - b.createdAt));
      setUnreadable(r.unreadable);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  }, [vaultKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await fn();
      setMessage(done);
      await load();
      onChanged?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    } finally {
      setBusy(false);
    }
  };

  /** Re-encrypt the whole item: done state lives inside the ciphertext. */
  const put = async (item: BucketItem, patch: Partial<Pick<BucketItem, 'text' | 'done' | 'aiFlag'>>) => {
    const next = { ...item, ...patch };
    const enc = await encryptBucket({ text: next.text, done: next.done }, vaultKey);
    await api(`/api/vault/entries/${item.id}`, { method: 'PUT', body: { ...enc, aiFlag: next.aiFlag } });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.text.trim();
    if (!text) return;
    reminder.request(() => {
      if (draft.id) {
        const item = items?.find((i) => i.id === draft.id);
        if (!item) return;
        void run(() => put(item, { text, aiFlag: draft.aiFlag }), COPY.vault.saved).then(() =>
          setDraft({ id: null, text: '', aiFlag: false }),
        );
      } else {
        void run(async () => {
          const enc = await encryptBucket({ text, done: false }, vaultKey);
          await api('/api/vault/entries', { body: { entryType: BUCKET, ...enc, aiFlag: draft.aiFlag } });
          setDraft({ id: null, text: '', aiFlag: false });
        }, COPY.bucket.added);
      }
    });
  };

  const full = (items?.length ?? 0) >= BUCKET_MAX && !draft.id;
  const anyFlagged = draft.aiFlag || !!items?.some((i) => i.aiFlag);
  const smallButton = 'inline-flex min-h-11 cursor-pointer items-center border-0 bg-transparent px-1.5 text-[13px] font-bold text-marigold underline underline-offset-[3px] hover:text-bone disabled:opacity-60';

  return (
    <section id="bucket" aria-labelledby="bucket-h" className="border-t border-hairline pt-4">
      {reminder.element}
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="bucket-h" className="m-0 font-display soft text-[18px] font-semibold text-bone">
          {COPY.bucket.heading}
        </h2>
        {items && <span className="text-xs text-bone-muted">{COPY.bucket.counter(items.length, BUCKET_MAX)}</span>}
      </div>
      <p className="m-0 mt-1 text-[13.5px] text-bone-muted">{COPY.bucket.intro}</p>

      <div role="status">{message && <p className={`${ui.success} mt-2 text-[13.5px]`}>{message}</p>}</div>
      {error && (
        <p role="alert" className={`${ui.error} mt-2`}>
          {error}
        </p>
      )}
      {unreadable > 0 && (
        <p role="alert" className={`${ui.error} mt-2`}>
          {COPY.errors.entryUnreadable}
        </p>
      )}

      {items === null && <p className="m-0 mt-2 text-bone-muted">{COPY.app.loading}</p>}
      {items?.length === 0 && (
        <p className="m-0 mt-3 flex items-start gap-2.5 text-[14px] text-bone">
          <GhostSvg size={28} />
          {COPY.bucket.empty}
        </p>
      )}

      <ul className="m-0 mt-3 list-none space-y-2 p-0">
        {items?.map((item) => (
          <li key={item.id} data-testid="bucket-item" className="rounded-control border border-hairline px-3 py-2">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-jade"
                checked={item.done}
                disabled={busy}
                onChange={(e) => void run(() => put(item, { done: e.target.checked }), e.target.checked ? COPY.bucket.doneCheer : COPY.vault.saved)}
              />
              <span className="min-w-0">
                <span className={`text-[14.5px] ${item.done ? 'text-bone-muted line-through' : 'text-bone'}`}>{item.text}</span>
                <span className="block text-xs text-bone-muted">{item.done ? COPY.bucket.doneLabel : COPY.bucket.daysSince(daysSince(item.createdAt))}</span>
              </span>
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-x-2">
              <label className="flex min-h-11 items-center gap-1.5 text-[13px] text-bone">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-marigold"
                  checked={item.aiFlag}
                  disabled={busy}
                  onChange={(e) => void run(() => put(item, { aiFlag: e.target.checked }), COPY.vault.saved)}
                />
                {COPY.bucket.aiLabel}
              </label>
              <span className="flex-1" />
              <button type="button" className={smallButton} disabled={busy} onClick={() => setDraft({ id: item.id, text: item.text, aiFlag: item.aiFlag })}>
                {COPY.bucket.edit}
              </button>
              <button
                type="button"
                className={smallButton}
                disabled={busy}
                onClick={() => void run(() => api(`/api/vault/entries/${item.id}`, { method: 'DELETE' }), COPY.bucket.deleted)}
              >
                {COPY.bucket.delete}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {full ? (
        <p className="m-0 mt-3 text-[14px] text-coral">{COPY.errors.bucketFull}</p>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-2">
          <label className="block">
            <span className={ui.label}>{COPY.bucket.textLabel}</span>
            <input
              className={`${ui.input} mt-1.5`}
              value={draft.text}
              maxLength={BUCKET_TEXT_MAX}
              placeholder={COPY.bucket.placeholder}
              onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            />
            <InputWarning value={draft.text} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-h-11 items-center gap-2 text-[14px] text-bone">
              <input type="checkbox" className="h-4 w-4 accent-marigold" checked={draft.aiFlag} onChange={(e) => setDraft({ ...draft, aiFlag: e.target.checked })} />
              {COPY.bucket.aiLabel}
            </label>
            <button type="submit" className={ui.outline} disabled={busy || !draft.text.trim()}>
              {draft.id ? COPY.bucket.save : COPY.bucket.add}
            </button>
            {draft.id && (
              <button type="button" className={ui.textButton} onClick={() => setDraft({ id: null, text: '', aiFlag: false })}>
                {COPY.bucket.cancel}
              </button>
            )}
          </div>
        </form>
      )}
      {anyFlagged && <p className="m-0 mt-2 text-[13px] text-jade">{COPY.bucket.aiNotice}</p>}
    </section>
  );
}
