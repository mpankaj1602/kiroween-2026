import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError, b64encode, type EntryType } from '../../api';
import { COPY } from '../../copy';
import { encryptEntry } from '../../crypto/entries';
import type { EntryRow } from '../../hooks/useDecryptedEntries';
import { ESTATE_TYPES, isEstateType } from '../../../shared/entryTypes';
import { useOwner } from '../../owner/OwnerProvider';
import { useFirstSaveReminder } from '../Disclaimer';
import { Icon } from '../Frame/Icon';
import { InputWarning } from '../InputWarning';
import { ui } from '../ui';

interface Draft {
  entryType: EntryType | null;
  title: string;
  body: string;
  aiFlag: boolean;
}

/**
 * `/vault/new?type=T` and `/vault/:id`. Title and body are encrypted here; only ciphertext and metadata are sent.
 * From a Death Drill gap (`from=drill&gap=N`) it names the gap, offers a way back, and on save returns to the
 * report with that gap marked as added. An unknown type opens with no type chosen.
 */
export function EntryEditor({ rows, mode }: { rows: EntryRow[] | null; mode: 'new' | 'edit' }) {
  const { vault, entries, drill, announce } = useOwner();
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const reminder = useFirstSaveReminder();
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const title = useRef<HTMLInputElement>(null);
  const fromDrill = params.get('from') === 'drill';
  const gapNumber = Number(params.get('gap'));
  const gapIndex = Number.isInteger(gapNumber) && gapNumber > 0 ? gapNumber - 1 : null;
  const gap = fromDrill && gapIndex !== null ? drill.report?.gaps[gapIndex] : undefined;
  const typeParam = params.get('type');
  const existing = mode === 'edit' ? rows?.find((r) => r.dto.id === id) : undefined;

  const [draft, setDraft] = useState<Draft>({ entryType: isEstateType(typeParam) ? typeParam : null, title: '', body: '', aiFlag: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typeError, setTypeError] = useState(false);

  // Load the entry being edited once its row is decrypted; reset when the route changes to another entry.
  useEffect(() => {
    if (mode === 'edit' && existing?.plain) {
      setDraft({ entryType: existing.dto.entryType, title: existing.plain.title, body: existing.plain.body, aiFlag: existing.dto.aiFlag });
    }
  }, [mode, existing?.dto.id, existing?.plain]);
  useEffect(() => {
    if (mode === 'new') setDraft({ entryType: isEstateType(typeParam) ? typeParam : null, title: '', body: '', aiFlag: false });
  }, [mode, typeParam]);
  // A gap action lands with the type chosen: focus goes to the title.
  useEffect(() => {
    if (mode === 'new' && isEstateType(typeParam)) title.current?.focus();
  }, [mode, typeParam]);

  if (mode === 'edit' && rows && !existing) {
    return (
      <p role="alert" className={ui.error}>
        {COPY.vaultView.notFound}
      </p>
    );
  }
  if (mode === 'edit' && existing && !existing.plain) {
    return (
      <p role="alert" className={ui.error}>
        {COPY.errors.entryUnreadable}
      </p>
    );
  }

  const save = async () => {
    if (!vault.key || !draft.entryType) return;
    setBusy(true);
    setError(null);
    try {
      const { ciphertext, iv } = await encryptEntry(JSON.stringify({ title: draft.title, body: draft.body }), vault.key);
      const body = { entryType: draft.entryType, ciphertext: b64encode(ciphertext), iv: b64encode(iv), aiFlag: draft.aiFlag };
      let newId: string | null = null;
      if (mode === 'edit' && id) await api(`/api/vault/entries/${id}`, { method: 'PUT', body });
      else newId = (await api<{ id: string }>('/api/vault/entries', { body })).id;
      await entries.reload();
      announce('result', COPY.vault.saved);
      if (fromDrill && gapIndex !== null) {
        drill.markAdded(gapIndex, draft.title);
        navigate('/vault/drill', { state: { focusGap: gapIndex } });
      } else if (newId) {
        navigate(`/vault/${newId}`, { replace: true });
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.entryType) {
      setTypeError(true);
      return;
    }
    reminder.request(() => void save());
  };

  const remove = async () => {
    if (!id) return;
    setError(null);
    try {
      await api(`/api/vault/entries/${id}`, { method: 'DELETE' });
      await entries.reload();
      announce('result', COPY.vault.deleted);
      navigate('/vault');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  };

  return (
    <div>
      {reminder.element}
      {fromDrill && (
        <Link to="/vault/drill" className="mb-2 inline-flex min-h-11 items-center gap-1 font-bold">
          <Icon name="chevronLeft" size={18} />
          {COPY.vaultView.backToReport}
        </Link>
      )}
      <h1 ref={heading} id={titleId} className={ui.pageTitle}>
        {mode === 'new' ? COPY.vaultView.newHeading : COPY.vaultView.editHeading}
      </h1>
      {gap && <p className="m-0 mt-2 rounded-control border border-dashed border-plum-line px-3 py-2 text-[14.5px] text-bone">{COPY.vaultView.suggested(gap.text)}</p>}
      <form onSubmit={onSubmit} aria-labelledby={titleId} className="mt-4 space-y-4">
        <fieldset className="m-0 border-0 p-0" aria-describedby={typeError ? `${titleId}-type` : undefined}>
          <legend className={ui.label}>{COPY.vaultView.typeLegend}</legend>
          <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {ESTATE_TYPES.map((t) => (
              <label key={t} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control border border-hairline px-3 text-[14.5px] text-bone has-[:checked]:border-marigold">
                <input
                  type="radio"
                  name="entry-type"
                  value={t}
                  checked={draft.entryType === t}
                  onChange={() => {
                    setDraft({ ...draft, entryType: t });
                    setTypeError(false);
                  }}
                  className="h-4 w-4 accent-marigold"
                />
                {COPY.vault.types[t]}
              </label>
            ))}
          </div>
          {typeError && (
            <p id={`${titleId}-type`} role="alert" className={`${ui.error} mt-1.5`}>
              {COPY.vaultView.chooseType}
            </p>
          )}
        </fieldset>
        <label className="block">
          <span className={ui.label}>{COPY.vault.titleLabel}</span>
          <input ref={title} className={`${ui.input} mt-1.5`} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required />
          <InputWarning value={draft.title} />
        </label>
        <label className="block">
          <span className={ui.label}>{COPY.vault.bodyLabel}</span>
          <textarea className={`${ui.input} mt-1.5 h-40`} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          <InputWarning value={draft.body} />
        </label>
        <label className="flex min-h-11 items-center gap-2.5 text-[14.5px] text-bone">
          <input type="checkbox" checked={draft.aiFlag} onChange={(e) => setDraft({ ...draft, aiFlag: e.target.checked })} className="h-4 w-4 accent-marigold" />
          {COPY.vault.aiFlagLabel}
        </label>
        {draft.aiFlag && <p className="m-0 text-[14px] text-jade">{COPY.vault.aiFlagNotice}</p>}
        {error && (
          <p role="alert" className={ui.error}>
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={ui.primary} disabled={busy || !vault.key}>
            {COPY.vault.save}
          </button>
          <Link to={fromDrill ? '/vault/drill' : '/vault'} className={`${ui.outline} no-underline`}>
            {COPY.vault.cancel}
          </Link>
          {mode === 'edit' && (
            <button type="button" className={`${ui.textButton} ml-auto`} onClick={() => void remove()}>
              {COPY.vault.delete}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
