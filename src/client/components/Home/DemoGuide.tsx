import { Link } from 'react-router-dom';
import { COPY } from '../../copy';
import { useFreshDemo } from '../../hooks/useFreshDemo';
import { useGhostHidden } from '../../hooks/useGuideProgress';
import { currentStep, stepsDone, type GuideFlag } from '../../lib/guideProgress';
import { useOwner } from '../../owner/OwnerProvider';
import { Icon } from '../Frame/Icon';
import { ui } from '../ui';
import { GhostSvg } from '../Visual/GhostSvg';

const WATCH: GuideFlag[] = ['overdue', 'final', 'grace', 'released', 'openedLink'];

/**
 * Demo Home: three short steps with a "Step N of 3" indicator. Each step opens with a question the visitor answers
 * by acting, then one plain instruction. Steps can be done in any order; ticks come from what really happened in
 * this tab session and never untick. "Hide the ghost" leaves a small button to bring it back.
 */
export function DemoGuide() {
  const { guide, breakpoint } = useOwner();
  const [hidden, setHidden] = useGhostHidden();
  const fresh = useFreshDemo();
  const phone = breakpoint !== 'desktop';
  if (hidden) {
    return (
      <button type="button" className={ui.outline} onClick={() => setHidden(false)}>
        <GhostSvg size={20} />
        {COPY.guide.show}
      </button>
    );
  }
  const done = stepsDone(guide.flags);
  const step = currentStep(guide.flags);
  const shown = step ?? 3;
  const info = COPY.guide.steps[shown - 1];

  return (
    <section
      aria-labelledby="guide-h"
      data-testid="ghost-guide"
      className={`border-[1.5px] border-dashed border-plum-line ${phone ? 'rounded-[18px] px-3 pb-3 pt-2.5' : 'grid grid-cols-[52px_minmax(0,1fr)] items-start gap-x-3 rounded-guide py-3 pl-3.5 pr-[18px]'}`}
    >
      {!phone && <GhostSvg size={46} className="mt-1" />}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {phone && <GhostSvg size={36} />}
          <h2 id="guide-h" className={`m-0 flex items-baseline gap-2 font-display soft font-semibold text-bone ${phone ? 'text-[18.5px]' : 'text-[21px]'}`}>
            {COPY.guide.heading}
            <span className={`font-body font-normal text-bone-muted ${phone ? 'text-[12.5px]' : 'text-[13.5px]'}`}>{COPY.guide.stepOf(shown)}</span>
          </h2>
          <ol aria-label={COPY.guide.stepsLabel} data-testid="demo-guide" className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-2 p-0">
            {COPY.guide.steps.map((s, i) => {
              const isDone = done[i];
              const isCurrent = step === i + 1;
              return (
                <li key={s.chip} aria-current={isCurrent ? 'step' : undefined} className="flex items-center gap-[7px] text-[14px] font-bold text-bone">
                  {isDone ? (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-jade">
                      <Icon name="check" size={15} color="#1B1420" strokeWidth={2.6} />
                    </span>
                  ) : (
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-[13px] ${isCurrent ? 'border-marigold text-marigold' : 'border-line text-bone-muted'}`}
                    >
                      {i + 1}
                    </span>
                  )}
                  <span className={phone ? 'sr-only' : undefined}>
                    <span className="sr-only">{isDone ? COPY.guide.done : isCurrent ? COPY.guide.current : COPY.guide.notYet} </span>
                    {s.chip}
                  </span>
                </li>
              );
            })}
          </ol>
          <button type="button" className={`${ui.textButton} ml-auto min-h-10`} onClick={() => setHidden(true)}>
            {COPY.guide.hide}
          </button>
        </div>

        {step === null ? (
          <div className="mt-1.5">
            <p className={`m-0 font-display soft italic text-bone ${phone ? 'text-[17px]' : 'text-[18.5px]'}`}>{COPY.guide.wholeCycle}</p>
            <p className="m-0 mt-1 text-[14px] text-bone-muted">{COPY.guide.wholeCycleLine}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-3">
              <button type="button" className={ui.outline} onClick={() => void fresh.start()} disabled={fresh.busy}>
                <Icon name="restart" size={16} />
                {fresh.busy ? COPY.demo.seeding : COPY.demo.freshDemo}
              </button>
              <Link to="/signin" className="inline-flex min-h-11 items-center font-bold">
                {COPY.frame.makeRealAccount}
              </Link>
            </div>
            {fresh.error && (
              <p role="alert" className={`${ui.error} mt-2`}>
                {fresh.error}
              </p>
            )}
          </div>
        ) : (
          <div className="mt-1.5">
            <p className={`m-0 font-display soft italic text-bone ${phone ? 'text-[17px]' : 'text-[18.5px]'}`}>{info.question}</p>
            <p className={`m-0 mt-0.5 text-bone-muted ${phone ? 'text-[13.5px]' : 'text-[14px]'}`}>{phone ? info.phone : info.desk}</p>
            {shown === 2 && (
              <Link to="/vault/drill" className={`${ui.outline} mt-2.5 no-underline`}>
                {COPY.guide.openDrill}
              </Link>
            )}
            {shown === 3 && (
              <ul aria-label={COPY.guide.watchFor} className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
                {WATCH.map((f) => {
                  const ok = guide.flags[f];
                  return (
                    <li
                      key={f}
                      className={`inline-flex items-center gap-1.5 rounded-full py-1 pl-[7px] pr-2.5 ${phone ? 'text-[12.5px]' : 'text-[13px]'} ${ok ? 'bg-jade/12 text-bone' : 'border border-dashed border-line text-bone-muted'}`}
                    >
                      <Icon name={ok ? 'check' : 'circle'} size={15} color={ok ? '#7FD1C7' : '#C7B8A4'} strokeWidth={ok ? 2.4 : 1.8} />
                      <span>
                        <span className="sr-only">{ok ? COPY.guide.done : COPY.guide.notYet} </span>
                        {COPY.guide.watch[f as keyof typeof COPY.guide.watch]}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
