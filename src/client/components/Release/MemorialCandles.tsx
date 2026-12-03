import { COPY } from '../../copy';

/** One small candle. Lit ones get a flame that fades in once; there is no flicker anywhere on this screen. */
function MemorialCandle({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 28 64" width="28" height="64" focusable="false" aria-hidden="true" data-testid="memorial-candle" data-lit={lit}>
      {lit && <circle cx="14" cy="14" r="12" fill="#fde68a" opacity="0.55" />}
      {lit && (
        <path
          className="memorial-flame"
          d="M14 3 C18 9 20 12 19 17 C18 20 16 22 14 22 C12 22 10 20 9 17 C8 12 10 9 14 3 Z"
          fill="#d97706"
          stroke="#44403c"
          strokeWidth="1"
        />
      )}
      <line x1="14" y1="24" x2="14" y2="29" stroke="#44403c" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="7" y="29" width="14" height="29" rx="2" fill={lit ? '#fef3c7' : '#f5f5f4'} stroke={lit ? '#44403c' : '#78716c'} strokeWidth="1.5" />
      <rect x="4" y="58" width="20" height="4" rx="1.5" fill="#44403c" />
    </svg>
  );
}

/**
 * A row of memorial candles, one per share needed, lit as shares are entered. Receives two numbers only:
 * it never sees a share. The visible label is the accessible description, announced politely when it changes.
 */
export function MemorialCandles({ total, lit }: { total: number; lit: number }) {
  return (
    <div className="space-y-2">
      <div className="flex gap-3" data-testid="memorial-candles">
        {Array.from({ length: total }, (_, i) => (
          <MemorialCandle key={i} lit={i < lit} />
        ))}
      </div>
      <p className="text-sm text-stone-600">{COPY.memorial.explain}</p>
      <p role="status" aria-live="polite" className="text-sm font-medium text-stone-900" data-testid="memorial-label">
        {COPY.memorial.litLabel(Math.min(lit, total), total)}
      </p>
    </div>
  );
}
