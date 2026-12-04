import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { isEstateType } from '../../shared/entryTypes';
import { api, ApiError, b64decode, b64encode, type EntryDto, type EntryPlain, type EntryType, type EstateEntryDto } from '../api';
import { COPY, GHOST } from '../copy';
import { decryptEntry, encryptEntry } from '../crypto/entries';
import { useFirstSaveReminder } from './Disclaimer';
import { InputWarning } from './InputWarning';
import { buttonClass, Card, ErrorText, ghostButtonClass, inputClass } from './Shell';

interface Row {
  dto: EstateEntryDto;
  plain: EntryPlain | null; // null when decryption failed
}

const TYPES: EntryType[] = ['letter', 'account', 'wish', 'contact'];

interface Draft {
  id: string | null;
  entryType: EntryType;
  title: string;
  body: string;
  aiFlag: boolean;
}

const EMPTY: Draft = { id: null, entryType: 'letter', title: '', body: '', aiFlag: false };

export function VaultEditor({
  vaultKey,
  reloadSignal = 0,
  onCount,
}: {
  vaultKey: CryptoKey;
  reloadSignal?: number;
  /** Reports how many estate entries there are, after every load. Used by the setup guide only. */
  onCount?: (count: number) => void;
}) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reminder = useFirstSaveReminder();
  const onCountRef = useRef(onCount);
  onCountRef.current = onCount;

  const load = useCallback(async () => {
    try {
      const { entries } = await api<{ entries: EntryDto[] }>('/api/vault/entries');
      // "Before I die" items live in the same table but have their own list.
      const estate = entries.filter((e): e is EstateEntryDto => isEstateType(e.entryType));
      const decoded = await Promise.all(
        estate.map(async (dto): Promise<Row> => {
          try {
            const text = await decryptEntry(b64decode(dto.ciphertext), b64decode(dto.iv), vaultKey);
            return { dto, plain: JSON.parse(text) as EntryPlain };
          } catch {
            return { dto, plain: null };
          }
        }),
      );
      setRows(decoded);
      onCountRef.current?.(decoded.length);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  }, [vaultKey]);

  useEffect(() => {
    void load();
  }, [load, reloadSignal]);

  // `/vault/new?type=T` (old `/vault?new=T` links redirect here): open an empty draft of that type.
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname !== '/vault/new') return;
    const t = params.get('type');
    if (t && isEstateType(t)) {
      setDraft({ ...EMPTY, entryType: t });
      document.getElementById('vault-editor')?.scrollIntoView({ block: 'start' });
    }
  }, [pathname, params]);

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      // Title and body are encrypted here; only ciphertext and metadata are sent.
      const { ciphertext, iv } = await encryptEntry(JSON.stringify({ title: draft.title, body: draft.body }), vaultKey);
      const body = { entryType: draft.entryType, ciphertext: b64encode(ciphertext), iv: b64encode(iv), aiFlag: draft.aiFlag };
      if (draft.id) await api(`/api/vault/entries/${draft.id}`, { method: 'PUT', body });
      else await api('/api/vault/entries', { body });
      setDraft(null);
      setMessage(COPY.vault.saved);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    reminder.request(() => void save());
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await api(`/api/vault/entries/${id}`, { method: 'DELETE' });
      setMessage(COPY.vault.deleted);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  };

  return (
    <Card id="vault-editor" className="space-y-4">
      {reminder.element}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{COPY.vault.heading}</h2>
        {!draft && (
          <button className={buttonClass} onClick={() => { setMessage(null); setDraft({ ...EMPTY }); }}>
            {COPY.vault.addEntry}
          </button>
        )}
      </div>

      {message && <p className="text-sm text-emerald-300">{message}</p>}
      {error && <ErrorText>{error}</ErrorText>}

      {draft && (
        <form onSubmit={onSubmit} className="space-y-3 rounded-lg border border-slate-700 p-4">
          <label className="block text-sm">
            {COPY.vault.typeLabel}
            <select
              className={`${inputClass} mt-1`}
              value={draft.entryType}
              onChange={(e) => setDraft({ ...draft, entryType: e.target.value as EntryType })}
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {COPY.vault.types[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            {COPY.vault.titleLabel}
            <input
              className={`${inputClass} mt-1`}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              required
            />
            <InputWarning value={draft.title} />
          </label>
          <label className="block text-sm">
            {COPY.vault.bodyLabel}
            <textarea
              className={`${inputClass} mt-1 h-32`}
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            />
            <InputWarning value={draft.body} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.aiFlag} onChange={(e) => setDraft({ ...draft, aiFlag: e.target.checked })} />
            {COPY.vault.aiFlagLabel}
          </label>
          {draft.aiFlag && <p className="text-sm text-violet-300">{COPY.vault.aiFlagNotice}</p>}
          <div className="flex gap-2">
            <button className={buttonClass} disabled={busy}>
              {COPY.vault.save}
            </button>
            <button type="button" className={ghostButtonClass} onClick={() => setDraft(null)}>
              {COPY.vault.cancel}
            </button>
          </div>
        </form>
      )}

      {rows === null && <p className="text-slate-400">{COPY.app.loading}</p>}
      {rows?.length === 0 && !draft && (
        <p className="text-slate-300">
          <span aria-hidden="true">{GHOST} </span>
          {COPY.vault.empty}
        </p>
      )}
      <ul className="space-y-2">
        {rows?.map(({ dto, plain }) => (
          <li key={dto.id} className="rounded-lg border border-slate-800 p-3" data-testid="vault-entry">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  {COPY.vault.types[dto.entryType]}
                  {dto.aiFlag && <span className="ml-2 rounded bg-violet-800 px-1.5 py-0.5 normal-case text-violet-100">{COPY.vault.aiFlagBadge}</span>}
                </p>
                <p className="font-medium">{plain ? plain.title : COPY.errors.entryUnreadable}</p>
                {plain && <p className="whitespace-pre-wrap text-sm text-slate-300">{plain.body}</p>}
              </div>
              <div className="flex shrink-0 gap-2">
                {plain && (
                  <button
                    className={ghostButtonClass}
                    onClick={() => {
                      setMessage(null);
                      setDraft({ id: dto.id, entryType: dto.entryType, title: plain.title, body: plain.body, aiFlag: dto.aiFlag });
                    }}
                  >
                    {COPY.vault.edit}
                  </button>
                )}
                <button className={ghostButtonClass} onClick={() => void remove(dto.id)}>
                  {COPY.vault.delete}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
