import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { COPY, GHOST } from '../copy';
import { BUCKET, BUCKET_MAX } from '../../shared/entryTypes';
import { BUCKET_TEXT_MAX, daysSince, encryptBucket, loadBucketItems, type BucketItem } from '../lib/bucket';
import { useFirstSaveReminder } from './Disclaimer';
import { InputWarning } from './InputWarning';
import { buttonClass, Card, ErrorText, ghostButtonClass, inputClass } from './Shell';

interface Draft {
  id: string | null;
  text: string;
  aiFlag: boolean;
}

/**
 * "Before I die I want to…" list. Owner-only: stored as encrypted `bucket` vault rows, never released.
 * Text and done are inside the ciphertext; only the AI tick and creation time are plaintext metadata.
 */
export function BucketList({ vaultKey }: { vaultKey: CryptoKey }) {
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

  return (
    <Card id="bucket" className="space-y-4">
      {reminder.element}
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">{COPY.bucket.heading}</h2>
        {items && <span className="text-xs text-slate-500">{COPY.bucket.counter(items.length, BUCKET_MAX)}</span>}
      </div>
      <p className="text-sm text-slate-400">{COPY.bucket.intro}</p>

      {message && <p className="text-sm text-emerald-300">{message}</p>}
      {error && <ErrorText>{error}</ErrorText>}
      {unreadable > 0 && <ErrorText>{COPY.errors.entryUnreadable}</ErrorText>}

      {items === null && <p className="text-slate-400">{COPY.app.loading}</p>}
      {items?.length === 0 && (
        <p className="text-slate-300">
          <span aria-hidden="true">{GHOST} </span>
          {COPY.bucket.empty}
        </p>
      )}

      <ul className="space-y-2">
        {items?.map((item) => (
          <li key={item.id} data-testid="bucket-item" className="rounded-lg border border-slate-800 p-3">
            <div className="flex items-start justify-between gap-3">
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={item.done}
                  disabled={busy}
                  onChange={(e) => void run(() => put(item, { done: e.target.checked }), e.target.checked ? COPY.bucket.doneCheer : COPY.vault.saved)}
                />
                <span>
                  <span className={item.done ? 'text-slate-500 line-through' : ''}>{item.text}</span>
                  <span className="block text-xs text-slate-500">
                    {item.done ? COPY.bucket.doneLabel : COPY.bucket.daysSince(daysSince(item.createdAt))}
                  </span>
                </span>
              </label>
              <div className="flex shrink-0 items-center gap-2">
                <label className="flex items-center gap-1 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={item.aiFlag}
                    disabled={busy}
                    onChange={(e) => void run(() => put(item, { aiFlag: e.target.checked }), COPY.vault.saved)}
                  />
                  {COPY.bucket.aiLabel}
                </label>
                <button className={ghostButtonClass} disabled={busy} onClick={() => setDraft({ id: item.id, text: item.text, aiFlag: item.aiFlag })}>
                  {COPY.bucket.edit}
                </button>
                <button
                  className={ghostButtonClass}
                  disabled={busy}
                  onClick={() => void run(() => api(`/api/vault/entries/${item.id}`, { method: 'DELETE' }), COPY.bucket.deleted)}
                >
                  {COPY.bucket.delete}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {full ? (
        <p className="text-sm text-amber-300">{COPY.errors.bucketFull}</p>
      ) : (
        <form onSubmit={submit} className="space-y-2">
          <label className="block text-sm">
            {COPY.bucket.textLabel}
            <input
              className={`${inputClass} mt-1`}
              value={draft.text}
              maxLength={BUCKET_TEXT_MAX}
              placeholder={COPY.bucket.placeholder}
              onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            />
            <InputWarning value={draft.text} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.aiFlag} onChange={(e) => setDraft({ ...draft, aiFlag: e.target.checked })} />
              {COPY.bucket.aiLabel}
            </label>
            <button className={buttonClass} disabled={busy || !draft.text.trim()}>
              {draft.id ? COPY.bucket.save : COPY.bucket.add}
            </button>
            {draft.id && (
              <button type="button" className={ghostButtonClass} onClick={() => setDraft({ id: null, text: '', aiFlag: false })}>
                {COPY.bucket.cancel}
              </button>
            )}
          </div>
        </form>
      )}
      {anyFlagged && <p className="text-sm text-violet-300">{COPY.bucket.aiNotice}</p>}
    </Card>
  );
}
