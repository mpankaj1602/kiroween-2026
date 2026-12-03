// Validators for AI provider output. Pure. The Worker runs these before returning anything to the browser;
// anything that fails becomes "not available" and the app shows the non-AI fallback.
import { isEstateType } from './entryTypes';
import { STORY_DAYS, type CalaveraAi, type DrillAi, type Gap, type Story } from './aiTypes';
import { charCount, cleanText } from './text';

export const CALAVERA_MIN_LINES = 4;
export const CALAVERA_MAX_LINES = 6;
export const CALAVERA_LINE_MAX = 120;
export const DAY_MAX = 600;
export const GAPS_MAX = 8;
export const GAP_TEXT_MAX = 200;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** A string cleaned to one line of plain text, with 1..max characters; otherwise null. */
function text(x: unknown, max: number): string | null {
  if (typeof x !== 'string') return null;
  const s = cleanText(x);
  return s.length > 0 && charCount(s) <= max ? s : null;
}

/** 4–6 non-empty lines of at most 120 characters. Blank lines are dropped before counting. */
export function validateCalavera(raw: unknown): CalaveraAi | null {
  if (!isObj(raw) || !Array.isArray(raw.lines)) return null;
  if (!raw.lines.every((l) => typeof l === 'string')) return null;
  const nonBlank = (raw.lines as string[]).map(cleanText).filter((l) => l.length > 0);
  if (nonBlank.length < CALAVERA_MIN_LINES || nonBlank.length > CALAVERA_MAX_LINES) return null;
  if (nonBlank.some((l) => charCount(l) > CALAVERA_LINE_MAX)) return null;
  return { lines: nonBlank };
}

/** Exactly the four Day sections (≤ 600 chars each) and at most 8 gaps with a known entry type (≤ 200 chars). */
export function validateDrill(raw: unknown): DrillAi | null {
  if (!isObj(raw) || !isObj(raw.story) || !Array.isArray(raw.gaps)) return null;
  const storyIn = raw.story;
  const story = {} as Story;
  for (const d of STORY_DAYS) {
    const s = text(storyIn[d], DAY_MAX);
    if (s === null) return null;
    story[d] = s;
  }
  if (raw.gaps.length > GAPS_MAX) return null;
  const gaps: Gap[] = [];
  for (const g of raw.gaps) {
    if (!isObj(g) || !isEstateType(g.entryType)) return null;
    const t = text(g.text, GAP_TEXT_MAX);
    if (t === null) return null;
    gaps.push({ entryType: g.entryType, text: t });
  }
  return { story, gaps };
}
