import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { COPY } from '../copy';
import { Calavera } from '../components/Calavera';
import { DisclaimerLine } from '../components/Frame/DisclaimerLine';
import { Mark } from '../components/Frame/Mark';
import { ui } from '../components/ui';
import { formatEventDate } from '../lib/format';
import { PapelPicado } from '../components/Visual/PapelPicado';

type Phase = { kind: 'ready' } | { kind: 'working' } | { kind: 'done'; displayName: string | null; dueAt: number } | { kind: 'error'; message: string };

/**
 * Landing page for the single-use link in a reminder email. Opening the link does nothing, because mail scanners
 * open links: only a press of "Yes, I'm still here" sends `POST /api/checkin/verify`. The vault is locked here,
 * so the calavera is a template. "Back to your vault" goes through sign-in when there is no session.
 */
export default function CheckinVerify() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [phase, setPhase] = useState<Phase>(token ? { kind: 'ready' } : { kind: 'error', message: COPY.errors.checkinLinkExpired });
  const result = useRef<HTMLHeadingElement>(null);
  // After the check-in, focus moves to the result heading.
  useEffect(() => {
    if (phase.kind === 'done') result.current?.focus();
  }, [phase.kind]);

  const press = async () => {
    setPhase({ kind: 'working' });
    try {
      const r = await api<{ displayName: string | null; dueAt: number }>('/api/checkin/verify', { method: 'POST', body: { token } });
      setPhase({ kind: 'done', displayName: r.displayName, dueAt: r.dueAt });
    } catch (e) {
      setPhase({ kind: 'error', message: e instanceof ApiError ? e.message : COPY.errors.serverError });
    }
  };

  return (
    <div className="owner-frame">
      <PapelPicado />
      <header className="mx-auto w-full max-w-[36rem] px-5 pt-3">
        <Mark size={20} />
      </header>
      <main id="main" className="mx-auto flex w-full max-w-[36rem] flex-1 flex-col px-5 pb-6 pt-4">
        {phase.kind === 'done' ? (
          <div className="space-y-4">
            <h1 ref={result} tabIndex={-1} className="m-0 font-display soft text-[34px] font-[620] leading-tight text-jade">
              {COPY.status.doneHeading}
            </h1>
            <p className="m-0 text-[16px] text-bone">{COPY.status.nextDue(formatEventDate(phase.dueAt))}</p>
            <Calavera displayName={phase.displayName} vaultKey={null} />
            <Link to="/vault" className={`${ui.outline} no-underline`}>
              {COPY.checkin.backToVault}
            </Link>
          </div>
        ) : (
          <div className="flex flex-1 flex-col">
            <h1 className="m-0 font-display soft text-[34px] font-[620] leading-tight text-bone">{COPY.checkin.heading}</h1>
            <p className="m-0 mt-3 text-[16.5px] leading-relaxed text-bone">{COPY.checkinLink.explain}</p>
            {phase.kind === 'error' && (
              <div className="mt-4 space-y-3">
                <p role="alert" className={ui.error}>
                  {phase.message}
                </p>
                <Link to="/vault" className={`${ui.outline} no-underline`}>
                  {COPY.checkin.backToVault}
                </Link>
              </div>
            )}
            {phase.kind !== 'error' && (
              <div className="dock-surface sticky bottom-0 -mx-5 mt-auto rounded-t-[18px] px-5 pb-4 pt-4 md:static md:mx-0 md:mt-6 md:rounded-panel">
                <button type="button" className={`${ui.primary} w-full`} onClick={() => void press()} disabled={phase.kind === 'working'}>
                  {phase.kind === 'working' ? COPY.status.checkingIn : COPY.checkinLink.button}
                </button>
              </div>
            )}
          </div>
        )}
        <DisclaimerLine className="mt-6" />
      </main>
    </div>
  );
}
