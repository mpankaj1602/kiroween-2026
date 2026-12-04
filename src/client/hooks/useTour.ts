import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CheckinInfo } from '../api';
import type { GuideFlags } from '../lib/guideProgress';
import { advance, applyEvent, finishFromPortal, initialStore, parseStore, tourKey, tourView, type TourEvent, type TourFacts, type TourStore } from '../lib/tour';

function read(key: string): TourStore | null {
  try {
    return parseStore(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key: string, s: TourStore): void {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    // Storage can be blocked; the tour then lasts only while the page is open.
  }
}

/**
 * The demo tour for this owner (spec 5). The position lives in localStorage under `tour:<ownerId>`, so a reload
 * resumes it and the release portal tab can finish it: a `storage` event brings that change here. Facts from the
 * owner state move it forward through `advance`; presses go through `dispatch`. Only throwaway demo accounts
 * (no email) get a tour.
 */
export function useTour(opts: {
  ownerId: string;
  demo: boolean;
  state: CheckinInfo['state'] | null;
  flags: GuideFlags;
  unlocked: boolean;
  clockRunning: boolean;
  hasReport: boolean;
  route: string;
}) {
  const { ownerId, demo, state, flags, unlocked, clockRunning, hasReport, route } = opts;
  const key = tourKey(ownerId);
  const facts: TourFacts = useMemo(
    () => ({ demo, state, flags, unlocked, clockRunning, hasReport, route }),
    [demo, state, flags, unlocked, clockRunning, hasReport, route],
  );
  const [loaded] = useState(() => (demo ? read(key) : null));
  const [store, setStore] = useState<TourStore | null>(() => initialStore(loaded, facts));
  const current = useRef(store);
  current.current = store;
  // What localStorage holds, so a tour created in memory on the first Home load is written too.
  const written = useRef(loaded ? JSON.stringify(loaded) : null);

  const commit = useCallback(
    (next: TourStore | null) => {
      if (!next) return;
      const json = JSON.stringify(next);
      if (json === written.current) return;
      written.current = json;
      write(key, next);
      current.current = next;
      setStore(next);
    },
    [key],
  );

  // The first Home load creates the tour; facts move it forward from then on.
  useEffect(() => {
    const s = initialStore(current.current, facts);
    commit(s ? advance(s, facts) : null);
  }, [facts, commit]);

  // The portal tab writes "finished"; another owner tab may move the tour too.
  useEffect(() => {
    if (!demo) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      const s = parseStore(e.newValue);
      if (s) {
        written.current = e.newValue;
        current.current = s;
        setStore(s);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [demo, key]);

  const dispatch = useCallback(
    (e: TourEvent) => {
      const s = current.current;
      if (s) commit(applyEvent(s, e, facts));
    },
    [facts, commit],
  );

  return { view: tourView(store, facts), store, facts, dispatch };
}

export type TourApi = ReturnType<typeof useTour>;

/**
 * The release portal opened a demo vault: write "finished" for that owner, so the owner tab (which hears the
 * `storage` event) moves to the done card on its own. A skipped or missing tour is left as it is.
 */
export function finishTourFromPortal(ownerId: string): void {
  const key = tourKey(ownerId);
  const s = read(key);
  const next = finishFromPortal(s);
  if (next && next !== s) write(key, next);
}
