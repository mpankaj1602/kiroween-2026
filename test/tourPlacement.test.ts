import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { GUTTER, hitPath, insideGutters, intersects, overlapArea, placeBubble, type Rect } from '../src/client/lib/tourPlacement';

const desk = { w: 1280, h: 900 };
const phone = { w: 390, h: 844 };
const bubble = { w: 360, h: 190 };

describe('placeBubble', () => {
  it('puts a rail target bubble to its right', () => {
    const hole = { x: 37, y: 430, w: 316, h: 72 };
    const p = placeBubble({ holes: [hole], bubble, viewport: desk, prefer: ['right', 'below'] });
    expect(p).toMatchObject({ side: 'right', overlaps: false, x: 37 + 316 + 12, y: 430 });
  });

  it('puts a main-column target bubble below it, or above when there is no room below', () => {
    const top = { x: 380, y: 160, w: 860, h: 120 };
    expect(placeBubble({ holes: [top], bubble, viewport: desk, prefer: ['below', 'above'] })).toMatchObject({ side: 'below', y: 292 });
    const low = { x: 380, y: 700, w: 860, h: 120 };
    expect(placeBubble({ holes: [low], bubble, viewport: desk, prefer: ['below', 'above'] })).toMatchObject({ side: 'above', y: 700 - 12 - 190 });
  });

  it('puts a dock target bubble above the whole dock on a phone', () => {
    const dock = { x: 0, y: 520, w: 390, h: 266 };
    const hole = { x: 8, y: 540, w: 374, h: 66 };
    const p = placeBubble({ holes: [hole], avoid: [dock], bubble: { w: 358, h: 200 }, viewport: phone, prefer: ['above'] });
    expect(p.overlaps).toBe(false);
    expect(p.y + 200).toBeLessThanOrEqual(dock.y);
  });

  it('never covers the second hole either', () => {
    const line = { x: 380, y: 160, w: 860, h: 210 };
    const status = { x: 25, y: 160, w: 340, h: 180 };
    const p = placeBubble({ holes: [line, status], bubble, viewport: desk, prefer: ['below', 'above', 'right'] });
    const r = { x: p.x, y: p.y, ...bubble };
    expect(p.overlaps).toBe(false);
    expect(intersects(r, line) || intersects(r, status)).toBe(false);
  });

  it('centres a card with no holes, and sits below an anchor that is not a hole', () => {
    expect(placeBubble({ holes: [], bubble, viewport: desk, prefer: ['below'] })).toEqual({ x: 460, y: 355, side: 'centre', overlaps: false });
    const link = { x: 400, y: 300, w: 500, h: 24 };
    expect(placeBubble({ holes: [], anchor: link, bubble, viewport: desk, prefer: ['below'] })).toMatchObject({ side: 'below', y: 336 });
  });

  it('touching edges is 0 px of intersection', () => {
    expect(intersects({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 })).toBe(false);
    expect(overlapArea({ x: 0, y: 0, w: 10, h: 10 }, { x: 9, y: 9, w: 10, h: 10 })).toBe(1);
  });

  it('the hit path cuts each hole out of the viewport', () => {
    const d = hitPath({ w: 100, h: 50 }, [{ x: 10, y: 10, w: 30, h: 20 }]);
    expect(d.startsWith('M0 0H100V50H0Z')).toBe(true);
    expect(d.match(/Z/g)).toHaveLength(2);
  });
});

const rectIn = (vp: { w: number; h: number }) =>
  fc
    .record({ x: fc.integer({ min: 0, max: vp.w - 40 }), y: fc.integer({ min: 0, max: vp.h - 40 }), w: fc.integer({ min: 20, max: 600 }), h: fc.integer({ min: 20, max: 400 }) })
    .map((r): Rect => ({ ...r, w: Math.min(r.w, vp.w - r.x), h: Math.min(r.h, vp.h - r.y) }));
const sides = fc.shuffledSubarray(['right', 'below', 'above', 'left'] as const, { minLength: 1 });
const viewport = fc.constantFrom({ w: 1280, h: 900 }, { w: 390, h: 844 }, { w: 375, h: 667 }, { w: 1024, h: 768 });

describe('placeBubble properties', () => {
  it('when it reports no overlap, the bubble is inside the gutters with 0 px over any hole', () => {
    fc.assert(
      fc.property(
        viewport.chain((vp) => fc.tuple(fc.constant(vp), fc.array(rectIn(vp), { minLength: 1, maxLength: 2 }), fc.array(rectIn(vp), { maxLength: 1 }), sides)),
        fc.record({ w: fc.integer({ min: 200, max: 358 }), h: fc.integer({ min: 120, max: 260 }) }),
        ([vp, holes, avoid, prefer], b) => {
          const p = placeBubble({ holes, avoid, bubble: b, viewport: vp, prefer: [...prefer] });
          if (p.overlaps) return;
          const r = { x: p.x, y: p.y, ...b };
          expect(insideGutters(r, vp)).toBe(true);
          for (const h of [...holes, ...avoid]) expect(overlapArea(r, h)).toBe(0);
        },
      ),
    );
  });

  it('always finds a spot when the holes leave a free band at least one bubble tall', () => {
    fc.assert(
      fc.property(viewport, fc.integer({ min: 1, max: 2 }), sides, (vp, n, prefer) => {
        const b = { w: Math.min(358, vp.w - 2 * GUTTER), h: 180 };
        // Holes only in the top part; the bottom band of bubble height plus gutters is free.
        const bandTop = vp.h - GUTTER - b.h - 8;
        const holes = Array.from({ length: n }, (_, i) => ({ x: 20 + i * 40, y: 30, w: Math.min(300, vp.w - 60), h: Math.max(20, bandTop - 40) }));
        const p = placeBubble({ holes, bubble: b, viewport: vp, prefer: [...prefer] });
        expect(p.overlaps).toBe(false);
      }),
    );
  });
});
