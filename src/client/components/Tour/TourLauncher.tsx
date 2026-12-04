import { useState } from 'react';
import { COPY } from '../../copy';
import { useFreshDemo } from '../../hooks/useFreshDemo';
import { useOwner } from '../../owner/OwnerProvider';
import { Icon } from '../Frame/Icon';
import { ui } from '../ui';
import { GhostSvg } from '../Visual/GhostSvg';

/**
 * Demo Home after the tour is skipped or finished: one line in the "Try this" card's place. "Take the tour" resumes
 * at the first beat the state allows; on a released vault it offers a fresh demo first.
 */
export function TourLauncher() {
  const { tour } = useOwner();
  const fresh = useFreshDemo();
  const [offer, setOffer] = useState(false);
  const v = tour.view;
  const released = v.kind === 'launcher' ? v.released : true;
  const canContinue = v.kind === 'launcher' && v.canContinue;
  const take = () => {
    if (released) setOffer(true);
    else tour.dispatch({ type: 'resume' });
  };
  return (
    <section aria-label={COPY.tour.launcher.take} data-testid="tour-launcher" className="rounded-guide border-[1.5px] border-dashed border-plum-line px-3.5 py-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <GhostSvg size={28} />
        <button type="button" className={`${ui.outline} min-h-11`} onClick={take} aria-expanded={released ? offer : undefined}>
          {COPY.tour.launcher.take}
        </button>
        <button type="button" className={ui.textButton} onClick={() => void fresh.start()} disabled={fresh.busy}>
          {fresh.busy ? COPY.demo.seeding : COPY.demo.freshDemo}
        </button>
      </div>
      {offer && (
        <div className="mt-2 pb-1">
          <p className="m-0 text-[14px] text-bone">{COPY.tour.launcher.releasedOffer}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" className={`${ui.primary} min-h-11 px-4 text-[15px]`} onClick={() => void fresh.start()} disabled={fresh.busy}>
              <Icon name="restart" size={17} />
              {fresh.busy ? COPY.demo.seeding : COPY.demo.freshDemo}
            </button>
            {canContinue && (
              <button type="button" className={`${ui.outline} min-h-11`} onClick={() => tour.dispatch({ type: 'resume' })}>
                {COPY.tour.launcher.continue}
              </button>
            )}
          </div>
        </div>
      )}
      {fresh.error && (
        <p role="alert" className={`${ui.error} mt-1`}>
          {fresh.error}
        </p>
      )}
    </section>
  );
}
