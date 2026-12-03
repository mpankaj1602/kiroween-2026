import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../../api';
import { COPY } from '../../copy';
import { buttonClass, Card, ErrorText, ghostButtonClass } from '../Shell';

/**
 * Demo only. Paused until the presenter presses "Start the clock". Starting first checks in through the
 * existing route (no calavera) and waits for the refreshed owner state, so the candle starts full. Then it runs
 * the server's cron logic for this owner every 2 seconds until paused. "Advance clock" runs it once, immediately.
 * The running state is owned by the page and shared with the check-in banner.
 */
export function AdvanceClock({
  running,
  onRunningChange,
  onAdvanced,
}: {
  running: boolean;
  onRunningChange: (running: boolean) => void;
  onAdvanced?: () => void | Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const callback = useRef(onAdvanced);
  callback.current = onAdvanced;

  const advance = async () => {
    try {
      await api('/api/demo/advance-clock', { body: {} });
      setError(null);
      await callback.current?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  };

  const toggle = async () => {
    if (running) {
      onRunningChange(false);
      return;
    }
    setStarting(true);
    setError(null);
    try {
      await api('/api/checkin', { body: {} });
      await callback.current?.();
      onRunningChange(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => void advance(), 2000);
    return () => clearInterval(id);
  }, [running]);

  return (
    <Card id="advance-clock" className="space-y-2">
      <p className="text-sm text-slate-400">{COPY.demo.advanceExplain}</p>
      <div className="flex flex-wrap gap-2">
        <button className={buttonClass} onClick={() => void toggle()} aria-pressed={running} disabled={starting}>
          {running ? COPY.demo.pauseClock : COPY.demo.startClock}
        </button>
        <button className={ghostButtonClass} onClick={() => void advance()}>
          {COPY.demo.advanceClock}
        </button>
      </div>
      {running && <p className="text-xs text-slate-400">{COPY.demo.clockRunning}</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}
