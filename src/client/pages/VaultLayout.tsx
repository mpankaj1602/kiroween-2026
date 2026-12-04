import { Navigate, useSearchParams } from 'react-router-dom';
import { COPY } from '../copy';
import { BucketList } from '../components/BucketList';
import { DeathDrill } from '../components/DeathDrill';
import { PassphraseGate } from '../components/PassphraseGate';
import { VaultEditor } from '../components/VaultEditor';
import { useOwner } from '../owner/OwnerProvider';

/**
 * `/vault` and its sub-routes. Old deep links (`/vault?new=T`) redirect to `/vault/new?type=T`.
 * Spec 4 task 2 places the existing vault pieces here; task 5 replaces them with the list and detail panes.
 */
export default function VaultLayout() {
  const { me, vault, entries, guide } = useOwner();
  const [params] = useSearchParams();
  const legacyNew = params.get('new');
  if (legacyNew !== null) return <Navigate to={`/vault/new?type=${encodeURIComponent(legacyNew)}`} replace />;
  return (
    <div className="space-y-6">
      <h1 className="sr-only">{COPY.frame.headings.vault}</h1>
      <PassphraseGate vault={vault} demo={me.demoMode}>
        {vault.key && <VaultEditor vaultKey={vault.key} onCount={() => void entries.reload()} />}
        {vault.key && <BucketList vaultKey={vault.key} />}
        {vault.key && <DeathDrill vaultKey={vault.key} onRehearsed={() => guide.mark('drilled')} />}
      </PassphraseGate>
    </div>
  );
}
