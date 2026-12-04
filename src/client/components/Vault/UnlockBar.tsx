import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { COPY } from '../../copy';
import { DEMO_PASSPHRASE } from '../../lib/seedDemo';
import { useOwner } from '../../owner/OwnerProvider';
import { ui } from '../ui';

/**
 * The inline Unlock bar at the top of views that need the vault key (Vault, Keepers). Never a modal, never over
 * "Check in now". It names what will open when it has a target. In the demo the passphrase is pre-filled, so
 * unlocking is one press. Before the vault has a key, it offers the passphrase setup instead.
 * Renders nothing once the vault is unlocked.
 */
export function UnlockBar({ intent }: { intent?: string }) {
  const { me, vault } = useOwner();
  const [passphrase, setPassphrase] = useState(me.demoMode ? DEMO_PASSPHRASE : '');
  const field = useRef<HTMLInputElement>(null);
  const id = useId();
  const setupMode = vault.status === 'needs-setup';

  // A wrong passphrase: the inline error appears and focus goes back to the field.
  useEffect(() => {
    if (vault.error && vault.status !== 'unlocked') field.current?.focus();
  }, [vault.error, vault.status]);

  if (vault.status === 'unlocked') return null;
  if (vault.status === 'loading') return <p className="m-0 text-bone-muted">{COPY.app.loading}</p>;
  if (vault.status === 'error')
    return (
      <p role="alert" className={ui.error}>
        {vault.error}
      </p>
    );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passphrase) return;
    await (setupMode ? vault.setup(passphrase) : vault.unlock(passphrase));
  };

  return (
    <form id="passphrase" data-tour="unlock" onSubmit={submit} className={`${ui.panel} p-4`} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="m-0 text-[16px] font-bold text-bone">
        {setupMode ? COPY.passphrase.setHeading : (intent ?? COPY.unlock.locked)}
      </h2>
      {setupMode && <p className="m-0 mt-1 text-[14px] text-bone-muted">{COPY.passphrase.setHint}</p>}
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="min-w-[200px] flex-1">
          <span className={ui.label}>
            {COPY.passphrase.label}
            {me.demoMode && !setupMode && <span className="font-normal text-bone-muted"> · {COPY.unlock.demoFilled}</span>}
          </span>
          <input
            ref={field}
            type="password"
            autoComplete={setupMode ? 'new-password' : 'current-password'}
            className={`${ui.input} mt-1.5`}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            aria-invalid={vault.error ? true : undefined}
            aria-describedby={vault.error ? `${id}-err` : undefined}
          />
        </label>
        <button type="submit" className={ui.primary} disabled={vault.busy || !passphrase}>
          {vault.busy ? COPY.passphrase.working : setupMode ? COPY.passphrase.setSubmit : COPY.unlock.submit}
        </button>
      </div>
      {vault.error && (
        <p id={`${id}-err`} role="alert" className={`${ui.error} mt-2`}>
          {vault.error}
        </p>
      )}
      {!setupMode && (
        <details className="mt-2 text-[14px] text-bone-muted">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-marigold">{COPY.unlock.why}</summary>
          <p className="m-0 pb-1">{COPY.unlock.whyText}</p>
        </details>
      )}
    </form>
  );
}
