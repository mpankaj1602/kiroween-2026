import { useState } from 'react';
import { api, ApiError, type Me } from '../../api';
import { COPY, GHOST } from '../../copy';
import { formatDate } from '../../lib/format';
import { buttonClass, Card, ErrorText, ghostButtonClass } from '../Shell';

/**
 * Proof-of-life ping panel. The ping URL exists only in this component's memory right after
 * generation: the server stores a hash, so a reload cannot show it again.
 */
export function PingPanel({ me, onChanged }: { me: Me; onChanged: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const c = me.checkin;

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    }
  };

  const generate = () =>
    run(async () => {
      const res = await api<{ url: string }>('/api/settings/ping-token', { method: 'POST', body: {} });
      setUrl(res.url);
      setHidden(false);
      onChanged();
    });

  const revoke = () =>
    run(async () => {
      await api('/api/settings/ping-token', { method: 'DELETE' });
      setUrl(null);
      onChanged();
    });

  const copy = () =>
    run(async () => {
      if (!url) return;
      await navigator.clipboard.writeText(url);
      setHidden(true);
      setMessage(COPY.ping.urlCopied);
    });

  const simulate = () =>
    run(async () => {
      if (!url) return;
      await api(new URL(url).pathname, { method: 'POST', body: {} });
      onChanged();
    });

  const capReached = !!c && c.state !== 'ACTIVE' && c.state !== 'RELEASED' && c.lastPingAt !== null && Date.now() >= c.capAt;
  const daysSince = c ? Math.round((Date.now() - c.lastCheckinAt) / me.msPerDay) : 0;

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">
        <span aria-hidden="true">{GHOST} </span>
        {COPY.ping.heading}
      </h2>
      <p className="text-sm text-slate-400">{COPY.ping.explain}</p>

      {url && (
        <div className="space-y-2">
          <p className="text-sm text-slate-300">{COPY.ping.urlShownOnce}</p>
          <code
            data-testid="ping-url"
            className={`block break-all rounded bg-slate-950 p-2 text-xs ${hidden ? 'select-none blur-sm' : ''}`}
          >
            {url}
          </code>
          {!hidden && (
            <button className={ghostButtonClass} onClick={() => void copy()}>
              {COPY.ping.copy}
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button className={buttonClass} onClick={() => void generate()}>
          {me.hasPingToken ? COPY.ping.rotate : COPY.ping.generate}
        </button>
        {me.hasPingToken && (
          <button className={ghostButtonClass} onClick={() => void revoke()}>
            {COPY.ping.revoke}
          </button>
        )}
        {me.demoMode && me.hasPingToken && (
          <button className={ghostButtonClass} onClick={() => void simulate()} disabled={!url}>
            {COPY.ping.simulate}
          </button>
        )}
      </div>
      {me.demoMode && me.hasPingToken && !url && <p className="text-xs text-slate-500">{COPY.ping.simulateNeedsLink}</p>}

      {c && (
        <p className="text-sm text-slate-300">
          {c.lastPingAt === null ? COPY.ping.noPingsYet : COPY.ping.lastPing(formatDate(c.lastPingAt))}
        </p>
      )}
      {c && me.hasPingToken && <p className="text-sm text-slate-400">{COPY.ping.capMessage(formatDate(c.capAt))}</p>}
      {capReached && (
        <p role="alert" className="rounded bg-amber-500/10 p-3 text-sm text-amber-200">
          {COPY.ping.overdueCapReached(daysSince)}
        </p>
      )}
      {message && <p className="text-sm text-emerald-300">{message}</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}
