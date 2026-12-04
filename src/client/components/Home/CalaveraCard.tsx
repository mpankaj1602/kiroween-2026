import { COPY } from '../../copy';
import { useOwner } from '../../owner/OwnerProvider';
import { ui } from '../ui';
import { flower } from '../Visual/Marigolds';

/**
 * Demo desktop Home: the calavera from step 1, as a small arched card. "Show it again" reopens it in the rail.
 * Before any check-in it says how to get one.
 */
export function CalaveraCard() {
  const { checkIn } = useOwner();
  const lines = checkIn.calavera.lines;
  return (
    <section
      aria-labelledby="cal-card-h"
      className="relative border border-line bg-raised px-5 pb-3.5 pt-4 text-center"
      style={{ borderRadius: '126px 126px 16px 16px / 70px 70px 16px 16px' }}
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 22 22" width="22" height="22" className="mx-auto block">
        {flower(11, 11, 22, 'm')}
      </svg>
      <h2 id="cal-card-h" className="m-0 mt-1.5 font-display soft text-[20px] font-semibold text-bone">
        {COPY.calavera.heading}
      </h2>
      <p className="m-0 mt-0.5 text-[13px] text-bone-muted">{COPY.home.calaveraFrom}</p>
      {lines ? (
        <>
          <p className="m-0 mt-2.5 line-clamp-2 text-left font-display soft text-[15px] italic leading-snug text-bone">{lines.join(' ')}</p>
          <button
            type="button"
            className={`${ui.outline} mt-3 w-full`}
            onClick={() => {
              checkIn.setOpen(true);
            }}
          >
            {COPY.home.showAgain}
          </button>
        </>
      ) : (
        <p className="m-0 mt-3 text-[14px] text-bone">{COPY.home.calaveraNotYet}</p>
      )}
      <p className="m-0 mt-2.5 text-xs leading-snug text-bone-muted">{COPY.calavera.credit}</p>
    </section>
  );
}
