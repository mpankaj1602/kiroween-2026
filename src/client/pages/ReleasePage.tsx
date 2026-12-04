import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { COPY } from '../copy';
import { ShareCollector } from '../components/Release/ShareCollector';

/**
 * The release portal, in the calm light register: linen and ink, one column, no ghost, no papel picado, no
 * timers and no owner chrome. Only the memorial candles carry over from the owner's side. A demo vault adds
 * one calm bar at the top, so a visitor who opened a keeper's link can find the way back.
 */
export default function ReleasePage() {
  const [params] = useSearchParams();
  // Set for demo vaults only: the shares the bar asks for.
  const [demoK, setDemoK] = useState<number | null>(null);
  return (
    <div className="calm flex min-h-[100dvh] flex-col bg-linen text-ink">
      {demoK !== null && (
        <div className="border-b border-linen-line bg-paper py-1">
          <p className="mx-auto flex w-full max-w-[36em] flex-wrap items-center gap-x-3 px-5">
            <span className="py-1.5 text-[15px] leading-snug text-ink">{COPY.release.demoBar(demoK)}</span>
            <Link to="/" className="inline-flex min-h-11 items-center text-[15px] font-bold underline underline-offset-[3px]">
              {COPY.release.backToDemo}
            </Link>
          </p>
        </div>
      )}
      <header className="mx-auto flex w-full max-w-[36em] items-center gap-2 px-5 pt-4">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 20 30" width="14" height="21" className="block shrink-0">
          <path d="M10 9 q-3 -3 0 -5.5 q2.5 -2 0 -3.5" stroke="#5E5A54" strokeWidth="1.2" fill="none" strokeLinecap="round" />
          <rect x="5" y="12" width="10" height="13" rx="1.5" fill="#FBF1DC" stroke="#2B2A28" strokeWidth="1.2" />
          <path d="M10 12 v-2.4" stroke="#2B2A28" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M1.5 26 Q10 29.5 18.5 26" stroke="#2B2A28" strokeWidth="1.2" fill="#D8BFA6" />
        </svg>
        <span className="font-display text-[16px] font-medium text-ink-muted">{COPY.app.name}</span>
      </header>
      <ShareCollector token={params.get('token')} onDemo={setDemoK} />
    </div>
  );
}
