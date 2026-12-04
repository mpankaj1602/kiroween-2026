import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { COPY } from '../../copy';
import { useOwner } from '../../owner/OwnerProvider';
import { PapelPicado } from '../Visual/PapelPicado';
import { DemoBanner } from './DemoBanner';
import { DisclaimerLine } from './DisclaimerLine';
import { PhoneHeader, TopNav } from './Header';
import { SkipLinks } from './SkipLinks';
import { TabBar } from './TabBar';
import { TourLayer } from '../Tour/TourLayer';

/** Faint film grain over the night background, from the design. Decorative. */
function Grain() {
  return (
    <svg aria-hidden="true" focusable="false" className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-[0.06]">
      <filter id="owner-grain">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={3} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#owner-grain)" />
    </svg>
  );
}

/** After a route change: back to the top, and focus on the new view's heading (no smooth scrolling). */
function useRouteFocus() {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    // A view that placed focus itself (the editor's Title after a gap action, the gap just filled) keeps it.
    const active = document.activeElement;
    // So does the demo tour's bubble (spec 5), which moves focus to its own button on the new view.
    if (active instanceof HTMLElement && active !== document.body && active.isConnected && active.closest('main, [data-testid=tour-bubble]')) return;
    const h = document.querySelector<HTMLElement>('main h1');
    if (!h) return;
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
  }, [pathname]);
}

/**
 * Every owner view shares this frame. DOM order: skip links, papel picado, demo banner, header and navigation,
 * the status panel (`aside#status`), then `main`. On phones the tab bar and the dock are moved to the bottom with
 * CSS `order` and `position: sticky` only (index.css), so keyboard and screen-reader order stays the same.
 */
export function OwnerFrame({ status, children }: { status?: ReactNode; children: ReactNode }) {
  const { breakpoint, announcements } = useOwner();
  useRouteFocus();
  const phone = breakpoint === 'phone';
  const desktop = breakpoint === 'desktop';
  // The rail may be no taller than the screen below the header, so a long rail (calavera open) scrolls inside
  // itself instead of making the page taller than one screen.
  const frame = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = header.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => frame.current?.style.setProperty('--header-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={frame} className="owner-frame" data-breakpoint={breakpoint}>
      <Grain />
      <SkipLinks hasStatus={!!status} />
      <header ref={header} className="owner-header relative z-10">
        <PapelPicado height={phone ? 26 : 36} />
        <DemoBanner compact={phone} />
        {phone ? <PhoneHeader /> : <TopNav />}
      </header>
      {phone && <TabBar />}
      <div className={`owner-body relative z-[1]${status ? '' : ' owner-body--plain'}`}>
        {status && (
          <aside id="status" aria-label={COPY.frame.statusRegion} className={desktop ? 'status-rail' : 'status-dock'}>
            {status}
          </aside>
        )}
        <main id="main" className="owner-main">
          {children}
          {(!desktop || !status) && <DisclaimerLine className="mt-8" />}
        </main>
      </div>
      <div role="status" className="sr-only">
        {announcements.outbox}
      </div>
      <div role="status" className="sr-only">
        {announcements.result}
      </div>
      {status && <TourLayer />}
    </div>
  );
}
