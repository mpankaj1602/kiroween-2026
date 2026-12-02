import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { COPY, GHOST } from '../copy';
import { OwnerShell, Card, ErrorText } from '../components/Shell';

/** Landing page for the single-use link in a reminder email. */
export default function CheckinVerify() {
  const [params] = useSearchParams();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = params.get('token') ?? '';
    api<{ message: string }>(`/api/checkin/verify?token=${encodeURIComponent(token)}`)
      .then((r) => setMessage(r.message))
      .catch((e: ApiError) => setError(e.message));
  }, [params]);

  return (
    <OwnerShell>
      <Card className="space-y-3">
        {!message && !error && <p className="text-slate-400">{COPY.app.loading}</p>}
        {message && (
          <p className="text-lg">
            <span aria-hidden="true">{GHOST} </span>
            {message}
          </p>
        )}
        {error && <ErrorText>{error}</ErrorText>}
        <Link to="/vault" className="text-violet-300 underline">
          {COPY.checkin.backToVault}
        </Link>
      </Card>
    </OwnerShell>
  );
}
