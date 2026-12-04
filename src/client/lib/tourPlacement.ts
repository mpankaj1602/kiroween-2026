/**
 * Where the tour bubble goes (spec 5): next to the first hole, inside the viewport with 16 px gutters, and never
 * over a hole or an `avoid` rectangle, not even by 0.5 px. Pure, so it is property tested.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Side = 'right' | 'below' | 'above' | 'left';

export const GUTTER = 16;
export const GAP = 12;
/** The hole is the target's rectangle plus this much on every side. */
export const HOLE_PAD = 8;

/** Do two rectangles share any area? Touching edges share none. */
export function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** The area two rectangles share, in px². */
export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export function insideGutters(r: Rect, vp: { w: number; h: number }): boolean {
  return r.x >= GUTTER && r.y >= GUTTER && r.x + r.w <= vp.w - GUTTER && r.y + r.h <= vp.h - GUTTER;
}

export function padRect(r: Rect, pad = HOLE_PAD): Rect {
  return { x: r.x - pad, y: r.y - pad, w: r.w + 2 * pad, h: r.h + 2 * pad };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export interface Placement {
  x: number;
  y: number;
  side: Side | 'free' | 'centre';
  /** True only when no spot avoids every hole; the caller then knows the layout is too tight. */
  overlaps: boolean;
}

export function placeBubble(opts: {
  holes: Rect[];
  /** Extra rectangles the bubble must not cover (the whole dock, for a target inside it). */
  avoid?: Rect[];
  /** Where to put the bubble beside, when there are no holes (a bubble near a link). Defaults to the first hole. */
  anchor?: Rect | null;
  bubble: { w: number; h: number };
  viewport: { w: number; h: number };
  prefer: Side[];
}): Placement {
  const { holes, bubble, viewport: vp } = opts;
  const blocked = [...holes, ...(opts.avoid ?? [])];
  const anchor = opts.anchor ?? holes[0] ?? null;
  const maxX = vp.w - GUTTER - bubble.w;
  const maxY = vp.h - GUTTER - bubble.h;
  const free = (r: Rect) => insideGutters(r, vp) && blocked.every((b) => !intersects(r, b));
  if (!anchor) {
    return { x: clamp((vp.w - bubble.w) / 2, GUTTER, maxX), y: clamp((vp.h - bubble.h) / 2, GUTTER, maxY), side: 'centre', overlaps: false };
  }
  for (const side of opts.prefer) {
    const r: Rect = { ...bubble, x: 0, y: 0 };
    if (side === 'right' || side === 'left') {
      r.x = side === 'right' ? anchor.x + anchor.w + GAP : anchor.x - GAP - bubble.w;
      r.y = clamp(anchor.y, GUTTER, maxY);
    } else {
      r.y = side === 'below' ? anchor.y + anchor.h + GAP : anchor.y - GAP - bubble.h;
      r.x = clamp(anchor.x, GUTTER, maxX);
    }
    if (free(r)) return { x: r.x, y: r.y, side, overlaps: false };
  }
  // No preferred side fits: take the free spot nearest the anchor, on an 8 px grid.
  const cx = anchor.x + anchor.w / 2;
  const cy = anchor.y + anchor.h / 2;
  let best: { r: Rect; d: number } | null = null;
  let leastBad: { r: Rect; area: number } | null = null;
  for (let y = GUTTER; y <= maxY; y += 8) {
    for (let x = GUTTER; x <= maxX; x += 8) {
      const r = { x, y, w: bubble.w, h: bubble.h };
      const area = blocked.reduce((sum, b) => sum + overlapArea(r, b), 0);
      if (area === 0) {
        const d = (x + bubble.w / 2 - cx) ** 2 + (y + bubble.h / 2 - cy) ** 2;
        if (!best || d < best.d) best = { r, d };
      } else if (!leastBad || area < leastBad.area) {
        leastBad = { r, area };
      }
    }
  }
  if (best) return { x: best.r.x, y: best.r.y, side: 'free', overlaps: false };
  const r = leastBad?.r ?? { x: GUTTER, y: GUTTER };
  return { x: r.x, y: r.y, side: 'free', overlaps: true };
}

/** The even-odd path that takes clicks everywhere except the holes: the viewport, then each hole as a rounded cut-out. */
export function hitPath(vp: { w: number; h: number }, holes: Rect[], radius = 14): string {
  const cut = holes
    .map(({ x, y, w, h }) => {
      const r = Math.min(radius, w / 2, h / 2);
      return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
    })
    .join('');
  return `M0 0H${vp.w}V${vp.h}H0Z${cut}`;
}
