import { Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { COPY } from '../copy';
import { BucketList } from '../components/BucketList';
import { DrillReport } from '../components/Vault/DrillReport';
import { EntryEditor } from '../components/Vault/EntryEditor';
import { EntryList } from '../components/Vault/EntryList';
import { UnlockBar } from '../components/Vault/UnlockBar';
import { GhostSvg } from '../components/Visual/GhostSvg';
import { useDecryptedEntries } from '../hooks/useDecryptedEntries';
import { isEstateType } from '../../shared/entryTypes';
import { useOwner } from '../owner/OwnerProvider';

/** What the Unlock bar says it will open, so unlocking keeps the owner's intent. */
function intentFor(pathname: string, type: string | null): string {
  if (pathname === '/vault/new') return isEstateType(type) ? COPY.unlock.intentNew(COPY.vault.types[type]) : COPY.unlock.intentList;
  if (pathname === '/vault/drill') return COPY.unlock.intentDrill;
  if (pathname.startsWith('/vault/')) return COPY.unlock.intentEntry;
  return COPY.unlock.intentList;
}

function EmptyDetail() {
  return (
    <div className="flex items-start gap-3 pt-2">
      <GhostSvg size={56} />
      <p className="m-0 pt-2 text-[15px] text-bone">{COPY.vaultView.emptyDetail}</p>
    </div>
  );
}

/**
 * `/vault`, `/vault/drill`, `/vault/new?type=T` and `/vault/:id`. Desktop and tablet: the list column beside a
 * detail pane, so a gap can be fixed the moment it is seen. Phone: the list and the detail are two stacked
 * screens. The Unlock bar sits at the top of the workspace while the vault is locked. Old deep links
 * (`/vault?new=T`) redirect to `/vault/new?type=T`.
 */
export default function VaultLayout() {
  const { vault, entries, breakpoint } = useOwner();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const rows = useDecryptedEntries(entries.dtos, vault.key);
  const legacyNew = params.get('new');
  if (legacyNew !== null) return <Navigate to={`/vault/new?type=${encodeURIComponent(legacyNew)}`} replace />;

  const atList = pathname === '/vault' || pathname === '/vault/';
  const phone = breakpoint === 'phone';
  const unlocked = vault.status === 'unlocked';
  const bar = <UnlockBar intent={intentFor(pathname, params.get('type'))} />;

  const detail = (
    <Routes>
      <Route index element={phone ? null : <EmptyDetail />} />
      <Route path="drill" element={unlocked || vault.status === 'locked' ? <DrillReport /> : null} />
      <Route path="new" element={unlocked ? <EntryEditor rows={rows} mode="new" /> : null} />
      <Route path=":id" element={unlocked ? <EntryEditor rows={rows} mode="edit" /> : null} />
    </Routes>
  );
  const list = (
    <EntryList rows={rows} headingLevel={atList ? 1 : 2}>
      {vault.key && <BucketList vaultKey={vault.key} onChanged={() => void entries.reload()} />}
    </EntryList>
  );

  if (phone) {
    return (
      <div className="space-y-5">
        {bar}
        {atList ? list : detail}
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {bar}
      <div className="grid grid-cols-[240px_minmax(0,1fr)] items-start gap-6 xl:grid-cols-[260px_minmax(0,1fr)]">
        <div className="border-r border-hairline pr-5">{list}</div>
        <div className="min-w-0">{detail}</div>
      </div>
    </div>
  );
}
