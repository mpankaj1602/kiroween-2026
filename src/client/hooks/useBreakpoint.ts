import { useEffect, useState } from 'react';

/** Phone: under 768 px. Tablet: 768 to 1023 px. Desktop: 1024 px and up (Tailwind's `md` and `lg`). */
export type Breakpoint = 'phone' | 'tablet' | 'desktop';

const DESKTOP = '(min-width: 1024px)';
const TABLET = '(min-width: 768px)';

function current(): Breakpoint {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'desktop';
  if (window.matchMedia(DESKTOP).matches) return 'desktop';
  if (window.matchMedia(TABLET).matches) return 'tablet';
  return 'phone';
}

/**
 * The layout the frame uses. Structural switches (rail or dock, top nav or tab bar) read this, so only one
 * status panel and one navigation exist in the DOM at a time.
 */
export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>(current);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const queries = [window.matchMedia(DESKTOP), window.matchMedia(TABLET)];
    const update = () => setBp(current());
    queries.forEach((q) => q.addEventListener('change', update));
    update();
    return () => queries.forEach((q) => q.removeEventListener('change', update));
  }, []);
  return bp;
}
