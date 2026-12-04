import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { COPY } from '../copy';
import { Icon } from '../components/Frame/Icon';
import { DayRing } from '../components/Home/OutboxPreview';
import { useStatusModel } from '../components/Status/useStatusModel';
import { ui } from '../components/ui';
import { dayLabel, isToOwner, messageKind, releaseLinkParts, upcomingLines } from '../lib/outboxRows';
import { copyShare, readDemoShares, shareEmails, type ShareEmail } from '../lib/shareEmails';
import { useOwner } from '../owner/OwnerProvider';

/**
 * Demo outbox: every email the app would have sent, newest first. Release emails show their body at once, and the
 * link inside opens the release portal in a new tab, so this outbox (and the other keepers' emails) stays put.
 * Other emails open with "Read". After them come the emails the owner sent each keeper at setup, rebuilt in this
 * browser from the demo shares, each with "Copy share". Opening this view marks every message as seen. It ends with
 * what is still to come if nobody checks in.
 */
export default function OutboxPage() {
  const { me, outbox, contacts, guide } = useOwner();
  const model = useStatusModel();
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
      el.querySelector<HTMLElement>('button[aria-expanded], a[href]')?.focus({ preventScroll: true });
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
  // The tour's step 4c points at the newest release email's link.
  const firstRelease = messages?.find((m) => messageKind(m.subject) === 'release')?.id;
  const toggle = (id: string) =>
    setOpen((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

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
          const release = messageKind(m.subject) === 'release';
          const isOpen = release || open.has(m.id);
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
                {!release && (
                  <button type="button" aria-expanded={isOpen} aria-controls={bodyId} className={ui.outline} onClick={() => toggle(m.id)}>
                    {COPY.home.read}
                  </button>
                )}
              </div>
              <div id={bodyId} hidden={!isOpen} className="mt-2 rounded-control border border-hairline bg-rail p-3 sm:ml-[70px]">
                <p className="m-0 whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-bone">
                  {release
                    ? releaseLinkParts(m.body).map((part, i, parts) =>
                        part.href ? (
                          <a
                            key={i}
                            href={part.href}
                            target="_blank"
                            rel="noopener"
                            data-tour={m.id === firstRelease && parts.findIndex((x) => x.href) === i ? 'keeper-link' : undefined}
                            className="break-all font-bold"
                            onClick={() => guide.mark('openedLink')}
                          >
                            {part.text}
                          </a>
                        ) : (
                          part.text
                        ),
                      )
                    : m.body}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {messages && <ShareEmails />}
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

/**
 * The emails each keeper got from the owner at setup. They are built here from the demo shares in this browser and
 * never sent to the server. Without demo shares in this browser, one line says where they are.
 */
function ShareEmails() {
  const { me, contacts } = useOwner();
  const list = contacts.contacts;
  const rows = useMemo(() => {
    if (!list || list.length === 0) return null;
    const shares = readDemoShares(me.ownerId);
    // The same name the setup email used (ContactSetup).
    const name = me.displayName || me.email || COPY.contacts.ownerFallbackName;
    return shares ? shareEmails(shares, list, name, window.location.origin) : [];
  }, [list, me.ownerId, me.displayName, me.email]);
  if (rows === null) return null;
  if (rows.length === 0) {
    return (
      <p data-tour="shares" className="m-0 border-t border-hairline pt-3 text-[14px] text-bone-muted">
        {COPY.outbox.noShares}
      </p>
    );
  }
  return (
    <ol aria-label={COPY.outbox.sharesLabel} data-tour="shares" className="m-0 list-none p-0">
      {rows.map((row) => (
        <ShareEmailRow key={row.id} row={row} />
      ))}
    </ol>
  );
}

function ShareEmailRow({ row }: { row: ShareEmail }) {
  const { announce, tour } = useOwner();
  const [isOpen, setIsOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const bodyId = `msg-${row.id}`;
  const copy = async () => {
    try {
      await copyShare(row.share);
      setState('copied');
      announce('result', COPY.outbox.shareCopied);
      // The tour counts keepers, never the share itself.
      tour.dispatch({ type: 'copied', keeper: row.to });
    } catch {
      setState('failed');
    }
  };
  return (
    <li data-testid="outbox-share" className="border-t border-hairline py-3">
      <div className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3.5">
        <DayRing label={COPY.outbox.setupLabel} />
        <div className="min-w-0">
          <p className="m-0 truncate text-[12.5px] text-bone-muted">{COPY.outbox.toKeeper(row.to)}</p>
          <p className="m-0 text-[15px] font-bold text-bone">{row.subject}</p>
        </div>
        <button type="button" aria-expanded={isOpen} aria-controls={bodyId} className={ui.outline} onClick={() => setIsOpen((o) => !o)}>
          {COPY.home.read}
        </button>
      </div>
      <div className="mt-2 sm:ml-[70px]">
        <p className="m-0 text-[13px] text-bone-muted">{COPY.outbox.sentByYou}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" data-copy-share="" className={ui.outlineMarigold} onClick={() => void copy()}>
            <Icon name="copy" size={16} />
            {COPY.outbox.copyShare}
          </button>
          {state === 'copied' && <span className="text-[13.5px] font-bold text-jade">{COPY.outbox.shareCopied}</span>}
        </div>
        {state === 'failed' && (
          <p role="alert" className={`${ui.error} mt-2`}>
            {COPY.outbox.copyShareFailed}
          </p>
        )}
      </div>
      <div id={bodyId} hidden={!isOpen} className="mt-2 rounded-control border border-hairline bg-rail p-3 sm:ml-[70px]">
        <p className="m-0 whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-bone">{row.body}</p>
      </div>
    </li>
  );
}
