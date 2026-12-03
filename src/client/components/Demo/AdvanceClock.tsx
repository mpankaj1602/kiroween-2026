import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../../api';
import { COPY } from '../../copy';
import { buttonClass, Card, ErrorText, ghostButtonClass } from '../Shell';

/**
 * Demo only. Paused until the presenter presses "Start the clock", then runs the server's cron logic for this
 * owner every 2 seconds until paused. "Advance clock" runs it once, immediately.
 */
export function AdvanceClock({ onAdvanced }: { onAdvanced?: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const callback = useRef(onAdvanced);
  callback.current = onAdvanced;

  const advance = async () => {
    try {
      await api('/api/demo/advance-clock', { body: {} });
      setError(null);
      callback.current?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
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
        <button className={buttonClass} onClick={() => setRunning((r) => !r)} aria-pressed={running}>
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
