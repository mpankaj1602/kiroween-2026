import { useState } from 'react';
import { api, ApiError, type Me } from '../api';
import { COPY } from '../copy';
import { Card, ErrorText, inputClass } from './Shell';

const INTERVALS = [7, 14, 30, 60, 90];

/** Check-in interval and demo-mode toggle. */
export function SettingsPanel({ me, onChanged }: { me: Me; onChanged: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setError(null);
    setMessage(null);
    try {
      await fn();
      setMessage(ok);
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  };

  return (
    <Card id="settings" className="space-y-3">
      <h2 className="text-lg font-semibold">{COPY.settings.heading}</h2>
      <label className="block text-sm">
        {COPY.checkin.intervalLabel}
        <select
          className={`${inputClass} mt-1`}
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
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={me.demoMode}
          onChange={(e) => void run(() => api('/api/settings/demo-mode', { method: 'PUT', body: { enabled: e.target.checked } }), COPY.settings.demoSaved)}
        />
        {COPY.settings.demoModeLabel}
      </label>
      {message && <p className="text-sm text-emerald-300">{message}</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}
