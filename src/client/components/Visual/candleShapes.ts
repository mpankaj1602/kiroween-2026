/**
 * One candle outline, shared by the owner's unlit keeper candles (desktop Home, "What happens next")
 * and the release portal's memorial candles, so the candles the owner sees unlit are the ones a keeper lights.
 * Coordinates are in a 44×106 box: dish at the bottom, wax body, wick, flame above the wick.
 */
export const CANDLE_VIEWBOX = '0 0 44 106';
export const CANDLE_BODY = { x: 12, y: 44, width: 20, height: 50, rx: 3 } as const;
export const CANDLE_WICK = 'M22 44 q-1 -3 .4 -6';
export const CANDLE_DISH = 'M4 94 Q22 101 40 94 L37 102 Q22 107 7 102 Z';
export const CANDLE_DISH_RIM = { cx: 22, cy: 94, rx: 18, ry: 3.4 } as const;
/** The drip on the wax shoulder of a lit memorial candle. */
export const CANDLE_DRIP = 'M12.6 47 v8 a2 2 0 0 0 4 0 v-6';
/** Dash pattern of an unlit candle's outline. */
export const UNLIT_DASH = '3 2.4';
export const FLAME_HALO = { cx: 22, cy: 26, r: 17 } as const;
export const FLAME_OUTER = 'M22 18 C26.5 24 29 29 28.4 33.4 C27.8 37.4 25 39 22 39 C19 39 16.2 37.4 15.6 33.4 C15 29 18.6 24 22 18 Z';
export const FLAME_INNER = 'M22 26 C25 29.5 26 32.5 25.6 35 C25.2 37.6 23.6 38.4 22 38.4 C20.4 38.4 18.8 37.6 18.4 35 C18 32.5 19.4 29.5 22 26 Z';
export const FLAME_CORE = { cx: 22, cy: 35.6, rx: 1.9, ry: 3 } as const;
