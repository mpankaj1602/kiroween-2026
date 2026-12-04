import { useEffect, useState } from 'react';
import { api, ApiError, type Me } from '../api';
import { COPY, GHOST } from '../copy';
import { formatDate, formatDuration } from '../lib/format';
import { buttonClass, Card, ErrorText } from './Shell';
import { Calavera } from './Calavera';
import { createAndSeedDemo } from '../lib/seedDemo';
import { Candle } from './Visual/Candle';
import { Marigolds } from './Visual/Marigolds';
import { candleView } from '../lib/candle';

export function CheckInBanner({
  me,
  onChanged,
  vaultKey,
  clockRunning = false,
}: {
  me: Me;
  onChanged: () => void;
  vaultKey: CryptoKey | null;
  /** Demo only: whether the demo clock is ticking. Shared with AdvanceClock by the page. */
  clockRunning?: boolean;
}) {
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkins, setCheckins] = useState(0); // remounts the calavera after every check-in

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const c = me.checkin;
  if (!c) return null;

  const warning = c.state === 'OVERDUE' || c.state === 'FINAL_REMINDER' || c.state === 'GRACE';
  const releaseAt = c.graceStartAt !== null ? c.graceStartAt + c.intervalDays * me.msPerDay : null;
  const view = candleView(c, now, { demoMode: me.demoMode, running: clockRunning });

  const checkIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/checkin', { body: {} });
      setMessage(COPY.checkin.done);
      setCheckins((n) => n + 1);
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    } finally {
      setBusy(false);
    }
  };

  // Demo only: a fresh throwaway vault. A full page load drops the old in-memory vault key.
  const freshDemo = async () => {
    setBusy(true);
    setError(null);
    try {
      await createAndSeedDemo();
      window.location.assign('/vault');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
      setBusy(false);
    }
  };

  return (
    <Card id="checkin" className={warning ? 'border-amber-500' : ''}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Candle fraction={view.fraction} mode={view.mode} relight={checkins} />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">
              <span aria-hidden="true">{GHOST} </span>
              {COPY.checkin.heading}
            </h2>
            <p className="text-sm text-slate-300" data-testid="checkin-state">
              {COPY.checkin.stateLabels[c.state]}
            </p>
            <p className="flex items-center gap-2 text-[13px] text-bone-muted">
              <Marigolds count={c.checkinCount ?? 0} />
              {(me.demoMode ? COPY.status.checkinsDemo : COPY.status.checkins)(c.checkinCount ?? 0)}
            </p>
            {c.state === 'RELEASED' ? null : view.paused ? (
              <p className="text-sm text-slate-400" data-testid="clock-paused">
                {COPY.candle.pausedLabel}
              </p>
            ) : (
              <p className="text-sm text-slate-400">
                {COPY.checkin.nextDue(formatDate(c.dueAt))} {c.state === 'ACTIVE' && COPY.checkin.timeLeft(formatDuration(c.dueAt - now, me.demoMode))}
              </p>
            )}
          </div>
        </div>
        {c.state !== 'RELEASED' && (
          <button className={buttonClass} onClick={() => void checkIn()} disabled={busy}>
            {COPY.checkin.button}
          </button>
        )}
      </div>
      {c.state !== 'ACTIVE' && c.state !== 'RELEASED' && (
        <p role="alert" className="mt-3 rounded bg-amber-500/10 p-3 text-sm text-amber-200">
          {COPY.checkin.warning[c.state]}
          {c.state === 'GRACE' && releaseAt !== null && <> {COPY.checkin.releaseIn(formatDuration(releaseAt - now, me.demoMode))}</>}
        </p>
      )}
      {c.state === 'RELEASED' && !me.demoMode && <p role="alert" className="mt-3 text-sm text-rose-300">{COPY.errors.alreadyReleased}</p>}
      {c.state === 'RELEASED' && me.demoMode && (
        <div className="mt-3 space-y-2">
          <p role="alert" className="text-sm text-rose-300">{COPY.demo.releasedDemo}</p>
          <button className={buttonClass} onClick={() => void freshDemo()} disabled={busy}>
            {busy ? COPY.demo.seeding : COPY.demo.freshDemo}
          </button>
        </div>
      )}
      {message && <p className="mt-2 text-sm text-emerald-300">{message}</p>}
      {checkins > 0 && <Calavera key={checkins} displayName={me.displayName} vaultKey={vaultKey} />}
      {c.state !== 'RELEASED' && <p className="mt-3 text-xs text-slate-400">{COPY.calavera.aiDisclosure}</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}
