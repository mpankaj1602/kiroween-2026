import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { DemoBanners } from '../components/Banners';
import { AdvanceClock } from '../components/Demo/AdvanceClock';
import { Outbox } from '../components/Demo/Outbox';
import { OwnerShell } from '../components/Shell';
import { COPY } from '../copy';
import { useMe } from '../hooks/useMe';

export default function DemoPage() {
  const { me, loading, unauthorized, refresh } = useMe();
  const [running, setRunning] = useState(false);
  if (unauthorized) return <Navigate to="/" replace />;
  if (loading || !me) return <OwnerShell><p className="text-slate-400">{COPY.app.loading}</p></OwnerShell>;
  return (
    <OwnerShell banners={<DemoBanners me={me} />}>
      {me.demoMode ? (
        <>
          <AdvanceClock running={running} onRunningChange={setRunning} onAdvanced={() => refresh()} />
          <Outbox />
        </>
      ) : (
        <p className="text-slate-400">{COPY.demo.notInDemo}</p>
      )}
      <Link to="/vault" className="text-sm text-violet-300 underline">
        {COPY.checkin.backToVault}
      </Link>
    </OwnerShell>
  );
}
