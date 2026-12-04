import { useCallback, useState } from 'react';
import { api, ApiError } from '../api';
import { COPY } from '../copy';
import { formatEventDate } from '../lib/format';
import { useCalavera } from './useCalavera';

/**
 * "Check in now", shared by the rail, the dock and Home. A success refreshes the owner, opens the calavera slot,
 * relights the candle (`count` changes) and announces the new due date. A failure leaves everything as it was.
 * `count` is this tab's check-ins; the calavera slot keeps its lines for the rest of the session.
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
  const calavera = useCalavera(opts.displayName, opts.vaultKey, count);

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

  return { busy, error, count, open, setOpen, calavera, run };
}

export type CheckInApi = ReturnType<typeof useCheckIn>;
