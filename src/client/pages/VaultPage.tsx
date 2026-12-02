import { Navigate } from 'react-router-dom';
import { COPY } from '../copy';
import { DemoBanners } from '../components/Banners';
import { VaultEditor } from '../components/VaultEditor';
import { PassphraseGate } from '../components/PassphraseGate';
import { OwnerShell } from '../components/Shell';
import { api } from '../api';
import { DisclaimerFooter, DisclaimerModal } from '../components/Disclaimer';
import { useState } from 'react';
import { useMe } from '../hooks/useMe';
import { useVaultKey } from '../hooks/useVaultKey';

export default function VaultPage() {
  const { me, loading, unauthorized, refresh } = useMe();
  const [acking, setAcking] = useState(false);
  if (unauthorized) return <Navigate to="/" replace />;
  if (loading || !me) return <OwnerShell><p className="text-slate-400">{COPY.app.loading}</p></OwnerShell>;
  return (
    <OwnerShell banners={<DemoBanners me={me} />}>
      {!me.disclaimerAcknowledgedAt ? (
        <DisclaimerModal
          busy={acking}
          onAcknowledge={async () => {
            setAcking(true);
            await api('/api/settings/disclaimer-ack', { method: 'PUT', body: {} });
            await refresh();
            setAcking(false);
          }}
        />
      ) : (
        <>
          <VaultArea demo={me.demoMode} />
          <DisclaimerFooter />
        </>
      )}
    </OwnerShell>
  );
}

function VaultArea({ demo }: { demo: boolean }) {
  const vault = useVaultKey();
  return (
    <PassphraseGate vault={vault} demo={demo}>
      {vault.key && <VaultEditor vaultKey={vault.key} />}
    </PassphraseGate>
  );
}
