import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { COPY } from '../../copy';
import { useGhostHidden } from '../../hooks/useGuideProgress';
import { currentSetupStep, DEFAULT_INTERVAL_DAYS, type SetupStep } from '../../lib/setupSteps';
import { useOwner } from '../../owner/OwnerProvider';
import { Icon } from '../Frame/Icon';
import { ui } from '../ui';
import { GhostSvg } from '../Visual/GhostSvg';

const LINKS: Record<SetupStep, string> = { 1: '/vault', 2: '/vault/new?type=letter', 3: '/keepers', 4: '/settings#rhythm' };

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/**
 * First-run checklist on Home, in place of the ghost's setup card. Two items start ticked, so progress is
 * already under way. Each of the four steps ticks itself from real state (the existing `currentSetupStep`
 * rules) and links to where it is done. It disappears once all four are done.
 */
export function SetupChecklist({ fallback = null }: { fallback?: ReactNode }) {
  const { me, entries } = useOwner();
  const [hidden, setHidden] = useGhostHidden();
  const intervalKey = `ghost-interval:${me.ownerId}`;
  const [intervalConfirmed, setIntervalConfirmed] = useState(() => readFlag(intervalKey));
  const input = {
    hasVaultKey: me.hasVaultKey,
    entryCount: entries.estateCount,
    thresholdK: me.thresholdK,
    intervalDays: me.checkin?.intervalDays ?? null,
    intervalConfirmed,
  };
  const step = currentSetupStep(input);
  if (step === null) return <>{fallback}</>;
  if (hidden) {
    return (
      <button type="button" className={ui.outline} onClick={() => setHidden(false)}>
        <GhostSvg size={20} />
        {COPY.guide.show}
      </button>
    );
  }
  const done: Record<SetupStep, boolean> = {
    1: input.hasVaultKey,
    2: (input.entryCount ?? 0) > 0,
    3: input.thresholdK !== null,
    4: intervalConfirmed || (input.intervalDays !== null && input.intervalDays !== DEFAULT_INTERVAL_DAYS),
  };
  const count = ([1, 2, 3, 4] as SetupStep[]).filter((s) => done[s]).length;
  const keepDefault = () => {
    try {
      localStorage.setItem(intervalKey, '1');
    } catch {
      // Storage can be blocked; the step then shows again next time.
    }
    setIntervalConfirmed(true);
  };

  return (
    <section aria-labelledby="setup-h" data-testid="ghost-guide" className="rounded-guide border-[1.5px] border-dashed border-plum-line p-4">
      <div className="flex flex-wrap items-center gap-3">
        <GhostSvg size={40} />
        <div className="min-w-0 flex-1">
          <h2 id="setup-h" className={ui.sectionTitle}>
            {COPY.setup.heading}
          </h2>
          <p className="m-0 text-[13.5px] text-bone-muted">{COPY.setup.progress(count)}</p>
        </div>
        <button type="button" className={ui.textButton} onClick={() => setHidden(true)}>
          {COPY.guide.hide}
        </button>
      </div>
      <p className="m-0 mt-3 text-[15px] text-bone">{COPY.ghost.setup[step]}</p>
      <ol className="m-0 mt-3 grid list-none gap-1 p-0">
        {COPY.setup.preDone.map((t) => (
          <li key={t} className="flex min-h-9 items-center gap-2.5 text-[14.5px] text-bone-muted">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-jade">
              <Icon name="check" size={15} color="#1B1420" strokeWidth={2.6} />
            </span>
            <span>
              <span className="sr-only">{COPY.guide.done} </span>
              {t}
            </span>
          </li>
        ))}
        {([1, 2, 3, 4] as SetupStep[]).map((s) => (
          <li key={s} aria-current={s === step ? 'step' : undefined} className="flex min-h-11 flex-wrap items-center gap-2.5 text-[14.5px]">
            {done[s] ? (
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-jade">
                <Icon name="check" size={15} color="#1B1420" strokeWidth={2.6} />
              </span>
            ) : (
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-[13px] font-bold ${s === step ? 'border-marigold text-marigold' : 'border-line text-bone-muted'}`}
              >
                {s}
              </span>
            )}
            <span className={done[s] ? 'text-bone-muted' : 'font-bold text-bone'}>
              <span className="sr-only">{done[s] ? COPY.guide.done : s === step ? COPY.guide.current : COPY.guide.notYet} </span>
              {COPY.setup.steps[s - 1]}
            </span>
            {!done[s] && (
              <Link to={LINKS[s]} className={`ml-auto ${s === step ? ui.outlineMarigold : 'inline-flex min-h-11 items-center text-[13.5px] font-bold'}`}>
                {COPY.setup.go[s - 1]}
              </Link>
            )}
            {s === 4 && !done[4] && s === step && (
              <button type="button" className={ui.outline} onClick={keepDefault}>
                {COPY.ghost.keepDefault(DEFAULT_INTERVAL_DAYS)}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
