import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type ContactDto, type Me } from '../api';
import { COPY } from '../copy';
import type { VaultKeyApi } from '../hooks/useVaultKey';
import { buildMailto, fetchShareHex, setupContacts } from '../lib/setupContacts';
import { ui } from './ui';
import { GhostSvg } from './Visual/GhostSvg';

const MIN = 3;
const MAX = 5;

export function ContactSetup({ vault, me, onRekeyed }: { vault: VaultKeyApi; me: Me; onRekeyed: () => void }) {
  const [contacts, setContacts] = useState<ContactDto[] | null>(null);
  const [thresholdK, setThresholdK] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [emails, setEmails] = useState<string[]>(['', '', '']);
  const [k, setK] = useState(2);
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ contacts: ContactDto[]; thresholdK: number | null }>('/api/contacts');
      setContacts(r.contacts);
      setThresholdK(r.thresholdK);
      if (r.contacts.length === 0) setEditing(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const cleaned = emails.map((e) => e.trim().toLowerCase());
  const valid =
    cleaned.length >= MIN &&
    cleaned.every((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) &&
    new Set(cleaned).size === cleaned.length &&
    k >= 2 &&
    k <= cleaned.length &&
    passphrase.length > 0;

  const confirm = async () => {
    if (!vault.key) return;
    if (contacts && contacts.length > 0 && !window.confirm(COPY.contacts.rekeyWarning)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await setupContacts({
        currentKey: vault.key,
        passphrase,
        emails: cleaned,
        k,
        demoOwnerId: me.demoMode ? me.ownerId : undefined,
      });
      vault.replaceKey(result.newKey);
      setPassphrase('');
      setEditing(false);
      setNotice(COPY.contacts.deliverySuccess);
      await load();
      onRekeyed();
    } catch (e) {
      // A wrong passphrase makes AES-KW reject; any other failure is reported plainly.
      setError(e instanceof ApiError ? e.message : COPY.errors.wrongPassphrase);
    } finally {
      setBusy(false);
    }
  };

  const shareFor = async (c: ContactDto) => {
    if (!vault.key) throw new Error('locked');
    return fetchShareHex(c.id, vault.key);
  };

  const sendWithMailApp = async (c: ContactDto) => {
    setError(null);
    try {
      const share = await shareFor(c);
      const name = me.displayName || me.email || COPY.contacts.ownerFallbackName;
      const body = COPY.contacts.mailBody(name, share, `${window.location.origin}/release`);
      window.location.href = buildMailto(c.email, COPY.contacts.mailSubject(name), body);
    } catch {
      setError(COPY.errors.decryptionFailed);
    }
  };

  const copyShare = async (c: ContactDto) => {
    setError(null);
    try {
      await navigator.clipboard.writeText(await shareFor(c));
      setNotice(COPY.contacts.shareCopied);
    } catch {
      setError(COPY.errors.copyFailed);
    }
  };

  const markSent = async (c: ContactDto) => {
    try {
      await api(`/api/contacts/${c.id}/mark-sent`, { body: {} });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  };

  const setEmailAt = (i: number, v: string) => setEmails(emails.map((e, j) => (i === j ? v : e)));

  return (
    <div id="contacts" className="space-y-4">
      <p className="m-0 text-[14px] text-bone-muted">{COPY.contacts.shareViaEmailOnly}</p>
      {error && (
        <p role="alert" className={ui.error}>
          {error}
        </p>
      )}
      <div role="status">{notice && <p className={ui.success}>{notice}</p>}</div>

      {contacts?.length === 0 && !editing && (
        <p className="m-0 flex items-start gap-3 text-[15px] text-bone">
          <GhostSvg size={36} />
          {COPY.contacts.empty}
        </p>
      )}

      {contacts && contacts.length > 0 && (
        <ul className="m-0 list-none p-0" data-testid="contact-list">
          {contacts.map((c) => (
            <li key={c.id} className="border-t border-hairline py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="break-all text-[15px] font-bold text-bone">{c.email}</span>
                <span className={`text-[13.5px] font-bold ${c.deliveryStatus === 'sent' ? 'text-jade' : 'text-marigold'}`}>
                  {c.deliveryStatus === 'sent' ? COPY.contacts.sentTick : COPY.contacts.statusPending}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={ui.outline} onClick={() => void sendWithMailApp(c)} disabled={!vault.key}>
                  {COPY.contacts.sendWithMailApp}
                </button>
                <button type="button" className={ui.outline} onClick={() => void copyShare(c)} disabled={!vault.key}>
                  {COPY.contacts.copyShare}
                </button>
                {c.deliveryStatus !== 'sent' && (
                  <button type="button" className={ui.outline} onClick={() => void markSent(c)}>
                    {COPY.contacts.markSent}
                  </button>
                )}
              </div>
              {c.deliveryStatus !== 'sent' && <p className="m-0 mt-2 text-[13.5px] text-bone-muted">{COPY.contacts.notSentYet}</p>}
            </li>
          ))}
        </ul>
      )}

      {contacts && contacts.length > 0 && thresholdK && !editing && (
        <button
          type="button"
          className={ui.outline}
          onClick={() => {
            setEmails(contacts.map((c) => c.email));
            setK(thresholdK);
            setEditing(true);
          }}
        >
          {COPY.contacts.change}
        </button>
      )}

      {editing && (
        <form
          className={`${ui.panel} space-y-3 p-4`}
          onSubmit={(e) => {
            e.preventDefault();
            void confirm();
          }}
        >
          {emails.map((email, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="email"
                aria-label={`${COPY.contacts.emailLabel} ${i + 1}`}
                className={ui.input}
                value={email}
                onChange={(e) => setEmailAt(i, e.target.value)}
                placeholder={COPY.signIn.emailPlaceholder}
              />
              {emails.length > MIN && (
                <button type="button" className={ui.textButton} onClick={() => setEmails(emails.filter((_, j) => j !== i))}>
                  {COPY.contacts.remove}
                </button>
              )}
            </div>
          ))}
          {emails.length < MAX && (
            <button type="button" className={ui.outline} onClick={() => setEmails([...emails, ''])}>
              {COPY.contacts.addContact}
            </button>
          )}
          <label className="block">
            <span className={ui.label}>{COPY.contacts.thresholdLabel}</span>
            <select className={`${ui.input} mt-1.5 max-w-[120px]`} value={k} onChange={(e) => setK(Number(e.target.value))}>
              {Array.from({ length: Math.max(emails.length - 1, 1) }, (_, i) => i + 2).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={ui.label}>{COPY.contacts.passphraseLabel}</span>
            <input type="password" className={`${ui.input} mt-1.5`} value={passphrase} onChange={(e) => setPassphrase(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={ui.primary} disabled={!valid || busy || !vault.key}>
              {busy ? COPY.passphrase.working : COPY.contacts.confirm}
            </button>
            {contacts && contacts.length > 0 && (
              <button type="button" className={ui.outline} onClick={() => setEditing(false)}>
                {COPY.vault.cancel}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
