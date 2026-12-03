import type { CandleMode } from '../../lib/candle';

const WAX_MAX_PX = 64;

/** The flame is an inline SVG. The unsteady one is rose with a jagged dashed outline, so it differs from the steady one without any motion. */
function Flame({ mode }: { mode: Exclude<CandleMode, 'out'> }) {
  const unsteady = mode === 'unsteady';
  return (
    <svg
      viewBox="0 0 24 32"
      width="18"
      height="24"
      className={unsteady ? 'flame--unsteady' : undefined}
      focusable="false"
      aria-hidden="true"
    >
      <path
        d={unsteady ? 'M12 1 C16 8 21 12 20 20 C19 27 15 31 12 31 C8 31 4 27 4 20 C4 15 8 13 9 8 C10 11 11 6 12 1 Z' : 'M12 1 C17 9 21 13 20 21 C19 27 15 31 12 31 C9 31 5 27 4 21 C3 13 7 9 12 1 Z'}
        fill={unsteady ? '#fb7185' : '#fbbf24'}
        stroke={unsteady ? '#fecdd3' : '#fde68a'}
        strokeWidth="1.5"
        strokeDasharray={unsteady ? '3 2' : undefined}
      />
    </svg>
  );
}

/**
 * Owner check-in candle. Purely decorative: the state label and time-left text carry the meaning.
 * The wax height transitions over one second (the banner's tick); reduced motion turns that off in index.css.
 */
export function Candle({ fraction, mode }: { fraction: number; mode: CandleMode }) {
  const px = Math.round(Math.min(1, Math.max(0, fraction)) * WAX_MAX_PX * 100) / 100;
  const low = mode === 'burning' && fraction < 0.25;
  return (
    <div aria-hidden="true" data-testid="candle" data-mode={mode} className="flex h-[96px] w-8 shrink-0 flex-col items-center justify-end">
      {mode !== 'out' && <Flame mode={mode} />}
      <div className="h-1.5 w-0.5 shrink-0 bg-slate-500" />
      <div className={`wax w-5 rounded-t-sm ${low ? 'bg-amber-200' : 'bg-slate-200'}`} style={{ height: `${px}px` }} />
      <div className="h-1 w-7 shrink-0 rounded-sm bg-slate-500" />
    </div>
  );
}
