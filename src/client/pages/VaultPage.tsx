import { Navigate } from 'react-router-dom';
import { COPY } from '../copy';
import { DemoBanners } from '../components/Banners';
import { VaultEditor } from '../components/VaultEditor';
import { BucketList } from '../components/BucketList';
import { DeathDrill } from '../components/DeathDrill';
import { JudgeGuide } from '../components/Demo/JudgeGuide';
import { GhostGuide } from '../components/Visual/GhostGuide';
import { PassphraseGate } from '../components/PassphraseGate';
import { OwnerShell } from '../components/Shell';
import { api, type Me } from '../api';
import { CheckInBanner } from '../components/CheckInBanner';
import { AdvanceClock } from '../components/Demo/AdvanceClock';
import { Outbox } from '../components/Demo/Outbox';
import { PingPanel } from '../components/CheckIn/PingPanel';
import { SettingsPanel } from '../components/SettingsPanel';
import { ContactSetup } from '../components/ContactSetup';
import { DisclaimerFooter, DisclaimerModal } from '../components/Disclaimer';
import { useState } from 'react';
import { useMe } from '../hooks/useMe';
import { useVaultKey, type VaultKeyApi } from '../hooks/useVaultKey';

export default function VaultPage() {
  const { me, loading, unauthorized, refresh } = useMe(3000);
  const [acking, setAcking] = useState(false);
  const [entryCount, setEntryCount] = useState<number | null>(null); // reported by the vault editor, for the ghost guide
  const [clockRunning, setClockRunning] = useState(false); // demo clock, shared by the banner and the clock card
  const vault = useVaultKey(); // page-level, so the check-in banner and the vault area share one key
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
          <GhostGuide me={me} entryCount={entryCount} />
          {me.demoMode && <JudgeGuide />}
          <CheckInBanner me={me} vaultKey={vault.key} clockRunning={clockRunning} onChanged={() => void refresh()} />
          <VaultArea me={me} vault={vault} onEntryCount={setEntryCount} />
          {me.demoMode && <AdvanceClock running={clockRunning} onRunningChange={setClockRunning} onAdvanced={() => refresh()} />}
          <PingPanel me={me} onChanged={() => void refresh()} />
          {me.demoMode && <Outbox />}
          <SettingsPanel me={me} onChanged={() => void refresh()} />
          <DisclaimerFooter />
        </>
      )}
    </OwnerShell>
  );
}

function VaultArea({ me, vault, onEntryCount }: { me: Me; vault: VaultKeyApi; onEntryCount: (n: number) => void }) {
  const [reload, setReload] = useState(0);
  return (
    <PassphraseGate vault={vault} demo={me.demoMode}>
      {vault.key && <VaultEditor vaultKey={vault.key} reloadSignal={reload} onCount={onEntryCount} />}
      {vault.key && <BucketList key={reload} vaultKey={vault.key} />}
      {vault.key && <DeathDrill vaultKey={vault.key} />}
      <ContactSetup vault={vault} me={me} onRekeyed={() => setReload((n) => n + 1)} />
    </PassphraseGate>
  );
}
