import { COPY, GHOST } from '../../copy';
import { Card, ghostButtonClass } from '../Shell';

/** Demo mode only: a three-step "Try this" card so judges find the signature features without help. */
export function JudgeGuide() {
  const show = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <Card className="border-violet-700">
      <h2 className="text-lg font-semibold">
        <span aria-hidden="true">{GHOST} </span>
        {COPY.judgeGuide.heading}
      </h2>
      <p className="text-sm text-slate-400">{COPY.judgeGuide.intro}</p>
      <ol className="mt-3 space-y-2" data-testid="judge-guide">
        {COPY.judgeGuide.steps.map((s, i) => (
          <li key={s.target} className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 p-3">
            <div>
              <p className="font-medium">
                {i + 1}. {s.label}
              </p>
              <p className="text-xs text-slate-400">{s.detail}</p>
            </div>
            <button className={ghostButtonClass} onClick={() => show(s.target)}>
              {COPY.judgeGuide.go}
            </button>
          </li>
        ))}
      </ol>
    </Card>
  );
}
