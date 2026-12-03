import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../../api';
import { COPY } from '../../copy';
import { buttonClass, Card, ErrorText } from '../Shell';

/** Demo only. Runs the server's cron logic for this owner every 2 seconds while mounted, or immediately on click. */
export function AdvanceClock({ onAdvanced }: { onAdvanced?: () => void }) {
  const [error, setError] = useState<string | null>(null);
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
    const id = setInterval(() => void advance(), 2000);
    return () => clearInterval(id);
  }, []);

  return (
    <Card id="advance-clock" className="space-y-2">
      <p className="text-sm text-slate-400">{COPY.demo.advanceExplain}</p>
      <button className={buttonClass} onClick={() => void advance()}>
        {COPY.demo.advanceClock}
      </button>
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}
