import { Navigate } from 'react-router-dom';
import { COPY } from '../copy';
import { DemoBanners } from '../components/Banners';
import { PassphraseGate } from '../components/PassphraseGate';
import { OwnerShell, Card } from '../components/Shell';
import { useMe } from '../hooks/useMe';
import { useVaultKey } from '../hooks/useVaultKey';

export default function VaultPage() {
  const { me, loading, unauthorized } = useMe();
  if (unauthorized) return <Navigate to="/" replace />;
  if (loading || !me) return <OwnerShell><p className="text-slate-400">{COPY.app.loading}</p></OwnerShell>;
  return (
    <OwnerShell banners={<DemoBanners me={me} />}>
      <VaultArea demo={me.demoMode} />
    </OwnerShell>
  );
}

function VaultArea({ demo }: { demo: boolean }) {
  const vault = useVaultKey();
  return (
    <PassphraseGate vault={vault} demo={demo}>
      <Card>
        <h2 className="text-lg font-semibold">{COPY.vault.heading}</h2>
      </Card>
    </PassphraseGate>
  );
}
