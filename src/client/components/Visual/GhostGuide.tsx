import { useState } from 'react';
import type { Me } from '../../api';
import { COPY } from '../../copy';
import { currentSetupStep, DEFAULT_INTERVAL_DAYS, type SetupStep } from '../../lib/setupSteps';
import { scrollToId } from '../../lib/scroll';
import { Card, ghostButtonClass } from '../Shell';
import { GhostSvg } from './GhostSvg';
import { DemoGuide } from '../Demo/DemoGuide';

const TARGETS: Record<SetupStep, string> = { 1: 'passphrase', 2: 'vault-editor', 3: 'contacts', 4: 'settings' };

function readFlag(storage: 'session' | 'local', key: string): boolean {
  try {
    return (storage === 'session' ? sessionStorage : localStorage).getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(storage: 'session' | 'local', key: string): void {
  try {
    (storage === 'session' ? sessionStorage : localStorage).setItem(key, '1');
  } catch {
    // Storage can be blocked. The guide then simply comes back next time.
  }
}

/**
 * Owner-only guide for first-time setup. Works out the current step from data the page already has, never
 * moves focus, and can be dismissed for the browser session.
 */
export function GhostGuide({ me, entryCount }: { me: Me; entryCount: number | null }) {
  const dismissKey = `ghost-dismissed:${me.ownerId}`;
  const intervalKey = `ghost-interval:${me.ownerId}`;
  const [dismissed, setDismissed] = useState(() => readFlag('session', dismissKey));
  const [intervalConfirmed, setIntervalConfirmed] = useState(() => readFlag('local', intervalKey));

  if (dismissed) return null;

  // Demo visitors: demo accounts arrive with setup finished, so the ghost hosts the "Try this" steps instead.
  if (me.demoMode) {
    return (
      <Card className="border-violet-700" aria-label={COPY.ghost.demoRegion} role="region">
        <div className="flex items-start gap-4">
          <GhostSvg />
          <div className="min-w-0 flex-1 space-y-3">
            <div role="status" aria-live="polite" data-testid="ghost-guide">
              <p className="text-slate-300">{COPY.ghost.demoIntro}</p>
            </div>
            <DemoGuide embedded />
            <button
              className={ghostButtonClass}
              onClick={() => {
                writeFlag('session', dismissKey);
                setDismissed(true);
              }}
            >
              {COPY.ghost.dismiss}
            </button>
          </div>
        </div>
      </Card>
    );
  }

  const step = currentSetupStep({
    hasVaultKey: me.hasVaultKey,
    entryCount,
    thresholdK: me.thresholdK,
    intervalDays: me.checkin?.intervalDays ?? null,
    intervalConfirmed,
  });
  if (step === null) return null;

  const dismiss = () => {
    writeFlag('session', dismissKey);
    setDismissed(true);
  };
  const keepDefault = () => {
    writeFlag('local', intervalKey);
    setIntervalConfirmed(true);
  };

  return (
    <Card className="border-violet-700" aria-label={COPY.ghost.region} role="region">
      <div className="flex items-start gap-4">
        <GhostSvg />
        <div className="min-w-0 flex-1 space-y-2">
          <div role="status" aria-live="polite" data-testid="ghost-guide">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{COPY.ghost.stepOf(step, 4)}</p>
            <p className="text-slate-300">{COPY.ghost.setup[step]}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={ghostButtonClass} onClick={() => scrollToId(TARGETS[step])}>
              {COPY.ghost.showMe}
            </button>
            {step === 4 && (
              <button className={ghostButtonClass} onClick={keepDefault}>
                {COPY.ghost.keepDefault(DEFAULT_INTERVAL_DAYS)}
              </button>
            )}
            <button className={ghostButtonClass} onClick={dismiss}>
              {COPY.ghost.dismiss}
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}
