import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { COPY } from '../copy';
import { Icon } from '../components/Frame/Icon';
import { DayRing } from '../components/Home/OutboxPreview';
import { useStatusModel } from '../components/Status/useStatusModel';
import { ui } from '../components/ui';
import { dayLabel, isToOwner, keeperName, messageKind, releasePathFrom, upcomingLines } from '../lib/outboxRows';
import { useOwner } from '../owner/OwnerProvider';

/**
 * Demo outbox: every email the app would have sent, newest first, with a "Read" disclosure for each body. Release
 * emails offer "Open <keeper>'s link", which opens the release portal in this tab as that keeper would. Opening
 * this view marks every message as seen. It ends with what is still to come if nobody checks in.
 */
export default function OutboxPage() {
  const { me, outbox, contacts, guide } = useOwner();
  const model = useStatusModel();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const openParam = params.get('open');
  const [open, setOpen] = useState<Set<string>>(() => new Set(openParam ? [openParam] : []));
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const { markSeen, messages } = outbox;

  // Mark what is on screen whenever a message arrives while the view is open (the poll replaces the array
  // every 2 s, so this keys on the ids, not the array).
  const ids = messages?.map((m) => m.id).join(',');
  useEffect(() => {
    if (ids !== undefined) markSeen(ids ? ids.split(',') : []);
  }, [ids]);

  // Arriving from a "Read" on Home: that message is open and in view.
  const focused = useRef(false);
  useEffect(() => {
    if (!openParam || focused.current || !messages) return;
    const el = rowRefs.current[openParam];
    if (el) {
      focused.current = true;
      el.scrollIntoView({ block: 'center' });
      el.querySelector<HTMLButtonElement>('button[aria-expanded]')?.focus({ preventScroll: true });
    }
  }, [openParam, messages]);

  if (!me.demoMode) {
    return (
      <div className="space-y-4">
        <h1 className={ui.pageTitle}>{COPY.frame.headings.outbox}</h1>
        <p className="m-0 text-[15px] text-bone">
          {COPY.outbox.notInDemo} <Link to="/settings">{COPY.outbox.turnOnInSettings}</Link>
        </p>
      </div>
    );
  }

  const keepers = contacts.contacts?.length ?? 0;
  const next = model ? upcomingLines(model.s, model.when, keepers, me.displayName ?? COPY.release.unnamedOwner) : [];
  const toggle = (id: string) =>
    setOpen((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });
  const openLink = (path: string) => {
    guide.mark('openedLink');
    navigate(path);
  };

  return (
    <div className="max-w-[760px] space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h1 className={ui.pageTitle}>{COPY.frame.headings.outbox}</h1>
        <span className="text-[14px] text-bone-muted">{COPY.home.outboxNote}</span>
      </div>
      {outbox.error && (
        <p role="alert" className={ui.error}>
          {outbox.error}
        </p>
      )}
      {messages?.length === 0 && <p className="m-0 text-[15px] text-bone-muted">{COPY.demo.outboxEmpty}</p>}
      <ol aria-label={COPY.outbox.listLabel} className="m-0 list-none p-0">
        {messages?.map((m) => {
          const toYou = isToOwner(m.recipient, me.email);
          const isOpen = open.has(m.id);
          const path = messageKind(m.subject) === 'release' ? releasePathFrom(m.body) : null;
          const bodyId = `msg-${m.id}`;
          return (
            <li
              key={m.id}
              ref={(el) => {
                rowRefs.current[m.id] = el;
              }}
              data-testid="outbox-message"
              className="border-t border-hairline py-3"
            >
              <div className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3.5">
                <DayRing label={me.checkin ? dayLabel(m, me.checkin, me.msPerDay) : ''} />
                <div className="min-w-0">
                  <p className="m-0 flex items-center gap-1.5 text-[12.5px] text-bone-muted">
                    {outbox.isNew(m.id) && <span className={ui.pillNew}>{COPY.frame.newTag}</span>}
                    <span className="truncate">{toYou ? COPY.outbox.toYou : COPY.outbox.toKeeper(m.recipient)}</span>
                  </p>
                  <p className="m-0 text-[15px] font-bold text-bone">{m.subject}</p>
                </div>
                <button type="button" aria-expanded={isOpen} aria-controls={bodyId} className={ui.outline} onClick={() => toggle(m.id)}>
                  {COPY.home.read}
                </button>
              </div>
              {path && (
                <button type="button" className={`${ui.outlineMarigold} mt-2 sm:ml-[70px]`} onClick={() => openLink(path)}>
                  <Icon name="keepers" size={16} />
                  {COPY.outbox.openLink(keeperName(m.recipient))}
                </button>
              )}
              <div id={bodyId} hidden={!isOpen} className="mt-2 rounded-control border border-hairline bg-rail p-3 sm:ml-[70px]">
                <p className="m-0 whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-bone">{m.body}</p>
              </div>
            </li>
          );
        })}
      </ol>
      {next.length > 0 && (
        <p className="m-0 flex gap-2 border-t border-hairline pt-3 text-[14px] text-bone-muted">
          <Icon name="clock" color="#C7B8A4" className="mt-px" />
          <span>
            <strong className="text-bone">{COPY.home.nextOnly}</strong> {next.join(' ')}
          </span>
        </p>
      )}
    </div>
  );
}
