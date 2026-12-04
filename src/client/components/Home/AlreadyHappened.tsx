import { COPY } from '../../copy';
import { formatEventDate } from '../../lib/format';
import { useOwner } from '../../owner/OwnerProvider';
import { useStatusModel } from '../Status/useStatusModel';
import { ui } from '../ui';
import { Marigolds } from '../Visual/Marigolds';

/** The dated events the client knows about, newest first, with the check-ins piling up as marigolds. */
export function AlreadyHappened() {
  const m = useStatusModel();
  const { me } = useOwner();
  if (!m) return null;
  const { c, s } = m;
  const demo = me.demoMode;
  const count = c.checkinCount ?? 0;
  const when = (at: number, day: number) => (demo ? COPY.status.dayLabel(Math.round(day)) : formatEventDate(at));
  type Item = { at: number; day: number; text: string };
  const raw: (Item | false)[] = [
    { at: c.lastCheckinAt, day: 0, text: COPY.home.past.checkin },
    c.lastPingAt !== null && c.lastPingAt > c.lastCheckinAt && { at: c.lastPingAt, day: (c.lastPingAt - c.lastCheckinAt) / me.msPerDay, text: COPY.home.past.ping },
    s.due.recorded && { at: s.due.at, day: s.due.day, text: COPY.home.past.due },
    s.final.recorded && { at: s.final.at, day: s.final.day, text: COPY.home.past.final },
    s.grace.recorded && { at: s.grace.at, day: s.grace.day, text: COPY.home.past.grace },
    s.release.recorded && { at: s.release.at, day: s.release.day, text: COPY.home.past.release },
  ];
  const items = raw.filter((x): x is Item => x !== false).sort((a, b) => b.at - a.at);
  return (
    <section aria-labelledby="past-h">
      <h2 id="past-h" className={ui.eyebrow}>
        {COPY.home.alreadyHappened}
      </h2>
      {count > 0 && (
        <p className="m-0 mt-2 flex items-center gap-2 text-[13px] text-bone-muted">
          <Marigolds count={count} size="small" />
          {(demo ? COPY.status.checkinsDemo : COPY.status.checkins)(count)}
        </p>
      )}
      <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
        {items.map((i) => (
          <li key={i.text} className="grid grid-cols-[minmax(88px,auto)_1fr] gap-3 text-[14px] leading-[1.35]">
            <span className="tabular-nums text-bone-muted">{when(i.at, i.day)}</span>
            <span className="text-bone">{i.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
