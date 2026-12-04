import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { Me } from '../api';
import { clockReadout, type Readout } from '../lib/clockReadout';
import { useAnnouncer, type AnnounceRegion } from '../hooks/useAnnouncer';
import { useBreakpoint, type Breakpoint } from '../hooks/useBreakpoint';
import { useCheckIn, type CheckInApi } from '../hooks/useCheckIn';
import { useContacts, type ContactsApi } from '../hooks/useContacts';
import { useDemoClock, type DemoClock } from '../hooks/useDemoClock';
import { useDrillReport, type DrillReportApi } from '../hooks/useDrillReport';
import { useEntries, type EntriesApi } from '../hooks/useEntries';
import { useGuideProgress, type GuideProgressApi } from '../hooks/useGuideProgress';
import { useOutbox, type OutboxApi } from '../hooks/useOutbox';
import { useTour, type TourApi } from '../hooks/useTour';
import { useVaultKey, type VaultKeyApi } from '../hooks/useVaultKey';

export interface OwnerContextValue {
  me: Me;
  refresh: () => Promise<void>;
  /** The vault key, in memory for this tab only, shared by every owner view. */
  vault: VaultKeyApi;
  entries: EntriesApi;
  contacts: ContactsApi;
  clock: DemoClock;
  /** The demo clock's "Day N of T", one value for every place that shows it. Null outside the demo. */
  readout: Readout | null;
  outbox: OutboxApi;
  checkIn: CheckInApi;
  /** The demo guide's ticks for this tab session. */
  guide: GuideProgressApi;
  /** The last Death Drill report, kept until it is run again or the vault is locked. */
  drill: DrillReportApi;
  /** The demo tour (spec 5): its view and its events. Always `none` outside throwaway demo accounts. */
  tour: TourApi;
  breakpoint: Breakpoint;
  /** The current time, updated once a second (countdowns, the clock readout, the line's "now"). */
  now: number;
  announce: (region: AnnounceRegion, text: string) => void;
  announcements: Record<AnnounceRegion, string>;
}

const OwnerContext = createContext<OwnerContextValue | null>(null);

function useNow(ms: number): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/**
 * Shared owner state for every view under the owner layout. It is mounted once, so the vault key, the demo
 * clock, the outbox poller and the open calavera survive route changes. Nothing here is written to storage
 * except outbox "seen" ids.
 */
export function OwnerProvider({ me, refresh, children }: { me: Me; refresh: () => Promise<void>; children: ReactNode }) {
  const vault = useVaultKey();
  const entries = useEntries();
  const contacts = useContacts();
  const clock = useDemoClock(me.checkin?.state ?? null, refresh);
  const { text: announcements, announce } = useAnnouncer();
  const outbox = useOutbox(me.demoMode, me.ownerId, me.email, (t) => announce('outbox', t));
  const checkIn = useCheckIn({
    displayName: me.displayName,
    vaultKey: vault.key,
    demoMode: me.demoMode,
    msPerDay: me.msPerDay,
    refresh,
    announce: (t) => announce('result', t),
  });
  const guide = useGuideProgress(me.ownerId, me.checkin?.state ?? null, checkIn.count);
  const drill = useDrillReport(vault.key);
  const { pathname } = useLocation();
  const tour = useTour({
    ownerId: me.ownerId,
    // Throwaway demo accounts only: a real account, even with demo mode on, keeps the "Try this" card.
    demo: me.demoMode && me.email === null,
    state: me.checkin?.state ?? null,
    flags: guide.flags,
    unlocked: vault.status === 'unlocked',
    clockRunning: clock.running,
    hasReport: drill.report !== null,
    route: pathname,
  });
  const breakpoint = useBreakpoint();
  const now = useNow(1000);

  const last = useRef<Readout | null>(null);
  const readout = me.demoMode && me.checkin ? clockReadout(me.checkin, me.msPerDay, now, clock.running, last.current) : null;
  last.current = readout;

  const value: OwnerContextValue = {
    me,
    refresh,
    vault,
    entries,
    contacts,
    clock,
    readout,
    outbox,
    checkIn,
    guide,
    drill,
    tour,
    breakpoint,
    now,
    announce,
    announcements,
  };
  return <OwnerContext.Provider value={value}>{children}</OwnerContext.Provider>;
}

export function useOwner(): OwnerContextValue {
  const v = useContext(OwnerContext);
  if (!v) throw new Error('useOwner must be used inside OwnerProvider');
  return v;
}
