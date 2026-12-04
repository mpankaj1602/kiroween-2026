import { COPY } from '../../copy';
import { lineGeometry, type Phase } from '../../lib/lineGeometry';
import type { Boundary, Schedule } from '../../lib/schedule';

export const PHASE_COLOUR: Record<Phase, string> = { active: '#7FD1C7', overdue: '#F2A31B', final: '#FF9A7A', grace: '#FF9A7A' };
const W = 358;
const X0 = 6;
const X1 = 352;
const Y = 14;

export interface Label {
  x: number;
  text: string;
  anchor: 'start' | 'middle' | 'end';
  colour: string;
}

/** Drop labels that would overlap a label already placed (rough widths at 12 px bold). */
export function placeLabels(labels: Label[], charWidth = 6.6): Label[] {
  const placed: { from: number; to: number }[] = [];
  const width = (l: Label) => l.text.length * charWidth;
  const out: Label[] = [];
  for (const l of labels) {
    if (!l.text) continue;
    const w = width(l);
    const from = l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - w : l.x - w / 2;
    const to = from + w;
    if (placed.some((p) => from < p.to + 6 && to > p.from - 6)) continue;
    placed.push({ from, to });
    out.push(l);
  }
  return out;
}

/** The small flame on the "now" marker. */
export function NowFlame({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <>
      <circle cx={x} cy={y} r="8.5" fill={fill} stroke="#7FD1C7" strokeWidth="2" />
      <path
        d={`M${x} ${y - 5.2} C${x + 1.8} ${y - 2.8} ${x + 2.8} ${y - 0.8} ${x + 2.56} ${y + 0.96} C${x + 2.32} ${y + 2.56} ${x + 1.2} ${y + 3.2} ${x} ${y + 3.2} C${x - 1.2} ${y + 3.2} ${x - 2.32} ${y + 2.56} ${x - 2.56} ${y + 0.96} C${x - 2.8} ${y - 0.8} ${x - 1.36} ${y - 2.8} ${x} ${y - 5.2} Z`}
        fill="#F2A31B"
      />
    </>
  );
}

/**
 * The escalation line in miniature, drawn to scale (shortened phases get a labelled break): solid for what has
 * happened, dashed for what happens only if nobody checks in. Decorative; `TimelineText` is its text equivalent.
 */
export function MiniLine({
  s,
  day,
  released,
  label,
  bg = '#261C2C',
  phaseLabels = false,
}: {
  s: Schedule;
  /** Where now is, in nominal days. */
  day: number;
  released: boolean;
  /** How to label a boundary: "7" (demo) or a short date. */
  label: (b: Boundary | 'start' | 'end') => string;
  bg?: string;
  /** Home's version names the phases above the line: All is well, Reminders, Grace period. */
  phaseLabels?: boolean;
}) {
  const g = lineGeometry(s, X0, X1);
  const nowX = g.x(day);
  const ticks = [s.due, s.final, s.grace];
  const labels = placeLabels([
    { x: nowX, text: COPY.home.now, anchor: 'middle', colour: '#7FD1C7' },
    { x: X1 + 6, text: label('end'), anchor: 'end', colour: '#F3E9D7' },
    { x: 0, text: label('start'), anchor: 'start', colour: '#C7B8A4' },
    ...ticks.map((b) => ({ x: g.x(b.day), text: label(b), anchor: 'middle' as const, colour: '#C7B8A4' })),
  ]);
  const mid = (a: number, b: number) => (g.x(a) + g.x(b)) / 2;
  const phases = phaseLabels
    ? placeLabels([
        { x: mid(0, s.due.day), text: COPY.checkin.stateLabels.ACTIVE, anchor: 'middle', colour: '#7FD1C7' },
        { x: mid(s.due.day, s.grace.day), text: COPY.home.phaseReminders, anchor: 'middle', colour: '#C7B8A4' },
        { x: mid(s.grace.day, s.release.day), text: COPY.checkin.stateLabels.GRACE, anchor: 'middle', colour: '#C7B8A4' },
      ])
    : [];
  const top = phaseLabels ? 18 : 0;
  return (
    <svg aria-hidden="true" focusable="false" viewBox={`0 0 ${W} ${40 + top}`} width="100%" className="block overflow-visible">
      {phases.map((l) => (
        <text key={l.text} x={l.x} y="11" fill={l.colour} textAnchor={l.anchor} fontWeight="700" fontSize="12">
          {l.text}
        </text>
      ))}
      <g transform={top ? `translate(0 ${top})` : undefined}>
      {g.notches.map((x) => (
        <path key={x} d={`M${x} ${Y + 5} V${Y + 7.5}`} stroke="#4A3A52" strokeWidth="1" />
      ))}
      {g.segments.map((seg) => {
        const split = Math.min(Math.max(nowX, seg.x0), seg.x1);
        return (
          <g key={seg.phase}>
            {split > seg.x0 && (
              <path d={`M${seg.x0} ${Y} H${split}`} stroke={PHASE_COLOUR[seg.phase]} strokeWidth="4" strokeLinecap={seg.phase === 'active' ? 'round' : undefined} />
            )}
            {seg.x1 > split && <path d={`M${split} ${Y} H${seg.x1}`} stroke={PHASE_COLOUR[seg.phase]} strokeOpacity=".8" strokeWidth="3" strokeDasharray="5 4" />}
          </g>
        );
      })}
      {g.breaks.map((b) => (
        <g key={b.x}>
          <rect x={b.x - 4} y={Y - 4} width="8" height="8" fill={bg} />
          <path d={`M${b.x - 4} ${Y + 4} l3 -8 M${b.x + 1} ${Y + 4} l3 -8`} stroke="#F3E9D7" strokeWidth="1.4" />
          <text x={b.x} y={Y - 7} fill="#C7B8A4" textAnchor="middle" fontSize="10.5" fontWeight="700">
            {COPY.home.shortened(b.days)}
          </text>
        </g>
      ))}
      {ticks.map((b) => (
        <path key={b.kind} d={`M${g.x(b.day)} ${Y - 6} V${Y + 6}`} stroke="#F3E9D7" strokeOpacity=".8" strokeWidth="1.4" />
      ))}
      <path d={`M${X1} ${Y - 6} L${X1 + 6} ${Y} L${X1} ${Y + 6} L${X1 - 6} ${Y} Z`} fill={bg} stroke="#F3E9D7" strokeWidth="1.5" />
      <circle cx={X0} cy={Y} r="5" fill="#7FD1C7" />
      {!released && <NowFlame x={nowX} y={Y} fill={bg} />}
      {labels.map((l) => (
        <text key={`${l.text}${l.x}`} x={l.x} y="36" fill={l.colour} textAnchor={l.anchor} fontWeight="700" fontSize="12" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {l.text}
        </text>
      ))}
      </g>
    </svg>
  );
}

/** The timeline in words, for screen readers: every event, when, and whether it has happened yet. */
export function TimelineText({ s, day, nowLabel, when }: { s: Schedule; day: number; nowLabel: string; when: (b: Boundary) => string }) {
  const items: { day: number; text: string }[] = [{ day: 0, text: COPY.status.timelineCheckin }];
  for (const b of s.boundaries) {
    const happened = b.recorded;
    items.push({ day: b.day, text: COPY.status.timelineEvent(when(b), COPY.status.timelineWhat[b.kind], happened) });
  }
  items.push({ day: day + 1e-6, text: COPY.status.timelineNow(nowLabel) });
  items.sort((a, b) => a.day - b.day);
  return (
    <ol className="sr-only" aria-label={COPY.status.timelineLabel}>
      {items.map((i) => (
        <li key={i.text}>{i.text}</li>
      ))}
    </ol>
  );
}
