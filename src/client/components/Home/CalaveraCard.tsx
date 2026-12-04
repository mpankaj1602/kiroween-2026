import { useEffect, useRef } from 'react';
import { COPY } from '../../copy';
import { useOwner } from '../../owner/OwnerProvider';
import { CalaveraView, milestoneLabel } from '../Calavera';
import { Icon } from '../Frame/Icon';
import { ui } from '../ui';
import { flower } from '../Visual/Marigolds';

/**
 * Desktop Home: the calavera. It opens with the full poem and Copy after a check-in, and the rail's "Read it"
 * moves focus here. Closed, it is a small arched card whose "Show it again" reopens it. Before any check-in
 * (demo only) it says how to get one.
 */
export function CalaveraCard() {
  const { me, checkIn } = useOwner();
  const lines = checkIn.calavera.lines;
  const heading = useRef<HTMLHeadingElement>(null);
  const showAgain = useRef<HTMLButtonElement>(null);
  const backToShowAgain = useRef(false);
  const { takeReveal, revealTick } = checkIn;

  // "Read it" (from any view) and "Show it again" open the card and move focus to its heading.
  useEffect(() => {
    if (!takeReveal()) return;
    heading.current?.focus({ preventScroll: true });
    const id = requestAnimationFrame(() => heading.current?.scrollIntoView({ block: 'nearest' }));
    return () => cancelAnimationFrame(id);
  }, [revealTick, takeReveal]);

  // Closing hands focus to "Show it again", which takes the open card's place.
  useEffect(() => {
    if (checkIn.open || !backToShowAgain.current) return;
    backToShowAgain.current = false;
    showAgain.current?.focus();
  }, [checkIn.open]);

  if (checkIn.open && lines) {
    return (
      <section id="calavera-card" data-tour="calavera" aria-labelledby="cal-card-h" className="card-in relative">
        <CalaveraView
          calavera={checkIn.calavera}
          milestone={milestoneLabel(me.checkin?.checkinCount)}
          headingId="cal-card-h"
          headingLevel={2}
          headingRef={heading}
        />
        <button
          type="button"
          aria-label={COPY.status.closeCalavera}
          onClick={() => {
            backToShowAgain.current = true;
            checkIn.setOpen(false);
          }}
          className="absolute right-2 top-5 inline-flex h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent text-bone-muted"
        >
          <Icon name="close" size={20} strokeWidth={2} />
        </button>
      </section>
    );
  }

  return (
    <section
      id="calavera-card"
      data-tour="calavera"
      aria-labelledby="cal-card-h"
      className="relative border border-line bg-raised px-5 pb-3.5 pt-4 text-center"
      style={{ borderRadius: '126px 126px 16px 16px / 70px 70px 16px 16px' }}
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 22 22" width="22" height="22" className="mx-auto block">
        {flower(11, 11, 22, 'm')}
      </svg>
      <h2 id="cal-card-h" ref={heading} tabIndex={-1} className="m-0 mt-1.5 font-display soft text-[20px] font-semibold text-bone">
        {COPY.calavera.heading}
      </h2>
      {me.demoMode && <p className="m-0 mt-0.5 text-[13px] text-bone-muted">{COPY.home.calaveraFrom}</p>}
      {lines ? (
        <>
          <p className="m-0 mt-2.5 line-clamp-2 text-left font-display soft text-[15px] italic leading-snug text-bone">{lines.join(' ')}</p>
          <button ref={showAgain} type="button" className={`${ui.outline} mt-3 w-full`} onClick={() => checkIn.reveal()}>
            {COPY.home.showAgain}
          </button>
        </>
      ) : (
        <p className="m-0 mt-3 text-[14px] text-bone">{checkIn.count > 0 ? COPY.calavera.writing : COPY.home.calaveraNotYet}</p>
      )}
      <p className="m-0 mt-2.5 text-xs leading-snug text-bone-muted">{COPY.calavera.credit}</p>
    </section>
  );
}
