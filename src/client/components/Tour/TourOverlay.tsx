import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { GAP, GUTTER, HOLE_PAD, hitPath, padRect, placeBubble, type Rect, type Side } from '../../lib/tourPlacement';
import { ui } from '../ui';
import { GhostSvg } from '../Visual/GhostSvg';

export interface BubbleAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

/** One bubble of the tour: what to spotlight, what to say, and where focus goes. Built by the tour layer. */
export interface OverlaySpec {
  /** Changes with every beat (and with the off-path card), for the glide, focus and the live region. */
  key: string;
  /** `data-tour` names, one hole each. The first is the one the bubble sits beside. Empty: a centred card. */
  holes: string[];
  /** Names to use when `holes` are not on the page (the report top when there are no gaps). */
  fallback?: string[];
  /** No hole: the bubble sits below this target (4d). */
  near?: string;
  step: string | null;
  title: string;
  text: string;
  primary?: BubbleAction;
  secondary?: BubbleAction[];
  skip?: BubbleAction;
  /** The beat waits for a press: the ring breathes. */
  waiting: boolean;
  focus: { kind: 'target'; selector?: string } | { kind: 'primary' } | { kind: 'bubble' };
  /** What to show, centred, when the holes are not on the page. */
  whenMissing?: OverlaySpec;
}

/** The visible element for a `data-tour` name: the rail's on desktop, the dock's below 1024 px. */
function findTarget(name: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
  }
  return null;
}

const toRect = (r: DOMRect): Rect => ({ x: r.left, y: r.top, w: r.width, h: r.height });
const same = (a: Rect[], b: Rect[]) => a.length === b.length && a.every((r, i) => Math.abs(r.x - b[i].x) < 0.5 && Math.abs(r.y - b[i].y) < 0.5 && Math.abs(r.w - b[i].w) < 0.5 && Math.abs(r.h - b[i].h) < 0.5);
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const inStatus = (el: Element) => !!el.closest('aside#status');
const dockRect = () => {
  const dock = document.querySelector('aside.status-dock');
  return dock ? toRect(dock.getBoundingClientRect()) : null;
};

/**
 * How far to scroll so a main-column target sits in the band between the top gutter and the dock (or the window's
 * bottom), with room for the bubble below it when that fits. Rail and dock targets are sticky: never scrolled.
 */
function scrollDelta(el: HTMLElement, bubbleH: number): number {
  if (inStatus(el)) return 0;
  const r = el.getBoundingClientRect();
  const dock = dockRect();
  const bottom = (dock && dock.y < window.innerHeight ? dock.y : window.innerHeight) - GUTTER;
  const holeTop = r.top - HOLE_PAD;
  const holeBottom = r.bottom + HOLE_PAD;
  const withBubble = holeBottom + GAP + bubbleH;
  let delta = 0;
  if (holeTop < GUTTER) delta = holeTop - GUTTER;
  else if (withBubble > bottom && withBubble - holeTop <= bottom - GUTTER) delta = withBubble - bottom;
  else if (holeBottom > bottom) delta = Math.min(holeTop - GUTTER, holeBottom - bottom);
  return Math.abs(delta) > 1 ? delta : 0;
}

/** For this long after a beat starts, the overlay keeps its target in view (a route change scrolls to the top after it). */
const SETTLE_MS = 1500;

interface Layout {
  /** The spec key this layout was measured for. */
  key: string | null;
  vp: { w: number; h: number };
  holes: Rect[];
  /** The `data-tour` name behind each hole. */
  names: string[];
  bubble: { x: number; y: number } | null;
  missing: boolean;
}

/**
 * The spotlight: one fixed SVG dims everything through a mask with 0 to 2 holes, an even-odd path in the same SVG
 * takes the clicks outside the holes, a marigold ring marks each hole, and the bubble sits beside the first hole.
 * Re-measured on resize, scroll, a ResizeObserver on the targets and every 250 ms (route changes, late targets).
 * Escape skips. The bubble is a non-modal dialog, and one polite live region speaks each new bubble.
 */
export function TourOverlay({ spec, onEscape }: { spec: OverlaySpec; onEscape: () => void }) {
  const bubbleRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const specRef = useRef(spec);
  specRef.current = spec;
  const ids = useId();
  const [layout, setLayout] = useState<Layout>({ key: null, vp: { w: 0, h: 0 }, holes: [], names: [], bubble: null, missing: false });
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  // The holes as drawn: they glide for 200 ms to a new beat's holes.
  const [drawn, setDrawn] = useState<Rect[]>([]);
  const drawnRef = useRef(drawn);
  drawnRef.current = drawn;
  const tween = useRef<{ from: Rect[]; start: number; frame: number } | null>(null);
  const lastKey = useRef<string | null>(null);
  const scrolledFor = useRef<{ key: string; at: number } | null>(null);
  const focusedFor = useRef<string | null>(null);
  const [live, setLive] = useState('');
  const observed = useRef<Element[]>([]);
  const resizeObs = useRef<ResizeObserver | null>(null);
  const missingSince = useRef<{ key: string; at: number } | null>(null);

  const active = layout.missing && spec.whenMissing ? spec.whenMissing : spec;

  const measure = useCallback(() => {
    const s = specRef.current;
    const vp = { w: window.innerWidth, h: window.innerHeight };
    let names = s.holes;
    let els = names.map(findTarget);
    if (els.some((e) => !e) && s.fallback) {
      names = s.fallback;
      els = names.map(findTarget);
    }
    const missing = s.holes.length > 0 && els.some((e) => !e);
    // A target can take a moment to render after a route change: wait 600 ms, bubble hidden, before the card.
    if (missing) {
      const now = performance.now();
      if (missingSince.current?.key !== s.key) missingSince.current = { key: s.key, at: now };
      if (now - missingSince.current.at < 600) {
        const waiting: Layout = { key: s.key, vp, holes: [], names: [], bubble: null, missing: false };
        if (layoutRef.current.bubble !== null || layoutRef.current.holes.length) {
          layoutRef.current = waiting;
          setLayout(waiting);
        }
        return;
      }
    } else {
      missingSince.current = null;
    }
    const targets = missing ? [] : (els as HTMLElement[]);
    const nearEl = s.near ? findTarget(s.near) : null;
    const b = bubbleRef.current;
    const size = { w: b?.offsetWidth ?? 360, h: b?.offsetHeight ?? 200 };
    const anchorEl = targets[0] ?? (missing ? null : nearEl);
    // Scroll the target into view when the beat starts, and keep it there while the view settles (the route's own
    // scroll to the top, late content above it). After that the visitor may scroll freely.
    if (anchorEl) {
      if (scrolledFor.current?.key !== s.key) scrolledFor.current = { key: s.key, at: performance.now() };
      if (performance.now() - scrolledFor.current.at < SETTLE_MS) {
        const d = scrollDelta(anchorEl, size.h);
        if (d) window.scrollBy({ top: d, behavior: 'instant' as ScrollBehavior });
      }
    }
    // The padding never reaches past the screen's edges (the dock is full width on a phone).
    const holes = targets.map((el) => {
      const r = padRect(toRect(el.getBoundingClientRect()));
      const x = Math.max(0, r.x);
      const y = Math.max(0, r.y);
      return { x, y, w: Math.min(vp.w, r.x + r.w) - x, h: Math.min(vp.h, r.y + r.h) - y };
    });
    let prefer: Side[] = [];
    let avoid: Rect[] = [];
    const desktop = !!document.querySelector('aside.status-rail');
    if (anchorEl && inStatus(anchorEl)) {
      if (desktop) prefer = ['right', 'below', 'above'];
      else {
        prefer = ['above'];
        const dock = dockRect();
        if (dock) avoid = [dock];
      }
    } else if (anchorEl) {
      prefer = desktop ? ['below', 'above', 'right', 'left'] : ['below', 'above'];
    }
    const anchor = !holes.length && anchorEl ? toRect(anchorEl.getBoundingClientRect()) : null;
    const p = placeBubble({ holes, avoid, anchor, bubble: size, viewport: vp, prefer });
    const next: Layout = { key: s.key, vp, holes, names: missing ? [] : names, bubble: { x: Math.round(p.x), y: Math.round(p.y) }, missing };
    const prev = layoutRef.current;
    if (
      prev.key !== next.key ||
      prev.missing !== next.missing ||
      prev.vp.w !== vp.w ||
      prev.vp.h !== vp.h ||
      !same(prev.holes, holes) ||
      prev.bubble?.x !== next.bubble?.x ||
      prev.bubble?.y !== next.bubble?.y
    ) {
      layoutRef.current = next;
      setLayout(next);
    }
    // Watch the targets for size changes.
    const watch = [...targets, ...(b ? [b] : [])];
    if (resizeObs.current && (watch.length !== observed.current.length || watch.some((el, i) => el !== observed.current[i]))) {
      resizeObs.current.disconnect();
      watch.forEach((el) => resizeObs.current!.observe(el));
      observed.current = watch;
    }
  }, []);

  // The holes glide between beats; within a beat they follow the targets at once. Nothing waits on animation
  // frames alone: they stop in a background tab (the keeper tab is in front at 4d).
  useEffect(() => {
    if (layout.key !== spec.key) return;
    const target = layout.holes;
    const newBeat = lastKey.current !== layout.key;
    lastKey.current = layout.key;
    if (tween.current) {
      const t = tween.current;
      if (!newBeat && t.from.length === target.length && performance.now() - t.start < 400 && !document.hidden) return;
      cancelAnimationFrame(t.frame);
      tween.current = null;
    }
    const from = drawnRef.current;
    if (newBeat && from.length > 0 && from.length === target.length && !reduced() && !document.hidden) {
      const start = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - start) / 200);
        const e = 1 - (1 - k) ** 3;
        const to = layoutRef.current.holes;
        if (to.length !== from.length) {
          tween.current = null;
          setDrawn(to);
          return;
        }
        setDrawn(from.map((f, i) => ({ x: f.x + (to[i].x - f.x) * e, y: f.y + (to[i].y - f.y) * e, w: f.w + (to[i].w - f.w) * e, h: f.h + (to[i].h - f.h) * e })));
        if (k < 1) tween.current = { from, start, frame: requestAnimationFrame(step) };
        else tween.current = null;
      };
      tween.current = { from, start, frame: requestAnimationFrame(step) };
      return;
    }
    setDrawn(target);
  }, [layout.holes, layout.key, spec.key]);

  useEffect(() => () => {
    if (tween.current) cancelAnimationFrame(tween.current.frame);
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [spec, measure]);

  useEffect(() => {
    if (typeof ResizeObserver !== 'undefined') resizeObs.current = new ResizeObserver(() => measure());
    const onScroll = () => measure();
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    const timer = setInterval(measure, 250);
    return () => {
      resizeObs.current?.disconnect();
      resizeObs.current = null;
      observed.current = [];
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
      clearInterval(timer);
    };
  }, [measure]);

  // Escape skips the tour.
  const escape = useRef(onEscape);
  escape.current = onEscape;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') escape.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Once per beat, after the bubble is placed: focus, and the live region. The `watch` text that follows the day
  // keeps its key, so it is not spoken again (the status region already says each state).
  const placed = layout.bubble !== null;
  const liveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Only once the layout was measured for this beat: by then a route change has already moved focus to its heading.
  const ready = placed && layout.key === spec.key;
  useEffect(() => {
    if (!ready || focusedFor.current === active.key) return;
    focusedFor.current = active.key;
    const f = active.focus;
    const target = active.holes.length && !layout.missing ? (findTarget(active.holes[0]) ?? (active.fallback ? findTarget(active.fallback[0]) : null)) : null;
    const el =
      f.kind === 'target' && target ? ((f.selector ? target.querySelector<HTMLElement>(f.selector) : null) ?? target) : f.kind === 'bubble' || !primaryRef.current ? bubbleRef.current : primaryRef.current;
    el?.focus({ preventScroll: true });
    const text = `${active.step ? `${active.step}. ` : ''}${active.title}. ${active.text}`;
    if (liveTimer.current) clearTimeout(liveTimer.current);
    setLive('');
    liveTimer.current = setTimeout(() => setLive(text), 120);
  }, [ready, active, layout.missing]);
  useEffect(() => () => {
    if (liveTimer.current) clearTimeout(liveTimer.current);
  }, []);

  const { vp } = layout;
  const maskId = `${ids}-mask`;
  return (
    <>
      <svg aria-hidden="true" focusable="false" className="fixed inset-0 z-[60]" width={vp.w || '100%'} height={vp.h || '100%'} style={{ pointerEvents: 'none' }}>
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="#fff" />
            {drawn.map((h, i) => (
              <rect key={i} x={h.x} y={h.y} width={h.w} height={h.h} rx={14} fill="#000" />
            ))}
          </mask>
        </defs>
        <rect width="100%" height="100%" style={{ fill: 'var(--color-scrim)' }} mask={`url(#${maskId})`} />
        <path d={hitPath(vp, layout.holes)} fill="transparent" fillRule="evenodd" style={{ pointerEvents: 'all' }} />
      </svg>
      {drawn.map((h, i) => (
        <div
          key={i}
          aria-hidden="true"
          data-testid="tour-ring"
          data-for={layout.names[i]}
          className={`tour-ring${active.waiting ? ' tour-ring--pulse' : ''}`}
          style={{ left: h.x, top: h.y, width: h.w, height: h.h }}
        />
      ))}
      <div
        ref={bubbleRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={`${ids}-title`}
        aria-describedby={`${ids}-text`}
        tabIndex={-1}
        data-testid="tour-bubble"
        data-beat={active.key}
        className="tour-bubble"
        style={{ left: layout.bubble?.x ?? 0, top: layout.bubble?.y ?? 0, visibility: placed ? 'visible' : 'hidden' }}
      >
        <div className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3">
          <GhostSvg size={28} className="mt-0.5" />
          <div className="min-w-0">
            <h2 id={`${ids}-title`} className="m-0">
              {active.step && (
                <span className="block text-[12.5px] font-bold uppercase leading-tight tracking-[.09em] text-marigold">
                  {active.step}
                  <span className="sr-only">. </span>
                </span>
              )}
              <span className={`block font-display soft text-[19px] font-semibold leading-tight text-bone${active.step ? ' mt-1' : ''}`}>{active.title}</span>
            </h2>
            <p id={`${ids}-text`} className="m-0 mt-1.5 text-[15px] leading-[1.5] text-bone">
              {active.text}
            </p>
            {(active.primary || active.secondary?.length || active.skip) && (
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                {active.primary && (
                  <button ref={primaryRef} type="button" className={`${ui.primary} min-h-11 px-4 text-[15px]`} onClick={active.primary.onClick} disabled={active.primary.disabled}>
                    {active.primary.label}
                  </button>
                )}
                {active.secondary?.map((a) => (
                  <button key={a.label} type="button" className={`${ui.outline} min-h-11`} onClick={a.onClick} disabled={a.disabled}>
                    {a.label}
                  </button>
                ))}
                {active.skip && (
                  <button
                    type="button"
                    className="ml-auto inline-flex min-h-11 cursor-pointer items-center border-0 bg-transparent px-1 text-[14px] font-bold text-bone-muted underline underline-offset-[3px] hover:text-bone"
                    onClick={active.skip.onClick}
                  >
                    {active.skip.label}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <p role="status" className="sr-only">
        {live}
      </p>
    </>
  );
}
