import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Me } from '../api';
import { useAnnouncer, type AnnounceRegion } from '../hooks/useAnnouncer';
import { useBreakpoint, type Breakpoint } from '../hooks/useBreakpoint';
import { useContacts, type ContactsApi } from '../hooks/useContacts';
import { useDemoClock, type DemoClock } from '../hooks/useDemoClock';
import { useEntries, type EntriesApi } from '../hooks/useEntries';
import { useOutbox, type OutboxApi } from '../hooks/useOutbox';
import { useVaultKey, type VaultKeyApi } from '../hooks/useVaultKey';

export interface OwnerContextValue {
  me: Me;
  refresh: () => Promise<void>;
  /** The vault key, in memory for this tab only, shared by every owner view. */
  vault: VaultKeyApi;
  entries: EntriesApi;
  contacts: ContactsApi;
  clock: DemoClock;
  outbox: OutboxApi;
  breakpoint: Breakpoint;
  announce: (region: AnnounceRegion, text: string) => void;
  announcements: Record<AnnounceRegion, string>;
}

const OwnerContext = createContext<OwnerContextValue | null>(null);

/**
 * Shared owner state for every view under the owner layout. It is mounted once, so the vault key, the demo
 * clock and the outbox poller survive route changes. Nothing here is written to storage except outbox
 * "seen" ids.
 */
export function OwnerProvider({ me, refresh, children }: { me: Me; refresh: () => Promise<void>; children: ReactNode }) {
  const vault = useVaultKey();
  const entries = useEntries();
  const contacts = useContacts();
  const clock = useDemoClock(me.checkin?.state ?? null, refresh);
  const { text: announcements, announce } = useAnnouncer();
  const outbox = useOutbox(me.demoMode, me.ownerId, me.email, (t) => announce('outbox', t));
  const breakpoint = useBreakpoint();
  const value = useMemo(
    () => ({ me, refresh, vault, entries, contacts, clock, outbox, breakpoint, announce, announcements }),
    [me, refresh, vault, entries, contacts, clock, outbox, breakpoint, announce, announcements],
  );
  return <OwnerContext.Provider value={value}>{children}</OwnerContext.Provider>;
}

export function useOwner(): OwnerContextValue {
  const v = useContext(OwnerContext);
  if (!v) throw new Error('useOwner must be used inside OwnerProvider');
  return v;
}
