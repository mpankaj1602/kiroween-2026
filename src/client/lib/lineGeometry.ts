import type { Schedule } from './schedule';

export type Phase = 'active' | 'overdue' | 'final' | 'grace';

export interface LineSegment {
  phase: Phase;
  fromDay: number;
  toDay: number;
  x0: number;
  x1: number;
  /** True when the segment is longer than `maxDays` and drawn shortened, with a labelled break. */
  broken: boolean;
}

export interface LineGeometry {
  segments: LineSegment[];
  /** x for a nominal day. Monotone; day 0 maps to `x0`, the release day to `x1`. */
  x: (day: number) => number;
  /** Labelled breaks for shortened segments: where to draw the zigzag, and how many days the segment really is. */
  breaks: { x: number; days: number }[];
  /** x of every whole day inside segments drawn to scale (one notch per day). */
  notches: number[];
}

/**
 * Lays the schedule out on a line from `x0` to `x1`. Every phase up to `maxDays` long is drawn to scale, with
 * the same px per day. A longer phase is drawn `maxDays` wide and reported as a break, so it is never shortened
 * silently (intervals run from 7 to 90 days, and the reminder phases are 2 days each).
 */
export function lineGeometry(s: Schedule, x0: number, x1: number, maxDays = 30): LineGeometry {
  const spans: [Phase, number, number][] = [
    ['active', 0, s.due.day],
    ['overdue', s.due.day, s.final.day],
    ['final', s.final.day, s.grace.day],
    ['grace', s.grace.day, s.release.day],
  ];
  const drawn = spans.map(([, a, b]) => Math.min(b - a, maxDays));
  const totalDrawn = drawn.reduce((t, d) => t + d, 0) || 1;
  const pxPerDay = (x1 - x0) / totalDrawn;
  let cursor = x0;
  const segments: LineSegment[] = spans.map(([phase, fromDay, toDay], i) => {
    const seg = { phase, fromDay, toDay, x0: cursor, x1: cursor + drawn[i] * pxPerDay, broken: toDay - fromDay > maxDays };
    cursor = seg.x1;
    return seg;
  });
  segments[segments.length - 1].x1 = x1;

  const x = (day: number) => {
    if (!(day > 0)) return x0;
    for (const seg of segments) {
      if (day <= seg.toDay) {
        const len = seg.toDay - seg.fromDay;
        return len > 0 ? seg.x0 + ((day - seg.fromDay) / len) * (seg.x1 - seg.x0) : seg.x0;
      }
    }
    return x1;
  };

  const breaks = segments.filter((g) => g.broken).map((g) => ({ x: (g.x0 + g.x1) / 2, days: Math.round(g.toDay - g.fromDay) }));
  const notches: number[] = [];
  for (const seg of segments) {
    if (seg.broken) continue;
    for (let d = Math.ceil(seg.fromDay); d <= Math.floor(seg.toDay); d++) {
      const nx = x(d);
      if (notches.length === 0 || Math.abs(nx - notches[notches.length - 1]) > 0.01) notches.push(nx);
    }
  }
  return { segments, x, breaks, notches };
}
