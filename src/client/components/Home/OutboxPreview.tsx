import { Link } from 'react-router-dom';
import { COPY } from '../../copy';
import { collapseBatches, dayLabel, recipientLabel, upcomingLines } from '../../lib/outboxRows';
import { useOwner } from '../../owner/OwnerProvider';
import { Icon } from '../Frame/Icon';
import { useStatusModel } from '../Status/useStatusModel';
import { ui } from '../ui';

/** The dashed ring with the day a message went out. */
export function DayRing({ label, small = false }: { label: string; small?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[50%] border-[1.5px] border-dashed border-dusk font-display soft font-semibold text-bone ${small ? 'h-9 w-[50px] text-[12.5px]' : 'h-10 w-14 text-[13.5px]'}`}
    >
      {label}
    </span>
  );
}

/**
 * Demo Home: the newest messages (3 on desktop, 4 on a phone) and what comes next if nobody checks in.
 * `narrow` (desktop, next to the open calavera) shows 2 rows and the short note, so Home stays one screen.
 */
export function OutboxPreview({ narrow = false }: { narrow?: boolean }) {
  const { me, outbox, contacts, breakpoint } = useOwner();
  const model = useStatusModel();
  if (!me.checkin || !model) return null;
  const desktop = breakpoint === 'desktop';
  const all = outbox.messages ?? [];
  const rows = collapseBatches(all, me.email).slice(0, desktop ? (narrow ? 2 : 3) : 4);
  const keepers = contacts.contacts?.length ?? 0;
  const next = upcomingLines(model.s, model.when, keepers, me.displayName ?? COPY.release.unnamedOwner);
  return (
    <section aria-labelledby="outbox-h" className={desktop ? `${ui.panel} px-[18px] pb-3.5 pt-3` : ''}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="outbox-h" className={`m-0 font-display soft font-semibold text-bone ${desktop ? 'text-[21px]' : 'text-[18.5px]'}`}>
          {COPY.home.outboxHeading}
        </h2>
        <span className="text-[13px] text-bone-muted">{desktop && !narrow ? COPY.home.outboxNote : COPY.home.outboxNoteShort}</span>
        <Link to="/outbox" className="ml-auto inline-flex min-h-11 items-center text-[14px] font-bold">
          {desktop ? COPY.home.allMessages(all.length) : COPY.home.allShort(all.length)}
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="m-0 mt-2 text-[14px] text-bone-muted">{COPY.demo.outboxEmpty}</p>
      ) : (
        <ol aria-label={COPY.outbox.listLabel} className="m-0 list-none p-0">
          {rows.map((m) => {
            const to = recipientLabel(m, all, me.email, keepers);
            const isNew = outbox.isNew(m.id);
            const day = dayLabel(m, me.checkin!, me.msPerDay);
            return desktop ? (
              <li key={m.id} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3.5 border-t border-hairline py-[7px]">
                <DayRing label={day} />
                <div className="min-w-0">
                  <p className="m-0 flex items-center gap-1.5 text-[12.5px] text-bone-muted">
                    {isNew && <span className={ui.pillNew}>{COPY.frame.newTag}</span>}
                    <span className="truncate">{to}</span>
                  </p>
                  <p className="m-0 truncate text-[15px] font-bold text-bone">{m.subject}</p>
                </div>
                <Link to={`/outbox?open=${encodeURIComponent(m.id)}`} aria-label={COPY.home.readLabel(m.subject)} className={`${ui.outline} no-underline`}>
                  {COPY.home.read}
                </Link>
              </li>
            ) : (
              <li key={m.id} className="border-t border-hairline">
                <Link to={`/outbox?open=${encodeURIComponent(m.id)}`} className="flex min-h-[52px] items-center gap-3 py-1.5 text-bone no-underline hover:text-bone">
                  <DayRing label={day} small />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[12.5px] text-bone-muted">
                      {isNew && <span className={ui.pillNew}>{COPY.frame.newTag}</span>}
                      <span className="truncate">{to}</span>
                    </span>
                    <span className="block truncate text-[14.5px] font-bold">{m.subject}</span>
                  </span>
                  <Icon name="chevronRight" color="#C7B8A4" />
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      {desktop && next.length > 0 && (
        <p className="m-0 mt-2 flex gap-2 border-t border-hairline pt-2.5 text-[13.5px] text-bone-muted">
          <Icon name="clock" color="#C7B8A4" className="mt-px" />
          <span>
            <strong className="text-bone">{COPY.home.nextOnly}</strong> {next.join(' ')}
          </span>
        </p>
      )}
    </section>
  );
}
