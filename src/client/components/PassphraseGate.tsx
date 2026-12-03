import { useState, type FormEvent, type ReactNode } from 'react';
import { COPY, GHOST } from '../copy';
import type { VaultKeyApi } from '../hooks/useVaultKey';
import { buttonClass, Card, ErrorText, inputClass } from './Shell';
import { DEMO_PASSPHRASE } from '../lib/seedDemo';

/** Blocks children until the Vault_Key is unwrapped (or created) in this browser. */
export function PassphraseGate({ vault, demo, children }: { vault: VaultKeyApi; demo: boolean; children: ReactNode }) {
  // Judge demo: pre-filled, so the judge only presses the unlock button.
  const [passphrase, setPassphrase] = useState(demo ? DEMO_PASSPHRASE : '');
  if (vault.status === 'unlocked') return <>{children}</>;
  if (vault.status === 'loading') return <p className="text-slate-400">{COPY.app.loading}</p>;
  if (vault.status === 'error') return <ErrorText>{vault.error}</ErrorText>;

  const setupMode = vault.status === 'needs-setup';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passphrase) return;
    await (setupMode ? vault.setup(passphrase) : vault.unlock(passphrase));
  };

  return (
    <Card id="passphrase">
      <form onSubmit={submit} className="space-y-3">
        <h2 className="text-lg font-semibold">
          <span aria-hidden="true">{GHOST} </span>
          {setupMode ? COPY.passphrase.setHeading : COPY.passphrase.heading}
        </h2>
        {setupMode && <p className="text-sm text-slate-400">{COPY.passphrase.setHint}</p>}
        {demo && <p className="rounded bg-violet-900/50 px-3 py-2 text-sm font-medium">{COPY.demo.passphraseLabel}</p>}
        <label className="block text-sm">
          {COPY.passphrase.label}
          <input
            type="password"
            autoComplete={setupMode ? 'new-password' : 'current-password'}
            className={`${inputClass} mt-1`}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            autoFocus
          />
        </label>
        {vault.error && <ErrorText>{vault.error}</ErrorText>}
        <button className={buttonClass} disabled={vault.busy || !passphrase}>
          {vault.busy ? COPY.passphrase.working : setupMode ? COPY.passphrase.setSubmit : COPY.passphrase.submit}
        </button>
      </form>
    </Card>
  );
}
