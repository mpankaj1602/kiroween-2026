import { useCallback, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { COPY } from '../copy';
import { formatEventDate } from '../lib/format';
import { useCalavera } from './useCalavera';

/**
 * "Check in now", shared by the rail, the dock and Home. A success refreshes the owner, opens the calavera
 * (the phone result card, or the "Your calavera" card on desktop Home), relights the candle (`count` changes)
 * and announces the new due date. A failure leaves everything as it was.
 * `count` is this tab's check-ins; the calavera keeps its lines for the rest of the session.
 */
export function useCheckIn(opts: {
  displayName: string | null;
  vaultKey: CryptoKey | null;
  demoMode: boolean;
  msPerDay: number;
  refresh: () => Promise<void>;
  announce: (text: string) => void;
}) {
  const { refresh, announce, demoMode, msPerDay } = opts;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [revealTick, setRevealTick] = useState(0);
  const pendingReveal = useRef(false);
  const calavera = useCalavera(opts.displayName, opts.vaultKey, count);
  /** Open the calavera and ask Home's "Your calavera" card to take focus (the rail's "Read it", "Show it again"). */
  const reveal = useCallback(() => {
    pendingReveal.current = true;
    setOpen(true);
    setRevealTick((n) => n + 1);
  }, []);
  /** True once per reveal. The Home card asks when it mounts and when a reveal arrives. */
  const takeReveal = useCallback(() => {
    const pending = pendingReveal.current;
    pendingReveal.current = false;
    return pending;
  }, []);

  const run = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ ok: boolean; dueAt: number; lastCheckinAt: number }>('/api/checkin', { body: {} });
      await refresh();
      setCount((n) => n + 1);
      setOpen(true);
      const when = demoMode ? COPY.status.dayLabel(Math.round((r.dueAt - r.lastCheckinAt) / msPerDay)) : formatEventDate(r.dueAt);
      announce(COPY.status.checkedIn(when));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    } finally {
      setBusy(false);
    }
  }, [refresh, announce, demoMode, msPerDay]);

  return { busy, error, count, open, setOpen, calavera, run, reveal, revealTick, takeReveal };
}

export type CheckInApi = ReturnType<typeof useCheckIn>;
