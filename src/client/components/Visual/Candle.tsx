import { useEffect, useId, useRef, useState } from 'react';
import type { CandleMode } from '../../lib/candle';

/** Rendered heights in px. The art is drawn in a 44×120 box. */
const SIZES = { rail: 106, dock: 72, card: 108 } as const;
export type CandleSize = keyof typeof SIZES;

/** How far the wax top sinks between a full candle (fraction 1) and a spent one (fraction 0), in art units. */
const MAX_DROP = 56;
/** The dish rim: the wax is clipped here, so a shorter candle looks as if it burned down into the dish. */
const RIM_Y = 107;

/** Upright flame for a calm candle. */
const STEADY = {
  outer: 'M22 16.48 C26.86 22.96 29.56 28.36 28.91 33.11 C28.26 37.43 25.24 39.16 22 39.16 C18.76 39.16 15.74 37.43 15.09 33.11 C14.44 28.36 18.33 22.96 22 16.48 Z',
  inner: 'M22 25.12 C25.24 28.9 26.32 32.14 25.89 34.84 C25.46 37.65 23.73 38.51 22 38.51 C20.27 38.51 18.54 37.65 18.11 34.84 C17.68 32.14 19.19 28.9 22 25.12 Z',
  core: { cx: 22, cy: 35.49, rx: 2.05, ry: 3.24 },
};
/** Leaning flame for OVERDUE and FINAL_REMINDER: it differs in shape as well as motion, so reduced motion keeps the meaning. */
const UNSTEADY = {
  outer: 'M25.6 17 C28.9 23 29 28 28.4 32.4 C27.8 36.4 25 38 22 38 C19 38 16.2 36.4 15.6 32.4 C15 28 21 23 25.6 17 Z',
  inner: 'M23.92 25 C26.2 28.5 26 31.5 25.6 34 C25.2 36.6 23.6 37.4 22 37.4 C20.4 37.4 18.8 36.6 18.4 34 C18 31.5 20.6 28.5 23.92 25 Z',
  core: { cx: 22, cy: 34.6, rx: 1.9, ry: 3 },
};
const RAYS = ['M7 21 L3.5 18', 'M37 21 L40.5 18', 'M5 31 L1.5 31', 'M39 31 L42.5 31', 'M22 10 L22 6'];

/**
 * Owner check-in candle, from design-ref/option-b. Decorative: the state label and time-left text carry the
 * meaning. Wax height follows `fraction` (from `candleView`); the wax and flame move by a CSS transform inside
 * a clip, so the one-second transition works in every browser. Bump `relight` after a check-in to refill the
 * wax and relight the flame once. Reduced motion turns all of it off in index.css.
 */
export function Candle({
  fraction,
  mode,
  size = 'rail',
  relight = 0,
  relightOnMount = false,
  rays = false,
}: {
  fraction: number;
  mode: CandleMode;
  size?: CandleSize;
  relight?: number;
  /** Relight once as soon as it appears: the phone result card's candle is new on every check-in. */
  relightOnMount?: boolean;
  rays?: boolean;
}) {
  const clipId = useId();
  const [relighting, setRelighting] = useState(false);
  const first = useRef(relightOnMount ? Number.NaN : relight);
  useEffect(() => {
    if (relight === first.current) return;
    setRelighting(true);
    const id = setTimeout(() => setRelighting(false), 600);
    return () => clearTimeout(id);
  }, [relight]);

  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  const drop = Math.round((1 - f) * MAX_DROP * 100) / 100;
  const low = mode === 'burning' && f < 0.25;
  const flame = mode === 'unsteady' ? UNSTEADY : STEADY;
  const height = SIZES[size];

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 44 120"
      height={height}
      width={Math.round((height * 44) / 120)}
      className={`block shrink-0 overflow-visible${relighting ? ' candle--relight' : ''}`}
      data-testid="candle"
      data-mode={mode}
      data-low={low || undefined}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="-10" y="-20" width="64" height={RIM_Y + 20} />
        </clipPath>
      </defs>
      <path d="M4 106 Q22 113 40 106 L37 114 Q22 119 7 114 Z" fill="#A9502C" />
      <ellipse cx="22" cy="106" rx="18" ry="3.4" fill="#CD7044" />
      {f < 0.6 && <path d="M14 105 q-6 1 -7 4 q5 1 9 -1 Z" fill="#EADCC6" />}
      <g clipPath={`url(#${clipId})`}>
        <g className="wax" style={{ transform: `translateY(${drop}px)` }}>
          {mode !== 'out' && (
            <g>
              <circle cx="22" cy="29" r="21" fill="#F2A31B" fillOpacity={low ? 0.16 : 0.1} />
              <circle cx="22" cy="29" r="13" fill="#F2A31B" fillOpacity=".16" />
            </g>
          )}
          <rect x="12" y="44" width="20" height={63 + MAX_DROP} rx="3" fill={low ? '#F6DDB6' : '#F3E9D7'} />
          <rect x="25.5" y="46" width="6.5" height={61 + MAX_DROP} rx="2" fill="#E2D2B8" />
          <rect x="10.4" y="45.5" width="4" height="8" rx="2" fill={low ? '#F6DDB6' : '#F3E9D7'} />
          <rect x="29.8" y="45.5" width="3.6" height="4.8" rx="1.8" fill="#E8DAC3" />
          <ellipse cx="22" cy="45.2" rx="10" ry="2.4" fill="#FCF7EE" />
          <path d="M22 45 q-1 -3 .4 -6" stroke="#2A1E26" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          {mode !== 'out' && (
            <g className="candle-flame">
              <g className={mode === 'unsteady' ? 'flame--unsteady' : undefined}>
                <path d={flame.outer} fill="#F2A31B" />
                <path d={flame.inner} fill="#FFC85A" />
                <ellipse {...flame.core} fill="#FFF3D2" />
              </g>
            </g>
          )}
          {rays && mode !== 'out' && RAYS.map((d) => <path key={d} d={d} stroke="#F2A31B" strokeWidth="1.6" strokeLinecap="round" />)}
        </g>
      </g>
    </svg>
  );
}
