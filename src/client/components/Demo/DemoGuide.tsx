import { COPY, GHOST } from '../../copy';
import { scrollToId } from '../../lib/scroll';
import { Card, ghostButtonClass } from '../Shell';

/**
 * Demo mode only: a three-step "Try this" list so visitors find the signature features without help.
 * `embedded` drops the card and the heading emoji, for when the ghost guide hosts it.
 */
export function DemoGuide({ embedded = false }: { embedded?: boolean }) {
  const body = (
    <>
      <h2 className="text-lg font-semibold">
        {!embedded && <span aria-hidden="true">{GHOST} </span>}
        {COPY.demoGuide.heading}
      </h2>
      <ol className="mt-3 space-y-2" data-testid="demo-guide">
        {COPY.demoGuide.steps.map((s, i) => (
          <li key={s.target} className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 p-3">
            <div>
              <p className="font-medium">
                {embedded && <span className="mr-2 text-xs font-medium uppercase tracking-wide text-slate-400">{COPY.ghost.stepOf(i + 1, COPY.demoGuide.steps.length)}</span>}
                {!embedded && `${i + 1}. `}
                {s.label}
              </p>
              <p className="text-xs text-slate-400">{s.detail}</p>
            </div>
            <button className={ghostButtonClass} onClick={() => scrollToId(s.target)}>
              {COPY.demoGuide.go}
            </button>
          </li>
        ))}
      </ol>
    </>
  );
  return embedded ? <div>{body}</div> : <Card className="border-violet-700">{body}</Card>;
}
