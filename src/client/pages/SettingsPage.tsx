import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { COPY } from '../copy';
import { PingPanel } from '../components/CheckIn/PingPanel';
import { ui } from '../components/ui';
import { useSignOut } from '../hooks/useSignOut';
import { useOwner } from '../owner/OwnerProvider';

const INTERVALS = [7, 14, 30, 60, 90];

/**
 * Settings, in one quiet place: the check-in rhythm, demo mode (its rules are the server's), the disclaimer,
 * the proof-of-life ping under Advanced, and sign out.
 */
export default function SettingsPage() {
  const { me, refresh, vault } = useOwner();
  const signOut = useSignOut(vault);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setError(null);
    setMessage(null);
    try {
      await fn();
      setMessage(ok);
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  };

  const section = 'border-t border-hairline pt-5';
  return (
    <div className="max-w-[640px] space-y-5">
      <h1 className={ui.pageTitle}>{COPY.settings.heading}</h1>
      <div role="status">{message && <p className={ui.success}>{message}</p>}</div>
      {error && (
        <p role="alert" className={ui.error}>
          {error}
        </p>
      )}

      <section id="rhythm" aria-labelledby="rhythm-h" className="scroll-mt-4">
        <h2 id="rhythm-h" className={ui.sectionTitle}>
          {COPY.settingsView.rhythmHeading}
        </h2>
        <label className="mt-3 block">
          <span className={ui.label}>{COPY.checkin.intervalLabel}</span>
          <select
            className={`${ui.input} mt-1.5 max-w-xs`}
            value={me.checkin?.intervalDays ?? 30}
            onChange={(e) =>
              void run(() => api('/api/settings/interval', { method: 'PUT', body: { intervalDays: Number(e.target.value) } }), COPY.checkin.intervalSaved)
            }
          >
            {INTERVALS.map((d) => (
              <option key={d} value={d}>
                {COPY.checkin.intervalOption(d)}
              </option>
            ))}
          </select>
        </label>
        <p className="m-0 mt-2 text-[14px] text-bone-muted">{COPY.settingsView.rhythmHelp}</p>
      </section>

      <section aria-labelledby="demo-h" className={section}>
        <h2 id="demo-h" className={ui.sectionTitle}>
          {COPY.settingsView.demoHeading}
        </h2>
        <label className="mt-3 flex min-h-11 items-center gap-2.5 text-[15px] text-bone">
          <input
            type="checkbox"
            className="h-4 w-4 accent-marigold"
            checked={me.demoMode}
            onChange={(e) => void run(() => api('/api/settings/demo-mode', { method: 'PUT', body: { enabled: e.target.checked } }), COPY.settings.demoSaved)}
          />
          {COPY.settings.demoModeLabel}
        </label>
        <p className="m-0 mt-1 text-[14px] text-bone-muted">{COPY.settingsView.demoHelp}</p>
      </section>

      <section aria-labelledby="disc-h" className={section}>
        <h2 id="disc-h" className={ui.sectionTitle}>
          {COPY.settingsView.disclaimerHeading}
        </h2>
        <p className="m-0 mt-2 text-[14.5px] text-bone">
          {COPY.disclaimer.footerSummary} <Link to="/disclaimer">{COPY.disclaimer.footerLink}</Link>
        </p>
      </section>

      <details className={`${section} group`}>
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-display soft text-[21px] font-semibold text-bone">
          {COPY.settingsView.advanced}
        </summary>
        <div className="mt-3">
          <PingPanel me={me} onChanged={() => void refresh()} />
        </div>
      </details>

      <section aria-labelledby="account-h" className={section}>
        <h2 id="account-h" className={ui.sectionTitle}>
          {COPY.settingsView.accountHeading}
        </h2>
        <p className="m-0 mt-2 text-[14.5px] text-bone-muted">{me.email ? COPY.settingsView.signedInAs(me.email) : COPY.frame.demoAccount}</p>
        <button type="button" className={`${ui.outline} mt-3`} onClick={() => void signOut()}>
          {COPY.frame.signOut}
        </button>
      </section>
    </div>
  );
}
