import { Link } from 'react-router-dom';
import { COPY } from '../../copy';
import { useGhostHidden } from '../../hooks/useGuideProgress';
import { ui } from '../ui';
import { GhostSvg } from '../Visual/GhostSvg';

/** After setup: the ghost's one optional suggestion, the Death Drill. Hidden along with the ghost. */
export function NextSteps() {
  const [hidden] = useGhostHidden();
  if (hidden) return null;
  return (
    <section aria-labelledby="steps-h">
      <h2 id="steps-h" className={ui.eyebrow}>
        {COPY.home.nextStepsHeading}
      </h2>
      <div className="mt-2 flex items-start gap-3">
        <GhostSvg size={36} />
        <div>
          <p className="m-0 text-[14.5px] text-bone">{COPY.home.nextStepsDrill}</p>
          <Link to="/vault/drill" className={`${ui.outline} mt-2 no-underline`}>
            {COPY.home.openDrill}
          </Link>
        </div>
      </div>
    </section>
  );
}
