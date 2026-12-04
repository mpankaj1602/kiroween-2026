import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { COPY } from '../copy';
import { Mark } from '../components/Frame/Mark';
import { ui } from '../components/ui';
import { GhostSvg } from '../components/Visual/GhostSvg';
import { PapelPicado } from '../components/Visual/PapelPicado';
import { createAndSeedDemo } from '../lib/seedDemo';

/**
 * Sign-in, with "Try the demo" as an equal second path and no sign-up wall. The one-line disclaimer and its link sit
 * directly above "Try the demo", so pressing it is the acknowledgement (recorded by `createAndSeedDemo`). Real
 * accounts still acknowledge the full disclaimer in a modal after their first sign-in.
 */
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
      navigate('/');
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
    <div className="owner-frame">
      <PapelPicado />
      <header className="mx-auto w-full max-w-[880px] px-5 pt-3">
        <Mark size={22} />
      </header>
      <main id="main" className="mx-auto w-full max-w-[880px] px-5 pb-12 pt-4">
        <h1 className="m-0 font-display soft text-[36px] font-[620] leading-tight text-bone">{COPY.signIn.heading}</h1>
        <p className="m-0 mt-2 text-[16.5px] text-bone-muted">{COPY.app.tagline}</p>
        {error && (
          <p role="alert" className={`${ui.error} mt-4`}>
            {error}
          </p>
        )}
        <div className="mt-6 grid items-start gap-5 md:grid-cols-2">
          <section aria-labelledby="demo-h" className="rail-surface rounded-rail border border-hairline p-5">
            <div className="flex items-center gap-3">
              <GhostSvg size={40} />
              <h2 id="demo-h" className={ui.sectionTitle}>
                {COPY.signIn.demoHeading}
              </h2>
            </div>
            <p className="m-0 mt-3 text-[15px] text-bone">{COPY.signIn.tryDemoHint}</p>
            <p className="m-0 mt-4 text-[13.5px] leading-snug text-bone-muted">
              {COPY.disclaimer.footerSummary} <Link to="/disclaimer">{COPY.disclaimer.footerLink}</Link>
            </p>
            <button type="button" className={`${ui.primary} mt-3 w-full`} onClick={() => void tryDemo()} disabled={seeding}>
              {seeding ? COPY.demo.seeding : COPY.signIn.tryDemo}
            </button>
          </section>

          <section aria-labelledby="email-h" className={`${ui.panel} p-5`}>
            <h2 id="email-h" className={ui.sectionTitle}>
              {COPY.signIn.emailHeading}
            </h2>
            <form onSubmit={submit} className="mt-3 space-y-3">
              <label className="block">
                <span className={ui.label}>{COPY.signIn.emailLabel}</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  className={`${ui.input} mt-1.5`}
                  placeholder={COPY.signIn.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <button type="submit" className={ui.outline} disabled={busy}>
                {COPY.signIn.submit}
              </button>
              <div role="status">{sent && <p className={ui.success}>{COPY.signIn.sent}</p>}</div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
