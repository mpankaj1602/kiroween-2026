import { COPY } from '../../copy';
import { formatShortDate } from '../../lib/format';
import { lineGeometry } from '../../lib/lineGeometry';
import { messageKind, type MessageKind } from '../../lib/outboxRows';
import type { Boundary } from '../../lib/schedule';
import { useOwner } from '../../owner/OwnerProvider';
import { NowFlame, PHASE_COLOUR, placeLabels, TimelineText, type Label } from '../Status/MiniLine';
import { useStatusModel } from '../Status/useStatusModel';
import { CANDLE_BODY, CANDLE_DISH, CANDLE_WICK, UNLIT_DASH } from '../Visual/candleShapes';
import { flower } from '../Visual/Marigolds';
import { ui } from '../ui';

const X0 = 112;
const X1 = 604;
const Y = 104;
const NIGHT = '#1B1420';
const BONE = '#F3E9D7';
const MUTED = '#C7B8A4';

const EMAIL: Record<'due' | 'final' | 'grace', { subject: string; kind: MessageKind }> = {
  due: { subject: COPY.email.overdueSubject, kind: 'reminder' },
  final: { subject: COPY.email.finalSubject, kind: 'final' },
  grace: { subject: COPY.email.graceSubject, kind: 'grace' },
};

/** An unlit keeper candle: the release portal's memorial candle outline, scaled to the line. */
function KeeperCandle({ x }: { x: number }) {
  const scale = 0.55;
  return (
    <g transform={`translate(${x - 22 * scale} ${Y - 94 * scale + 2}) scale(${scale})`}>
      <path d={CANDLE_DISH} fill="none" stroke={MUTED} strokeWidth="1.3" vectorEffect="non-scaling-stroke" />
      <rect {...CANDLE_BODY} fill="none" stroke={BONE} strokeWidth="1.3" strokeDasharray={UNLIT_DASH} vectorEffect="non-scaling-stroke" />
      <path d={CANDLE_WICK} stroke={MUTED} strokeWidth="1.3" fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </g>
  );
}

/**
 * Desktop Home: "What happens next", drawn to scale from the last check-in to the release, one notch per day.
 * Emails sit above the line on the day they are sent; check-in marigolds on the left; unlit keeper candles at
 * the end, the same candles a keeper lights on the release portal. Decorative, with a list in words for
 * screen readers.
 */
export function ToScaleLine() {
  const { me, contacts, outbox } = useOwner();
  const m = useStatusModel();
  if (!m) return null;
  const { s, c } = m;
  const demo = me.demoMode;
  const g = lineGeometry(s, X0, X1);
  const nowX = g.x(m.day);
  const released = c.state === 'RELEASED';
  const count = c.checkinCount ?? 0;
  const keepers = contacts.contacts?.length ?? 0;
  const k = contacts.thresholdK ?? me.thresholdK ?? 0;
  const dayText = (b: Boundary | null) => (b === null ? (demo ? COPY.status.dayLabel(0) : formatShortDate(s.start)) : m.whenShort(b));

  // The newest email that has gone out carries "New" while the outbox still marks it new.
  const sent = (['due', 'final', 'grace'] as const).filter((kind) => s[kind].recorded);
  const newest = sent[sent.length - 1];
  const newestMsg = newest ? outbox.messages?.find((msg) => messageKind(msg.subject) === EMAIL[newest].kind) : undefined;
  const showNew = !!newestMsg && outbox.isNew(newestMsg.id);
  const graceLow = g.x(s.grace.day) - g.x(s.final.day) < 40;
  // With long intervals the three reminders are 2 days apart, a few px each: draw small envelopes and one label.
  const crowded = g.x(s.grace.day) - g.x(s.due.day) < 90;
  const sentCount = sent.length;

  const crowdedEnvelopes = () => {
    const xg = g.x(s.grace.day);
    return (
      <g>
        {(['due', 'final', 'grace'] as const).map((kind) => {
          const x = g.x(s[kind].day);
          const isSent = s[kind].recorded;
          return (
            <g key={kind}>
              <path d={`M${x} 88 V96`} stroke={MUTED} strokeWidth="1" strokeDasharray="1.5 2" />
              <rect
                x={x - 6}
                y="79"
                width="12"
                height="8"
                rx="1"
                fill={isSent ? '#F2A31B' : 'none'}
                stroke={isSent ? 'none' : MUTED}
                strokeWidth="1.1"
                strokeDasharray={isSent ? undefined : '2 1.5'}
              />
              <path d={`M${x - 5.5} 79.6 L${x} 83.6 L${x + 5.5} 79.6`} stroke={isSent ? NIGHT : MUTED} strokeWidth="1" fill="none" />
            </g>
          );
        })}
        <text x={xg + 12} y="86.5" fill={sentCount > 0 ? BONE : MUTED} textAnchor="start" fontSize="12.5" fontWeight={sentCount > 0 ? 700 : 400}>
          {sentCount > 0 ? COPY.home.remindersSent(sentCount) : COPY.home.remindersPending}
        </text>
      </g>
    );
  };

  const envelope = (kind: 'due' | 'final' | 'grace') => {
    const b = s[kind];
    const x = g.x(b.day);
    const high = kind === 'final' || (kind === 'grace' && !graceLow);
    const ey = high ? 39 : 73;
    const left = kind !== 'grace';
    const isSent = b.recorded;
    const text = isSent ? COPY.home.quoted(EMAIL[kind].subject) : COPY.home.notSentYet(EMAIL[kind].subject);
    return (
      <g key={kind}>
        <path d={`M${x} ${ey + 13} V96`} stroke={MUTED} strokeWidth="1.2" strokeDasharray="1.5 3" />
        {isSent ? (
          <>
            <rect x={x - 9} y={ey} width="18" height="12" rx="1.5" fill="#F2A31B" />
            <path d={`M${x - 8} ${ey + 1} L${x} ${ey + 7} L${x + 8} ${ey + 1}`} stroke={NIGHT} strokeWidth="1.4" fill="none" />
          </>
        ) : (
          <>
            <rect x={x - 9} y={ey} width="18" height="12" rx="1.5" fill="none" stroke={MUTED} strokeWidth="1.3" strokeDasharray="2.5 2" />
            <path d={`M${x - 8} ${ey + 1} L${x} ${ey + 7} L${x + 8} ${ey + 1}`} stroke={MUTED} strokeWidth="1.2" fill="none" />
          </>
        )}
        <text x={left ? x - 15 : x + 15} y={ey + 10.5} fill={isSent ? BONE : MUTED} textAnchor={left ? 'end' : 'start'} fontWeight={kind === newest ? 700 : 400} fontSize="12.5">
          {text}
        </text>
        {kind === newest && showNew && (
          <g>
            <rect x={x - 17} y={high ? ey + 20 : ey - 19} width="34" height="15" rx="7.5" fill="#F2A31B" />
            <text x={x} y={high ? ey + 31.5 : ey - 7.5} fill={NIGHT} textAnchor="middle" fontWeight="700" fontSize="11">
              {COPY.frame.newTag}
            </text>
          </g>
        )}
      </g>
    );
  };

  const mid = (a: number, b: number) => (g.x(a) + g.x(b)) / 2;
  const below: Label[] = placeLabels(
    [
      { x: X0, text: dayText(null), anchor: 'middle', colour: BONE },
      ...[s.due, s.final, s.grace].map((b) => ({ x: g.x(b.day), text: dayText(b), anchor: 'middle' as const, colour: BONE })),
    ],
    7,
  );
  const phaseRow1 = placeLabels([
    { x: mid(0, s.due.day), text: COPY.checkin.stateLabels.ACTIVE, anchor: 'middle', colour: PHASE_COLOUR.active },
    {
      x: mid(s.final.day, s.grace.day),
      text: s.final.recorded ? COPY.checkin.stateLabels.FINAL_REMINDER : COPY.home.phaseFinal,
      anchor: 'middle',
      colour: PHASE_COLOUR.final,
    },
  ]);
  const phaseRow2 = placeLabels([
    { x: mid(s.due.day, s.final.day), text: COPY.checkin.stateLabels.OVERDUE, anchor: 'middle', colour: PHASE_COLOUR.overdue },
    { x: mid(s.grace.day, s.release.day), text: COPY.checkin.stateLabels.GRACE, anchor: 'middle', colour: PHASE_COLOUR.grace },
  ]);
  const hereText = demo ? COPY.home.youAreHereDay(Math.floor(m.day)) : COPY.home.youAreHere;
  const hereX = Math.min(Math.max(nowX, 80), 740);

  return (
    <section aria-labelledby="line-h" data-tour="line">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="line-h" className={ui.sectionTitle}>
          {COPY.home.whatNext}
        </h2>
        <p className="m-0 text-[13px] text-bone-muted">{COPY.home.lineNote}</p>
      </div>
      <svg aria-hidden="true" focusable="false" viewBox="0 0 828 170" width="100%" className="mt-1 block overflow-visible">
        {g.notches.map((x) => (
          <path key={x} d={`M${x} ${Y + 6} V${Y + 9}`} stroke="#4A3A52" strokeWidth="1.2" />
        ))}
        {g.segments.map((seg) => {
          const split = Math.min(Math.max(nowX, seg.x0), seg.x1);
          return (
            <g key={seg.phase}>
              {split > seg.x0 && (
                <path d={`M${seg.x0} ${Y} H${split}`} stroke={PHASE_COLOUR[seg.phase]} strokeWidth="4" strokeLinecap={seg.phase === 'active' ? 'round' : undefined} />
              )}
              {seg.x1 > split && (
                <path
                  d={`M${split} ${Y} H${seg.x1}`}
                  stroke={PHASE_COLOUR[seg.phase]}
                  strokeOpacity={seg.phase === 'grace' ? 0.75 : 1}
                  strokeWidth="3"
                  strokeDasharray="5 4"
                />
              )}
            </g>
          );
        })}
        {g.breaks.map((b) => (
          <g key={b.x}>
            <rect x={b.x - 5} y={Y - 5} width="10" height="10" fill={NIGHT} />
            <path d={`M${b.x - 5} ${Y + 5} l4 -10 M${b.x + 1} ${Y + 5} l4 -10`} stroke={BONE} strokeWidth="1.5" />
            <text x={b.x} y={Y - 10} fill={MUTED} textAnchor="middle" fontSize="11" fontWeight="700">
              {COPY.home.shortened(b.days)}
            </text>
          </g>
        ))}
        {[s.due, s.final, s.grace].map((b) => (
          <path key={b.kind} d={`M${g.x(b.day)} ${Y - 7} V${Y + 7}`} stroke={BONE} strokeOpacity=".8" strokeWidth="1.6" />
        ))}
        <circle cx={X0} cy={Y} r="7.5" fill="#7FD1C7" />
        <path d={`M${X0 - 3.4} ${Y + 0.2} l2.4 2.4 l4.6 -5`} stroke={NIGHT} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {count > 0 && (
          <g>
            {flower(40, 101, 20.4, 'a')}
            {count > 1 && flower(64, 101, 20.4, 'b')}
            <text x="52" y="128" fill={BONE} textAnchor="middle" fontWeight="700" fontSize="12.5">
              {COPY.status.checkins(count)}
            </text>
            <text x="52" y="144" fill={MUTED} textAnchor="middle" fontSize="12.5">
              {demo ? COPY.home.checkinsToday : COPY.home.checkinsSoFar}
            </text>
          </g>
        )}
        {crowded ? crowdedEnvelopes() : (['due', 'final', 'grace'] as const).map(envelope)}
        {!released && (
          <g>
            <path d={`M${nowX} 24 V${Y - 14}`} stroke="#7FD1C7" strokeWidth="1.6" strokeDasharray="3 3" />
            <NowFlame x={nowX} y={Y} fill={NIGHT} />
            <text x={hereX} y="16" fill="#7FD1C7" textAnchor="middle" fontWeight="700" fontSize="12.5">
              {hereText}
            </text>
          </g>
        )}
        <path d={`M${X1} ${Y - 7} L${X1 + 7} ${Y} L${X1} ${Y + 7} L${X1 - 7} ${Y} Z`} fill={released ? '#FF9A7A' : NIGHT} stroke={BONE} strokeWidth="1.6" />
        <path d={`M${X1 + 10} ${Y} H${X1 + 22}`} stroke="#F2A31B" strokeWidth="1.4" strokeDasharray="1.5 3" />
        {Array.from({ length: Math.min(keepers, 5) }, (_, i) => (
          <KeeperCandle key={i} x={X1 + 36 + i * 24} />
        ))}
        {below.map((l) => (
          <text key={`${l.text}${l.x}`} x={l.x} y="128" fill={l.colour} textAnchor={l.anchor} fontWeight="700" fontSize="12.5" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {l.text}
          </text>
        ))}
        {phaseRow1.map((l) => (
          <text key={l.text} x={l.x} y="146" fill={l.colour} textAnchor="middle" fontWeight="700" fontSize="12.5">
            {l.text}
          </text>
        ))}
        {phaseRow2.map((l) => (
          <text key={l.text} x={l.x} y="163" fill={l.colour} textAnchor="middle" fontWeight="700" fontSize="12.5">
            {l.text}
          </text>
        ))}
        <text x={X1 + 18} y="128" fill={BONE} fontWeight="700" fontSize="12.5">
          {COPY.home.releaseTitle(dayText(s.release))}
        </text>
        <text x={X1 + 18} y="146" fill={MUTED} fontSize="12.5">
          {keepers > 0 ? COPY.home.keepersGetLink(keepers) : COPY.home.noKeepers}
        </text>
        {keepers > 0 && k > 0 && (
          <text x={X1 + 18} y="163" fill={MUTED} fontSize="12.5">
            {COPY.home.anyKofN(k, keepers)}
          </text>
        )}
      </svg>
      <TimelineText s={s} day={m.day} nowLabel={demo ? COPY.status.dayLabel(Math.floor(m.day)) : COPY.home.now} when={m.whenShort} />
    </section>
  );
}
