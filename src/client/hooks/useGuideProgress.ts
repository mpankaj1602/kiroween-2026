import { useCallback, useEffect, useRef, useState } from 'react';
import type { CheckinInfo } from '../api';
import { NO_PROGRESS, observe, type GuideFlag, type GuideFlags } from '../lib/guideProgress';

const keyFor = (ownerId: string) => `guide-progress:${ownerId}`;

function read(ownerId: string): GuideFlags {
  try {
    return { ...NO_PROGRESS, ...(JSON.parse(localStorage.getItem(keyFor(ownerId)) ?? '{}') as Partial<GuideFlags>) };
  } catch {
    return NO_PROGRESS;
  }
}

function write(ownerId: string, flags: GuideFlags): void {
  try {
    localStorage.setItem(keyFor(ownerId), JSON.stringify(flags));
  } catch {
    // Storage can be blocked; progress then lasts only while the page is open.
  }
}

/**
 * The demo guide's ticks for this owner on this device. States are observed from `/api/me`; check-ins, drills and
 * opened keeper links are marked by the views. Flags are written to localStorage at once, keyed by the owner id
 * (spec 5), so the tour survives a reload and the release portal tab can see them.
 */
export function useGuideProgress(ownerId: string, state: CheckinInfo['state'] | null, checkIns: number) {
  const [flags, setFlags] = useState<GuideFlags>(() => read(ownerId));
  const current = useRef(flags);

  const apply = useCallback(
    (s: CheckinInfo['state'] | null, done: GuideFlag[]) => {
      const next = observe(current.current, s, done);
      if (JSON.stringify(next) === JSON.stringify(current.current)) return;
      current.current = next;
      write(ownerId, next);
      setFlags(next);
    },
    [ownerId],
  );

  useEffect(() => {
    apply(state, checkIns > 0 ? ['checkedIn'] : []);
  }, [apply, state, checkIns]);

  const mark = useCallback((f: GuideFlag) => apply(null, [f]), [apply]);
  return { flags, mark };
}

export type GuideProgressApi = ReturnType<typeof useGuideProgress>;

const GHOST_KEY = 'lw-ghost-hidden';

/** "Hide the ghost" for the demo guide and the setup checklist, remembered on this device. */
export function useGhostHidden(): [boolean, (hidden: boolean) => void] {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(GHOST_KEY) === '1';
    } catch {
      return false;
    }
  });
  const set = useCallback((h: boolean) => {
    setHidden(h);
    try {
      if (h) localStorage.setItem(GHOST_KEY, '1');
      else localStorage.removeItem(GHOST_KEY);
    } catch {
      // Storage can be blocked; the choice then lasts until the page reloads.
    }
  }, []);
  return [hidden, set];
}
