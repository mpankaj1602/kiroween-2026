import { Link } from 'react-router-dom';
import { COPY } from '../../copy';
import { formatShortDate } from '../../lib/format';
import { Icon } from '../Frame/Icon';
import { MiniLine, TimelineText } from '../Status/MiniLine';
import { useStatusModel } from '../Status/useStatusModel';
import { ui } from '../ui';

/**
 * Phone and tablet Home, outside the demo: the full status at the top of the page. The state name is the page
 * heading, then the next event with an absolute date, the time left as a draining bar, the rhythm, and the line.
 * The dock below holds only "Check in now" here, so the status is not said twice.
 */
export function HomeStatus() {
  const m = useStatusModel();
  if (!m) return null;
  const { c, s } = m;
  const left = m.daysLeft;
  const pct = left ? Math.round((left.left / left.total) * 100) : 0;
  return (
    <section aria-labelledby="home-state">
      <p className={ui.eyebrow}>{COPY.status.eyebrow}</p>
      <h1 id="home-state" className={`m-0 mt-1 flex items-center gap-2.5 font-display soft text-[40px] font-[620] leading-[1.05] ${m.tone.text}`}>
        <Icon name={m.tone.icon} size={32} color={m.tone.colour} strokeWidth={2} />
        {m.label}
      </h1>
      {c.state === 'ACTIVE' ? (
        <p className="m-0 mt-2 text-[16px] text-bone">
          {COPY.home.nextDueLead} <strong>{m.when(s.due)}</strong>.
        </p>
      ) : (
        <p className="m-0 mt-2 text-[16px] text-bone">{m.description}</p>
      )}
      {left && (
        <>
          <div
            role="meter"
            aria-label={COPY.home.timeLeft}
            aria-valuemin={0}
            aria-valuemax={left.total}
            aria-valuenow={left.left}
            aria-valuetext={COPY.status.daysLeft(left.left, left.total)}
            className="mt-3.5 h-2.5 overflow-hidden rounded-[5px] bg-raised"
          >
            <div className="bar-fill h-full rounded-[5px] bg-jade" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[14px] font-bold text-bone">{COPY.status.daysLeft(left.left, left.total)}</span>
            <span className="text-[13.5px] text-bone-muted">
              {COPY.home.every(c.intervalDays)} · <Link to="/settings#rhythm">{COPY.home.change}</Link>
            </span>
          </div>
        </>
      )}
      {m.warning && (
        <p className="m-0 mt-2 flex items-center gap-[7px] text-[13.5px] text-bone-muted">
          <Icon name="check" size={16} color="#7FD1C7" strokeWidth={2.2} />
          {COPY.status.nothingSent}
        </p>
      )}
      <div className="mt-3">
        <MiniLine
          s={s}
          day={m.day}
          released={c.state === 'RELEASED'}
          bg="#1B1420"
          phaseLabels
          label={(b) => (b === 'start' ? '' : b === 'end' ? COPY.home.keepersEnd(formatShortDate(s.release.at)) : b.kind === 'due' ? formatShortDate(b.at) : '')}
        />
        <TimelineText s={s} day={m.day} nowLabel={COPY.home.now} when={m.whenShort} />
      </div>
    </section>
  );
}
