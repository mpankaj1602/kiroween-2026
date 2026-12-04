import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { COPY } from '../../copy';
import { drillGapHref } from '../../lib/drill';
import { useOwner } from '../../owner/OwnerProvider';
import { STORY_DAYS } from '../../../shared/aiTypes';
import { Icon } from '../Frame/Icon';
import { ui } from '../ui';

/**
 * The Death Drill report (`/vault/drill`), from B-Phone-Vault: what the family would face, day by day; the gaps,
 * each with a button that opens the editor with the right type; and the closing line. Plain text only: AI output
 * is never rendered as HTML or Markdown.
 */
export function DrillReport() {
  const { vault, drill, guide, announce, now } = useOwner();
  const { state } = useLocation() as { state: { focusGap?: number } | null };
  const gapRefs = useRef<(HTMLLIElement | null)[]>([]);
  const view = drill.report;

  // Back from the editor: focus lands on the gap that was just filled.
  useEffect(() => {
    if (state?.focusGap !== undefined) gapRefs.current[state.focusGap]?.focus();
  }, [state?.focusGap]);

  const rehearse = async () => {
    const r = await drill.run();
    if (r) {
      guide.mark('drilled');
      announce('result', COPY.vaultView.ready(r.gaps.length));
    }
  };

  return (
    <div id="drill">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={ui.pageTitle}>{COPY.drill.heading}</h1>
        {view && (
          <button type="button" className={ui.outline} onClick={() => void rehearse()} disabled={drill.busy || !vault.key}>
            <Icon name="restart" size={17} />
            {COPY.drill.again}
          </button>
        )}
      </div>
      {!view && (
        <div className="mt-3 space-y-3">
          <p className="m-0 text-[15px] text-bone">{COPY.drill.intro}</p>
          <button type="button" data-tour="rehearse" className={ui.primary} onClick={() => void rehearse()} disabled={drill.busy || !vault.key}>
            {COPY.vaultView.rehearse}
          </button>
        </div>
      )}
      {drill.busy && (
        <p role="status" className="m-0 mt-3 text-[14px] text-bone-muted">
          {COPY.drill.running}
        </p>
      )}
      {drill.error && (
        <p role="alert" className={`${ui.error} mt-3`}>
          {drill.error}
        </p>
      )}
      {view && !drill.busy && (
        <div data-testid="drill-result" className="mt-2">
          <p data-tour="report" className="m-0 text-[13px] text-bone-muted">
            {now - view.at < 60_000 ? COPY.vaultView.drillJustNow : COPY.vaultView.drillEarlier}.
            {view.source === 'ai' && ` ${COPY.vaultView.readNote(view.read.entries, view.read.entriesTotal, view.read.items, view.read.itemsTotal)}`}
          </p>
          {view.note && <p className="m-0 mt-2 rounded-control border border-dashed border-plum-line px-3 py-2 text-[14px] text-bone">{view.note}</p>}

          <section aria-labelledby="face-h" className="mt-5">
            <h2 id="face-h" className={ui.eyebrow}>
              {COPY.drill.storyHeading}
            </h2>
            <ol className="relative m-0 mt-3 list-none space-y-3 p-0 before:absolute before:bottom-2 before:left-[3.5px] before:top-2 before:w-px before:bg-line">
              {STORY_DAYS.map((d) => (
                <li key={d} className="relative grid grid-cols-[72px_minmax(0,1fr)] gap-2">
                  <span className="relative flex items-start gap-2.5 pl-0 font-display soft text-[15px] font-semibold text-marigold">
                    <span aria-hidden="true" className="mt-[7px] inline-block h-2 w-2 shrink-0 rotate-45 border border-marigold bg-night" />
                    {COPY.drill.days[d]}
                  </span>
                  <span className="text-[14.5px] leading-[1.45] text-bone">{view.story[d]}</span>
                </li>
              ))}
            </ol>
            <p className="m-0 mt-2.5 text-[12.5px] italic text-bone-muted">{view.source === 'ai' ? COPY.drill.aiMade : COPY.drill.ruleMade}</p>
          </section>

          <section aria-labelledby="gaps-h" className="mt-6">
            <h2 id="gaps-h" className="m-0 flex items-baseline gap-2 font-display soft text-[19px] font-semibold text-bone">
              {COPY.drill.gapsHeading}
              <span className="font-body text-[13px] font-normal text-bone-muted">{COPY.vaultView.gapsFound(view.gaps.length)}</span>
            </h2>
            {view.gaps.length === 0 ? (
              <p className="m-0 mt-2 text-[14.5px] text-bone">{COPY.drill.noGaps}</p>
            ) : (
              <ul className="m-0 mt-2 list-none p-0" data-testid="drill-gaps" data-tour="gaps">
                {view.gaps.map((g, i) => {
                  const added = drill.added[i];
                  return (
                    <li
                      key={i}
                      ref={(el) => {
                        gapRefs.current[i] = el;
                      }}
                      tabIndex={-1}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-hairline py-3"
                    >
                      <p className={`m-0 text-[14.5px] leading-[1.4] ${added ? 'text-bone-muted line-through' : 'text-bone'}`}>{g.text}</p>
                      {added ? (
                        <p className="m-0 max-w-[180px] text-[13px] font-bold text-jade">{COPY.vaultView.added(added)}</p>
                      ) : (
                        <Link to={drillGapHref(g.entryType, i)} className={`${ui.outlineMarigold} max-w-[180px] text-left`}>
                          <Icon name="plus" size={16} strokeWidth={2} />
                          <span>{COPY.vaultView.addType[g.entryType]}</span>
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <p className="m-0 mt-5 font-display soft text-[16px] italic text-bone" data-testid="drill-closing">
            {view.closing}
          </p>
        </div>
      )}
    </div>
  );
}
