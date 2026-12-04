import { useCallback, useRef, useState } from 'react';

/** Polite live regions in the frame. The status region lives in the status panel itself. */
export type AnnounceRegion = 'outbox' | 'result';

/**
 * Text for the frame's polite live regions. Setting the same text twice still speaks it, because the region
 * is cleared first and refilled on the next tick.
 */
export function useAnnouncer() {
  const [text, setText] = useState<Record<AnnounceRegion, string>>({ outbox: '', result: '' });
  const timers = useRef<Partial<Record<AnnounceRegion, ReturnType<typeof setTimeout>>>>({});
  const announce = useCallback((region: AnnounceRegion, message: string) => {
    setText((t) => ({ ...t, [region]: '' }));
    clearTimeout(timers.current[region]);
    timers.current[region] = setTimeout(() => setText((t) => ({ ...t, [region]: message })), 50);
  }, []);
  return { text, announce };
}
