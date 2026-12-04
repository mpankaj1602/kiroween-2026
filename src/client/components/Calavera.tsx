import { useState, type RefObject } from 'react';
import { COPY } from '../copy';
import { useCalavera, type CalaveraState } from '../hooks/useCalavera';
import { isMilestone } from '../lib/marigolds';
import { Icon } from './Frame/Icon';
import { GhostSvg } from './Visual/GhostSvg';
import { ui } from './ui';

/** The header for every 10th check-in, such as "10th check-in". */
export function milestoneLabel(count: number | undefined): string | null {
  return count !== undefined && isMilestone(count) ? COPY.status.milestone(count) : null;
}

/**
 * The calavera card: an arched panel with the ghost, the lines, the credit and Copy. Plain text only: each line
 * is a text node, never HTML or Markdown. Owner screens only.
 */
export function CalaveraView({
  calavera,
  milestone,
  headingId,
  headingLevel = 3,
  headingRef,
  arch = 'wide',
}: {
  calavera: CalaveraState;
  /** A header such as "10th check-in" for every 10th check-in. */
  milestone?: string | null;
  headingId?: string;
  /** 2 when the card is a section of its own (desktop Home), 3 under a result heading. */
  headingLevel?: 2 | 3;
  /** Focus target, for a view that moves focus to the card. */
  headingRef?: RefObject<HTMLHeadingElement | null>;
  arch?: 'wide' | 'tall';
}) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const { lines, source, pending, fallback } = calavera;
  if (!lines) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${lines.join('\n')}\n\n${COPY.calavera.credit}`);
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2000);
    } catch {
      setCopyState('failed');
    }
  };
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const radius = arch === 'wide' ? '179px 179px 14px 14px / 40px 40px 14px 14px' : '126px 126px 16px 16px / 70px 70px 16px 16px';
  return (
    <figure
      data-testid="calavera"
      data-source={source}
      aria-labelledby={headingId}
      className="m-0 border border-line bg-raised px-4 pb-3 pt-3.5"
      style={{ borderRadius: radius }}
    >
      <div className="flex flex-wrap items-center justify-center gap-[9px]">
        <GhostSvg size={30} />
        <Heading id={headingId} ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="m-0 font-display soft text-[20px] font-[620] text-bone">
          {COPY.calavera.heading}
        </Heading>
        {milestone && <span className="rounded-full border-[1.5px] border-jade px-2 py-0.5 text-xs font-bold text-jade">{milestone}</span>}
      </div>
      <blockquote className="m-0 mt-[9px] grid gap-[3px]">
        {lines.map((l, i) => (
          <p key={i} className="m-0 pl-3.5 -indent-3.5 font-display soft text-[15.5px] italic leading-[1.36] text-bone">
            {l}
          </p>
        ))}
      </blockquote>
      {pending && <p className="m-0 mt-2 text-[12.5px] text-bone-muted">{COPY.calavera.writing}</p>}
      {fallback && <p className="m-0 mt-2 text-[12.5px] text-bone-muted">{COPY.ai.fallback[fallback]}</p>}
      <div className="mt-2.5 flex items-center gap-3 border-t border-dashed border-line pt-[9px]">
        <figcaption className="m-0 flex-1 text-[12.5px] leading-snug text-bone-muted">{COPY.calavera.credit}</figcaption>
        <button type="button" className={ui.outline} onClick={() => void copy()}>
          <Icon name="copy" size={17} />
          {COPY.calavera.copy}
        </button>
      </div>
      <p role="status" className={copyState === 'idle' ? 'sr-only' : `m-0 mt-1.5 text-[12.5px] ${copyState === 'copied' ? 'text-jade' : 'text-coral'}`}>
        {copyState === 'copied' ? COPY.calavera.copied : copyState === 'failed' ? COPY.calavera.copyFailed : ''}
      </p>
    </figure>
  );
}

/** A one-off calavera, generated on mount (the check-in link page, where the vault is locked). */
export function Calavera({ displayName, vaultKey }: { displayName: string | null; vaultKey: CryptoKey | null }) {
  const calavera = useCalavera(displayName, vaultKey, 1);
  return <CalaveraView calavera={calavera} />;
}
