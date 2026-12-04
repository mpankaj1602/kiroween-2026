import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { COPY } from '../../copy';
import { useFreshDemo } from '../../hooks/useFreshDemo';
import { isMilestone } from '../../lib/marigolds';
import { collapseBatches, dayLabel, recipientLabel } from '../../lib/outboxRows';
import { useOwner } from '../../owner/OwnerProvider';
import { CalaveraView } from '../Calavera';
import { DisclaimerLine } from '../Frame/DisclaimerLine';
import { Icon } from '../Frame/Icon';
import { ui } from '../ui';
import { Candle, type CandleSize } from '../Visual/Candle';
import { Marigolds } from '../Visual/Marigolds';
import { MiniLine, TimelineText } from './MiniLine';
import { useStatusModel, type StatusModel } from './useStatusModel';

/** The one status live region: it speaks state changes only, never clock ticks or the first render. */
function StatusLive({ label }: { label: string }) {
  const [text, setText] = useState('');
  const prev = useRef(label);
  useEffect(() => {
    if (prev.current === label) return;
    prev.current = label;
    setText(COPY.status.live(label));
  }, [label]);
  return (
    <p role="status" className="sr-only">
      {text}
    </p>
  );
}

function StateHeading({ m, size }: { m: StatusModel; size: 'rail' | 'dock' | 'dockSmall' }) {
  const cls = { rail: 'text-[28px]', dock: 'text-[22px]', dockSmall: 'text-[20px]' }[size];
  const icon = { rail: 22, dock: 19, dockSmall: 18 }[size];
  return (
    <h2 data-testid="checkin-state" className={`m-0 flex items-center gap-2 whitespace-nowrap font-display soft font-[620] leading-[1.05] ${cls} ${m.tone.text}`}>
      <Icon name={m.tone.icon} size={icon} color={m.tone.colour} strokeWidth={2} />
      <span className="swap">{m.label}</span>
    </h2>
  );
}

function Checkins({ count, demo, small = false }: { count: number; demo: boolean; small?: boolean }) {
  return (
    <span className={`flex items-center gap-2 ${small ? 'text-xs' : 'text-[13px]'} text-bone-muted`}>
      <Marigolds count={count} size={small ? 'small' : 'rail'} />
      {(demo ? COPY.status.checkinsDemo : COPY.status.checkins)(count)}
    </span>
  );
}

function PausedLabel() {
  return (
    <p className="m-0 text-[13.5px] text-bone-muted" data-testid="clock-paused">
      {COPY.candle.pausedLabel}
    </p>
  );
}

/** "Check in now", or "Start a fresh demo" once a demo vault is released. Real released vaults have no button. */
function CheckInButton({ m, variant, buttonRef }: { m: StatusModel; variant: 'rail' | 'dock' | 'wide'; buttonRef?: RefObject<HTMLButtonElement | null> }) {
  const { me, checkIn } = useOwner();
  const fresh = useFreshDemo();
  const size = {
    rail: 'w-full min-h-[56px] text-[18.5px]',
    dock: 'min-h-[50px] px-4 text-base whitespace-nowrap self-center',
    wide: 'w-full min-h-[52px] text-[17px]',
  }[variant];
  if (m.c.state === 'RELEASED') {
    if (!me.demoMode) return null;
    return (
      <div className={variant === 'dock' ? 'self-center' : ''}>
        <button type="button" className={`${ui.primary} ${size}`} onClick={() => void fresh.start()} disabled={fresh.busy}>
          {fresh.busy ? COPY.demo.seeding : COPY.demo.freshDemo}
        </button>
        {fresh.error && (
          <p role="alert" className={`${ui.error} mt-1.5`}>
            {fresh.error}
          </p>
        )}
      </div>
    );
  }
  return (
    <button ref={buttonRef} type="button" className={`${ui.primary} ${size}`} onClick={() => void checkIn.run()} disabled={checkIn.busy}>
      {checkIn.busy ? COPY.status.checkingIn : COPY.checkin.button}
    </button>
  );
}

function CheckInError() {
  const { checkIn } = useOwner();
  if (!checkIn.error) return null;
  return (
    <p role="alert" className={ui.error}>
      {checkIn.error}
    </p>
  );
}

function milestoneLabel(count: number | undefined): string | null {
  return count !== undefined && isMilestone(count) ? COPY.status.milestone(count) : null;
}

/** Desktop: the calavera opens in the rail under the button, and stays until closed. Then a link reopens it. */
function RailCalaveraSlot() {
  const { me, checkIn } = useOwner();
  const heading = useRef<HTMLHeadingElement>(null);
  const calId = useId();
  const wasOpen = useRef(checkIn.open);
  const lastCount = useRef(checkIn.count);
  // Focus the result when it opens: after a check-in, or from "Your calavera" or Home's "Show it again".
  useEffect(() => {
    const opened = checkIn.open && (!wasOpen.current || checkIn.count !== lastCount.current);
    wasOpen.current = checkIn.open;
    lastCount.current = checkIn.count;
    if (opened) heading.current?.focus();
  }, [checkIn.open, checkIn.count]);
  if (checkIn.open) {
    return (
      <section aria-labelledby={`${calId}-done`} className="card-in space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id={`${calId}-done`} ref={heading} tabIndex={-1} className="m-0 font-display soft text-[20px] font-[620] text-jade">
              {COPY.status.doneHeading}
            </h3>
            <p className="m-0 mt-0.5 text-[14px] text-bone">{COPY.status.doneLine}</p>
          </div>
          <button
            type="button"
            aria-label={COPY.status.closeCalavera}
            onClick={() => checkIn.setOpen(false)}
            className="-mr-2 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-bone-muted"
          >
            <Icon name="close" size={20} strokeWidth={2} />
          </button>
        </div>
        <CalaveraView calavera={checkIn.calavera} milestone={milestoneLabel(me.checkin?.checkinCount)} headingId={calId} arch="tall" />
      </section>
    );
  }
  if (!checkIn.calavera.lines) return null;
  return (
    <button type="button" className={`${ui.textButton} self-start`} onClick={() => checkIn.setOpen(true)}>
      {COPY.status.reopenCalavera}
    </button>
  );
}

/** Demo clock: Start or Pause, Advance clock, and the "Day N of T" readout (not a live region). */
function ClockSection() {
  const { me, clock, readout } = useOwner();
  const fresh = useFreshDemo();
  const released = me.checkin?.state === 'RELEASED';
  return (
    <section id="advance-clock" aria-labelledby="clock-h" className="border-t border-hairline pt-3">
      <div className="flex items-baseline justify-between">
        <h3 id="clock-h" className={ui.eyebrow}>
          {COPY.status.clockHeading}
        </h3>
        <span className="text-[13px] text-bone-muted">{COPY.status.clockRate}</span>
      </div>
      <p className="m-0 mt-0.5 flex items-baseline gap-2">
        <span className="font-display soft text-[32px] font-semibold tabular-nums text-bone">{COPY.status.dayLabel(readout?.day ?? 0)}</span>
        <span className="text-[14px] text-bone-muted">{COPY.status.clockOf(readout?.total ?? 0)}</span>
        <span className={`ml-auto inline-flex items-center gap-1.5 text-[13px] ${clock.running ? 'text-jade' : 'text-bone-muted'}`}>
          <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${clock.running ? 'bg-jade' : 'bg-bone-muted'}`} />
          {clock.running ? COPY.status.clockRunning : COPY.status.clockPaused}
        </span>
      </p>
      <p className="m-0 mt-0.5 text-[13px] text-bone-muted">{clock.running ? COPY.demo.clockRunning : COPY.status.clockPausedLine}</p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {released ? (
          <button type="button" className={`${ui.outline} gap-1.5 px-2 text-[13.5px] whitespace-nowrap`} onClick={() => void fresh.start()} disabled={fresh.busy}>
            <Icon name="restart" size={16} />
            {fresh.busy ? COPY.demo.seeding : COPY.demo.freshDemo}
          </button>
        ) : (
          <button
            type="button"
            aria-pressed={clock.running}
            className={`${ui.outline} gap-1.5 px-2 text-[13.5px] whitespace-nowrap`}
            onClick={() => void (clock.running ? clock.pause() : clock.start())}
            disabled={clock.starting}
          >
            <Icon name={clock.running ? 'pause' : 'play'} size={16} />
            {clock.running ? COPY.demo.pauseClock : COPY.demo.startClock}
          </button>
        )}
        <button type="button" className={`${ui.outline} gap-1.5 px-2 text-[13.5px] whitespace-nowrap`} onClick={() => void clock.advance()} disabled={released}>
          <Icon name="advance" size={16} />
          {COPY.demo.advanceClock}
        </button>
      </div>
      {(clock.error || fresh.error) && (
        <p role="alert" className={`${ui.error} mt-2`}>
          {clock.error ?? fresh.error}
        </p>
      )}
    </section>
  );
}

/** The newest outbox message, linking to the outbox. */
function LatestMessage({ phone = false }: { phone?: boolean }) {
  const { me, outbox, contacts } = useOwner();
  const all = outbox.messages ?? [];
  const latest = collapseBatches(all, me.email)[0];
  if (!latest || !me.checkin) return null;
  const day = dayLabel(latest, me.checkin, me.msPerDay);
  const to = recipientLabel(latest, all, me.email, contacts.contacts?.length ?? 0);
  return (
    <Link to="/outbox" className={`flex items-center gap-2.5 text-bone no-underline hover:text-bone ${phone ? 'min-h-[50px] pt-0.5' : 'min-h-12'}`}>
      <Icon name="mail" size={22} color="#F2A31B" />
      <span className="min-w-0 flex-1">
        <span className={`flex items-center gap-1.5 text-bone-muted ${phone ? 'text-xs' : 'text-[12.5px]'}`}>
          {outbox.isNew(latest.id) && <span className={ui.pillNew}>{COPY.frame.newTag}</span>}
          <span className="truncate">{(phone ? COPY.status.latestLinePhone : COPY.status.latestLine)(day, to)}</span>
        </span>
        <span className={`block truncate font-bold ${phone ? 'text-[14.5px]' : 'text-[15px]'}`}>{latest.subject}</span>
      </span>
      <Icon name="chevronRight" color="#C7B8A4" />
    </Link>
  );
}

/** Desktop: the sticky rail, the densest region of the screen. */
function StatusRail() {
  const model = useStatusModel();
  const { me, checkIn } = useOwner();
  if (!model) return null;
  const m = model;
  const count = me.checkin?.checkinCount ?? 0;
  return (
    <div className="rail-surface flex flex-col gap-[11px] rounded-rail border border-hairline px-5 pb-3.5 pt-4">
      <StatusLive label={m.label} />
      <div>
        <p className={ui.eyebrow}>
          {COPY.status.eyebrow}
          {me.demoMode && <span className="tabular-nums"> · {COPY.status.dayEyebrow(Math.floor(m.day))}</span>}
        </p>
        <div className="mt-[5px]">
          <StateHeading m={m} size="rail" />
        </div>
        <div className="mt-0.5 flex items-stretch gap-3 border-b-2 border-line">
          <div className="-mb-[3px] self-end">
            <Candle fraction={m.candle.fraction} mode={m.candle.mode} size="rail" relight={checkIn.count} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 pb-2 pt-4">
            <p className="m-0 text-[14.5px] leading-[1.4] text-bone">{m.description}</p>
            {count > 0 && <Checkins count={count} demo={me.demoMode} />}
          </div>
        </div>
      </div>
      {m.candle.paused ? (
        <PausedLabel />
      ) : m.daysLeft ? (
        <p className="m-0 text-[14.5px] font-bold text-bone">{COPY.status.daysLeft(m.daysLeft.left, m.daysLeft.total)}</p>
      ) : null}
      {m.events.length > 0 && (
        <ul aria-label={COPY.status.nextEventsLabel} className="m-0 grid list-none gap-[7px] p-0">
          {m.events.map((e) => (
            <li key={e.text} className="grid grid-cols-[minmax(58px,auto)_1fr] gap-2 text-[14.5px] leading-[1.35]">
              <span className="font-bold tabular-nums text-coral">{e.label}</span>
              <span>{e.text}</span>
            </li>
          ))}
        </ul>
      )}
      {m.warning && (
        <p className="m-0 -mt-0.5 flex items-center gap-[7px] text-[13.5px] text-bone-muted">
          <Icon name="check" size={16} color="#7FD1C7" strokeWidth={2.2} />
          {COPY.status.nothingSent}
        </p>
      )}
      <div id="checkin">
        <CheckInButton m={m} variant="rail" />
        {m.c.state !== 'RELEASED' && <p className="m-0 mt-[7px] text-center text-[13px] text-bone-muted">{COPY.status.helper(m.c.intervalDays)}</p>}
        {m.c.state === 'RELEASED' && me.demoMode && <p className="m-0 mt-[7px] text-[13px] text-bone-muted">{COPY.demo.releasedDemo}</p>}
        <div className="mt-1.5">
          <CheckInError />
        </div>
      </div>
      <RailCalaveraSlot />
      {me.demoMode && <ClockSection />}
      {me.demoMode && (
        <section aria-labelledby="latest-h">
          <h3 id="latest-h" className={ui.eyebrow}>
            {COPY.status.latestHeading}
          </h3>
          <LatestMessage />
        </section>
      )}
      <DisclaimerLine />
    </div>
  );
}

/** The scalloped top edge of the dock, from the design. */
function Scallop() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 1600 8" preserveAspectRatio="xMinYMin slice" width="100%" height="8" className="-mb-px block">
      <path d={`M0 6 ${'a5 5 0 0 1 10 0 '.repeat(160)}V8 H0 Z`} fill="#261C2C" />
    </svg>
  );
}

/** Phone and tablet: after a check-in the dock grows into a non-modal result card. Escape or Close collapses it. */
function ResultCard({ onClose }: { onClose: () => void }) {
  const { me, checkIn } = useOwner();
  const model = useStatusModel();
  const heading = useRef<HTMLHeadingElement>(null);
  const calId = useId();
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [checkIn.count]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const count = me.checkin?.checkinCount ?? 0;
  return (
    <section aria-labelledby={`${calId}-done`} className="card-in max-h-[62dvh] overflow-y-auto">
      <div className="flex items-end gap-3 border-b-2 border-line">
        <div className="-mb-[3px]">
          {model && <Candle fraction={model.candle.fraction} mode={model.candle.mode} size="card" relight={checkIn.count} rays />}
        </div>
        <div className="min-w-0 flex-1 pb-2">
          <h2 id={`${calId}-done`} ref={heading} tabIndex={-1} className="m-0 font-display soft text-[23px] font-[620] leading-[1.1] text-jade">
            {COPY.status.doneHeading}
          </h2>
          <p className="m-0 mt-[3px] text-[14px] leading-[1.38] text-bone">{COPY.status.doneLine}</p>
          {count > 0 && (
            <div className="mt-1.5">
              <Checkins count={count} demo={me.demoMode} small />
            </div>
          )}
        </div>
        <button
          type="button"
          aria-label={COPY.status.closeCalavera}
          onClick={onClose}
          className="-mr-2 mt-0.5 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center self-start border-0 bg-transparent text-bone-muted"
        >
          <Icon name="close" size={20} strokeWidth={2} />
        </button>
      </div>
      <div className="mt-[11px]">
        <CalaveraView calavera={checkIn.calavera} milestone={milestoneLabel(me.checkin?.checkinCount)} headingId={calId} />
      </div>
    </section>
  );
}

/** Pressing the dock's state area opens Home (where the full status is). On Home it is plain text. */
function StateArea({ children, onHome }: { children: ReactNode; onHome: boolean }) {
  if (onHome) return <div className="min-w-0 flex-1">{children}</div>;
  return (
    <Link to="/" className="block min-w-0 flex-1 text-bone no-underline hover:text-bone">
      {children}
    </Link>
  );
}

function DockCandle({ m, size = 'dock' }: { m: StatusModel; size?: CandleSize }) {
  const { checkIn } = useOwner();
  return (
    <div className="-mb-0.5 shrink-0">
      <Candle fraction={m.candle.fraction} mode={m.candle.mode} size={size} relight={checkIn.count} />
    </div>
  );
}

function ReopenCalavera() {
  const { checkIn } = useOwner();
  if (!checkIn.calavera.lines) return null;
  return (
    <button type="button" className={`${ui.textButton} min-h-8 text-[12.5px]`} onClick={() => checkIn.setOpen(true)}>
      {COPY.status.reopenCalavera}
    </button>
  );
}

function DockRows({ m, buttonRef }: { m: StatusModel; buttonRef: RefObject<HTMLButtonElement | null> }) {
  const { me } = useOwner();
  const { pathname } = useLocation();
  const onHome = pathname === '/';
  const count = me.checkin?.checkinCount ?? 0;

  if (me.demoMode) {
    return (
      <>
        <div className="flex items-end gap-2.5">
          <DockCandle m={m} />
          <StateArea onHome={onHome}>
            <div className="pb-0.5">
              <p className={`${ui.eyebrow} text-[11.5px]`}>
                {COPY.status.eyebrow} <span className="tabular-nums">· {COPY.status.dayEyebrow(Math.floor(m.day))}</span>
              </p>
              <div className="mt-[3px]">
                <StateHeading m={m} size="dock" />
              </div>
              {m.candle.paused ? <PausedLabel /> : <p className="m-0 mt-1 text-[13px] leading-[1.35] text-bone">{m.shortLine}</p>}
            </div>
          </StateArea>
          <CheckInButton m={m} variant="dock" buttonRef={buttonRef} />
        </div>
        <CheckInError />
        <div className="mt-[9px]">
          <MiniLine s={m.s} day={m.day} released={m.c.state === 'RELEASED'} label={(b) => (b === 'start' ? COPY.status.dayLabel(0) : b === 'end' ? COPY.status.dayLabel(Math.round(m.s.totalDays)) : String(Math.round(b.day)))} />
          <TimelineText s={m.s} day={m.day} nowLabel={COPY.status.dayLabel(Math.floor(m.day))} when={m.whenShort} />
        </div>
        <DockClock />
        <div className="mt-2 border-t border-hairline">
          <LatestMessage phone />
        </div>
      </>
    );
  }

  if (m.c.state === 'RELEASED') {
    return (
      <Link to="/" className="flex min-h-12 items-center gap-2 py-2 text-[15px] font-bold text-bone no-underline">
        <StateHeading m={m} size="dockSmall" />
        <span className="font-normal text-bone-muted">{m.shortLine}</span>
      </Link>
    );
  }

  if (m.c.state === 'ACTIVE' && onHome) {
    return (
      <div className="pt-2">
        <CheckInButton m={m} variant="wide" buttonRef={buttonRef} />
        <CheckInError />
        <div className="flex justify-center">
          <ReopenCalavera />
        </div>
      </div>
    );
  }

  if (m.c.state === 'ACTIVE') {
    return (
      <>
        <div className="flex items-end gap-2.5">
          <DockCandle m={m} />
          <StateArea onHome={onHome}>
            <div className="pb-1">
              <StateHeading m={m} size="dockSmall" />
              {m.daysLeft && <p className="m-0 mt-[3px] text-[13.5px] text-bone">{COPY.status.daysLeft(m.daysLeft.left, m.daysLeft.total)}</p>}
              {count > 0 && (
                <div className="mt-1.5">
                  <Checkins count={count} demo={false} small />
                </div>
              )}
            </div>
          </StateArea>
          <CheckInButton m={m} variant="dock" buttonRef={buttonRef} />
        </div>
        <CheckInError />
        <ReopenCalavera />
      </>
    );
  }

  // OVERDUE, FINAL_REMINDER, GRACE: the dock rises to two rows and the button widens.
  return (
    <>
      <div className="flex items-end gap-2.5">
        <DockCandle m={m} />
        <StateArea onHome={onHome}>
          <div className="pb-1">
            <p className={`${ui.eyebrow} text-[11.5px]`}>{COPY.status.eyebrow}</p>
            <div className="mt-[3px]">
              <StateHeading m={m} size="dock" />
            </div>
            <p className="m-0 mt-1 text-[13px] leading-[1.35] text-bone">{m.shortLine}</p>
          </div>
        </StateArea>
      </div>
      <div className="mt-2">
        <CheckInButton m={m} variant="wide" buttonRef={buttonRef} />
        <CheckInError />
      </div>
    </>
  );
}

function DockClock() {
  const { me, clock, readout } = useOwner();
  const fresh = useFreshDemo();
  const released = me.checkin?.state === 'RELEASED';
  return (
    <>
      <div id="advance-clock" role="group" aria-label={COPY.status.clockGroup} className="mt-1.5 flex items-center gap-1.5">
        {released ? (
          <button type="button" className={`${ui.outline} gap-[5px] px-[9px] text-[13px]`} onClick={() => void fresh.start()} disabled={fresh.busy}>
            <Icon name="restart" size={16} />
            {fresh.busy ? COPY.demo.seeding : COPY.demo.freshDemo}
          </button>
        ) : (
          <button
            type="button"
            aria-pressed={clock.running}
            className={`${ui.outline} gap-[5px] whitespace-nowrap px-[9px] text-[13px]`}
            onClick={() => void (clock.running ? clock.pause() : clock.start())}
            disabled={clock.starting}
          >
            <Icon name={clock.running ? 'pause' : 'play'} size={16} />
            {clock.running ? COPY.demo.pauseClock : COPY.demo.startClock}
          </button>
        )}
        <button type="button" className={`${ui.outline} gap-[5px] whitespace-nowrap px-[9px] text-[13px]`} onClick={() => void clock.advance()} disabled={released}>
          <Icon name="advance" size={16} />
          {COPY.demo.advanceClock}
        </button>
        <p className="m-0 ml-auto text-right leading-[1.05]">
          <span className="block font-display soft text-[20px] font-[620] tabular-nums text-bone">{COPY.status.dayLabel(readout?.day ?? 0)}</span>
          <span className="mt-[3px] block whitespace-nowrap text-xs text-bone-muted">{COPY.status.clockRateShort}</span>
        </p>
      </div>
      {(clock.error || fresh.error) && (
        <p role="alert" className={`${ui.error} mt-1`}>
          {clock.error ?? fresh.error}
        </p>
      )}
    </>
  );
}

/** Phone and tablet: the dock above the tab bar. It always holds the most important action of the moment. */
function StatusDock() {
  const model = useStatusModel();
  const { checkIn } = useOwner();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!checkIn.open && restoreFocus.current) {
      restoreFocus.current = false;
      buttonRef.current?.focus();
    }
  }, [checkIn.open]);
  if (!model) return null;
  const close = () => {
    restoreFocus.current = true;
    checkIn.setOpen(false);
  };
  return (
    <div>
      <Scallop />
      <div className="dock-surface px-4 pb-2.5 pt-0.5">
        <div className="mx-auto max-w-[880px]">
          <StatusLive label={model.label} />
          {checkIn.open ? <ResultCard onClose={close} /> : <DockRows m={model} buttonRef={buttonRef} />}
        </div>
      </div>
    </div>
  );
}

/** The frame's status panel: the rail on desktop, the dock below 1024 px. Only one is ever rendered. */
export function StatusPanel() {
  const { breakpoint } = useOwner();
  return breakpoint === 'desktop' ? <StatusRail /> : <StatusDock />;
}
