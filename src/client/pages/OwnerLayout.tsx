import { useState } from 'react';
import { Navigate, Outlet, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { COPY } from '../copy';
import { DisclaimerModal } from '../components/Disclaimer';
import { OwnerFrame } from '../components/Frame/OwnerFrame';
import { PapelPicado } from '../components/Visual/PapelPicado';
import { StatusPanel } from '../components/Status/StatusPanel';
import { useMe } from '../hooks/useMe';
import { OwnerProvider, useOwner } from '../owner/OwnerProvider';

function Holding({ children }: { children: string }) {
  return (
    <div className="owner-frame">
      <PapelPicado />
      <p role="status" className="m-0 px-6 py-10 text-bone-muted">
        {children}
      </p>
    </div>
  );
}

/** A real owner acknowledges the disclaimer once, before any vault content. Demo visitors did it on "Try the demo". */
function DisclaimerGate() {
  const { refresh } = useOwner();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="owner-frame">
      <PapelPicado />
      <DisclaimerModal
        busy={busy}
        error={error}
        onAcknowledge={async () => {
          setBusy(true);
          setError(null);
          try {
            await api('/api/settings/disclaimer-ack', { method: 'PUT', body: {} });
            await refresh();
          } catch (e) {
            setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function Frame() {
  const { me } = useOwner();
  if (!me.disclaimerAcknowledgedAt) return <DisclaimerGate />;
  return (
    <OwnerFrame status={me.checkin ? <StatusPanel /> : undefined}>
      <Outlet />
    </OwnerFrame>
  );
}

/**
 * Route element for every owner view. Loads the owner once (polling every 3 s, as the vault page did),
 * sends a signed-out visitor to sign-in, and mounts the shared owner state above the views.
 */
export default function OwnerLayout() {
  const { me, loading, unauthorized, error, refresh } = useMe(3000);
  const [params] = useSearchParams();
  if (unauthorized) {
    const err = params.get('error');
    return <Navigate to={err ? `/signin?error=${encodeURIComponent(err)}` : '/signin'} replace />;
  }
  if (!me) return <Holding>{loading ? COPY.app.loading : (error ?? COPY.errors.network)}</Holding>;
  return (
    <OwnerProvider me={me} refresh={refresh}>
      <Frame />
    </OwnerProvider>
  );
}
