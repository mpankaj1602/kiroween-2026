import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api';
import { COPY, GHOST } from '../copy';
import { createAndSeedDemo } from '../lib/seedDemo';
import { OwnerShell, Card, buttonClass, ghostButtonClass, ErrorText, inputClass } from '../components/Shell';

export default function SignIn() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(params.get('error') === 'link' ? COPY.errors.magicLinkExpired : null);
  const [busy, setBusy] = useState(false);

  const navigate = useNavigate();
  const [seeding, setSeeding] = useState(false);
  const tryDemo = async () => {
    setSeeding(true);
    setError(null);
    try {
      await createAndSeedDemo();
      navigate('/vault');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : COPY.errors.serverError);
      setSeeding(false);
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/api/auth/request-link', { body: { email } });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : COPY.errors.serverError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <OwnerShell>
      <Card className="space-y-4">
        <h1 className="text-2xl font-bold">
          <span aria-hidden="true">{GHOST} </span>
          {COPY.signIn.heading}
        </h1>
        <p className="text-slate-400">{COPY.app.tagline}</p>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm">
            {COPY.signIn.emailLabel}
            <input
              type="email"
              required
              className={`${inputClass} mt-1`}
              placeholder={COPY.signIn.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {error && <ErrorText>{error}</ErrorText>}
          {sent && <p className="text-emerald-300">{COPY.signIn.sent}</p>}
          <button className={buttonClass} disabled={busy}>
            {COPY.signIn.submit}
          </button>
        </form>
        <div className="space-y-1 border-t border-slate-800 pt-4">
          <button className={ghostButtonClass} onClick={() => void tryDemo()} disabled={seeding}>
            {seeding ? COPY.demo.seeding : COPY.signIn.tryDemo}
          </button>
          <p className="text-xs text-slate-500">{COPY.signIn.tryDemoHint}</p>
        </div>
      </Card>
    </OwnerShell>
  );
}
