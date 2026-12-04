import { useState } from 'react';
import { api, ApiError, type Me } from '../../api';
import { COPY } from '../../copy';
import { formatDate } from '../../lib/format';
import { ui } from '../ui';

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
    <div id="ping" className="space-y-3">
      <h3 className="m-0 text-[16px] font-bold text-bone">{COPY.ping.heading}</h3>
      <p className="m-0 text-[14.5px] text-bone-muted">{COPY.ping.explain}</p>

      {url && (
        <div className="space-y-2">
          <p className="m-0 text-[14px] text-bone">{COPY.ping.urlShownOnce}</p>
          <code
            data-testid="ping-url"
            className={`block break-all rounded-control border border-hairline bg-night p-2.5 font-mono text-[13px] text-bone ${hidden ? 'select-none blur-sm' : ''}`}
          >
            {url}
          </code>
          {!hidden && (
            <button type="button" className={ui.outline} onClick={() => void copy()}>
              {COPY.ping.copy}
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={ui.outline} onClick={() => void generate()}>
          {me.hasPingToken ? COPY.ping.rotate : COPY.ping.generate}
        </button>
        {me.hasPingToken && (
          <button type="button" className={ui.outline} onClick={() => void revoke()}>
            {COPY.ping.revoke}
          </button>
        )}
        {me.demoMode && me.hasPingToken && (
          <button type="button" className={ui.outline} onClick={() => void simulate()} disabled={!url}>
            {COPY.ping.simulate}
          </button>
        )}
      </div>
      {me.demoMode && me.hasPingToken && !url && <p className="m-0 text-[13px] text-bone-muted">{COPY.ping.simulateNeedsLink}</p>}

      {c && <p className="m-0 text-[14px] text-bone">{c.lastPingAt === null ? COPY.ping.noPingsYet : COPY.ping.lastPing(formatDate(c.lastPingAt))}</p>}
      {c && me.hasPingToken && <p className="m-0 text-[14px] text-bone-muted">{COPY.ping.capMessage(formatDate(c.capAt))}</p>}
      {capReached && (
        <p role="alert" className="m-0 rounded-control border border-dashed border-coral px-3 py-2 text-[14px] text-coral">
          {COPY.ping.overdueCapReached(daysSince)}
        </p>
      )}
      <div role="status">{message && <p className={ui.success}>{message}</p>}</div>
      {error && (
        <p role="alert" className={ui.error}>
          {error}
        </p>
      )}
    </div>
  );
}
