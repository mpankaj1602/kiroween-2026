import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type CheckinInfo } from '../api';
import { COPY } from '../copy';

/**
 * Demo only. Paused until the visitor presses "Start the clock". Starting first restarts the countdown through
 * `/api/demo/restart-clock` (the CHECKIN transition, but not a check-in: no calavera, no count) and waits for
 * the refreshed owner state, so the candle starts full. Then it runs the
 * server's cron logic for this owner every 2 seconds until paused. "Advance clock" runs it once.
 * It lives in the owner layout, so the clock keeps ticking while the visitor moves between views,
 * and it pauses by itself once the vault is released.
 */
export function useDemoClock(state: CheckinInfo['state'] | null, refresh: () => Promise<void>) {
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  const advance = useCallback(async () => {
    try {
      await api('/api/demo/advance-clock', { body: {} });
      setError(null);
      await refreshRef.current();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  }, []);

  const start = useCallback(async () => {
    setStarting(true);
    setError(null);
    try {
      // Restart the countdown without counting a check-in (spec 5).
      await api('/api/demo/restart-clock', { body: {} });
      await refreshRef.current();
      setRunning(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    } finally {
      setStarting(false);
    }
  }, []);

  const pause = useCallback(() => setRunning(false), []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => void advance(), 2000);
    return () => clearInterval(id);
  }, [running, advance]);

  useEffect(() => {
    if (state === 'RELEASED') setRunning(false);
  }, [state]);

  return { running, starting, error, start, pause, advance };
}

export type DemoClock = ReturnType<typeof useDemoClock>;
