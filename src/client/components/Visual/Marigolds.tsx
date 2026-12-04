import { marigoldMarks } from '../../lib/marigolds';

/** One marigold (cempasúchil) built from circles, as in design-ref/option-b. `s` is its diameter. */
export function flower(cx: number, cy: number, s: number, key: string) {
  const outer = Array.from({ length: 11 }, (_, i) => {
    const a = (i * 2 * Math.PI) / 11;
    return <circle key={`o${i}`} cx={cx + 0.265 * s * Math.cos(a)} cy={cy + 0.265 * s * Math.sin(a)} r={0.19 * s} fill="#F2A31B" />;
  });
  const inner = Array.from({ length: 8 }, (_, i) => {
    const a = ((20 + i * 45) * Math.PI) / 180;
    return <circle key={`i${i}`} cx={cx + 0.141 * s * Math.cos(a)} cy={cy + 0.141 * s * Math.sin(a)} r={0.141 * s} fill="#E0870C" />;
  });
  return (
    <g key={key}>
      {outer}
      {inner}
      <circle cx={cx} cy={cy} r={0.088 * s} fill="#9C4F08" />
    </g>
  );
}

const SIZES = { rail: { mark: 17, milestone: 22 }, small: { mark: 10, milestone: 14 } };

/**
 * Past check-ins, one marigold each (at most 12, then "+N"). Every 10th is larger. Decorative:
 * the caller always shows the count as text next to it.
 */
export function Marigolds({ count, size = 'rail' }: { count: number; size?: keyof typeof SIZES }) {
  const { marks, extra } = marigoldMarks(count);
  if (marks.length === 0) return null;
  const { mark, milestone } = SIZES[size];
  const step = mark * 0.62; // the flowers overlap a little, like a garland
  const height = milestone;
  let x = 0;
  let width = 0;
  const flowers = marks.map((m) => {
    const s = m.milestone ? milestone : mark;
    width = x + s;
    const g = flower(x + s / 2, height / 2, s, String(m.ordinal));
    x += m.milestone ? step + (milestone - mark) : step;
    return g;
  });
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center gap-1" data-testid="marigolds">
      <svg viewBox={`-1 -1 ${width + 2} ${height + 2}`} width={width + 2} height={height + 2} focusable="false" className="block">
        {flowers}
      </svg>
      {extra > 0 && <span className="text-[12.5px] font-bold text-bone-muted">+{extra}</span>}
    </span>
  );
}
