import { COPY } from '../../copy';
import {
  CANDLE_BODY,
  CANDLE_DISH,
  CANDLE_DISH_RIM,
  CANDLE_DRIP,
  CANDLE_VIEWBOX,
  CANDLE_WICK,
  FLAME_CORE,
  FLAME_HALO,
  FLAME_INNER,
  FLAME_OUTER,
  UNLIT_DASH,
} from '../Visual/candleShapes';

const INK = '#2B2A28';
const INK_MUTED = '#5E5A54';

/**
 * One memorial candle, from design-ref/option-b/B-Phone-Release: the same outline as the owner's unlit keeper
 * candles. Lit ones get a halo and a flame that fades in once; there is no flicker anywhere on this screen.
 */
function MemorialCandle({ lit }: { lit: boolean }) {
  return (
    <svg viewBox={CANDLE_VIEWBOX} width="30" height="72" focusable="false" aria-hidden="true" data-testid="memorial-candle" data-lit={lit} className="block shrink-0">
      {lit && <circle {...FLAME_HALO} fill="#F6D38A" fillOpacity=".45" />}
      <path d={CANDLE_DISH} fill="#D8BFA6" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
      <ellipse {...CANDLE_DISH_RIM} fill="#E9D8C4" stroke={INK} strokeWidth="1.3" />
      {lit ? (
        <>
          <rect {...CANDLE_BODY} fill="#FBF1DC" stroke={INK} strokeWidth="1.3" />
          <path d={CANDLE_DRIP} fill="#FBF1DC" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        </>
      ) : (
        <rect {...CANDLE_BODY} fill="#F4EFE7" stroke={INK_MUTED} strokeWidth="1.3" strokeDasharray={UNLIT_DASH} />
      )}
      <path d={CANDLE_WICK} stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {lit && (
        <g className="memorial-flame">
          <path d={FLAME_OUTER} fill="#E08A12" />
          <path d={FLAME_INNER} fill="#F7C35C" />
          <ellipse {...FLAME_CORE} fill="#FFF1CC" />
          <path d={FLAME_OUTER} fill="none" stroke={INK} strokeWidth="1.1" />
        </g>
      )}
    </svg>
  );
}

/**
 * A row of memorial candles, one per share needed, lit as shares are entered. Receives two numbers only:
 * it never sees a share. The label is a polite live region, so each newly lit candle is announced.
 */
export function MemorialCandles({ total, lit }: { total: number; lit: number }) {
  return (
    <div className="flex items-center gap-3.5">
      <div className="flex items-end gap-1" data-testid="memorial-candles">
        {Array.from({ length: total }, (_, i) => (
          <MemorialCandle key={i} lit={i < lit} />
        ))}
      </div>
      <div>
        <p role="status" aria-live="polite" className="m-0 font-display text-[19px] font-[550] text-ink" data-testid="memorial-label">
          {COPY.memorial.litLabel(Math.min(lit, total), total)}
        </p>
        <p className="m-0 mt-[3px] text-[14px] leading-[1.4] text-ink-muted">{COPY.memorial.explain}</p>
      </div>
    </div>
  );
}
