/** At most this many marigolds are drawn; the rest become "+N". */
export const MAX_MARKS = 12;
/** Every 10th check-in is a milestone: a larger marigold and a header on its calavera. */
export const MILESTONE_EVERY = 10;

export interface MarigoldMark {
  /** Which check-in this is, counting from 1. */
  ordinal: number;
  milestone: boolean;
}

export function isMilestone(ordinal: number): boolean {
  return Number.isInteger(ordinal) && ordinal > 0 && ordinal % MILESTONE_EVERY === 0;
}

/**
 * The marks to draw for `count` check-ins: the latest `min(count, 12)`, oldest first, so the newest
 * milestone is always visible, and `extra` for the earlier ones ("+N").
 */
export function marigoldMarks(count: number): { marks: MarigoldMark[]; extra: number } {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const shown = Math.min(n, MAX_MARKS);
  const first = n - shown + 1;
  const marks = Array.from({ length: shown }, (_, i) => ({ ordinal: first + i, milestone: isMilestone(first + i) }));
  return { marks, extra: n - shown };
}
