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

/** Why output was rejected. Codes only: they go into logAiError, never any output text. */
export type RejectReason = 'shape' | 'line_count' | 'line_too_long' | 'day_too_long' | 'too_many_gaps' | 'gap_too_long';
export type Validated<T> = { ok: true; value: T } | { ok: false; reason: RejectReason };

const reject = (reason: RejectReason) => ({ ok: false, reason }) as const;

/**
 * A gap must never ask the owner to write down something on the data-policy must-not-store list
 * (passwords, PINs, login details, account/card/ID numbers, recovery codes), or explain how to unlock, access or
 * get into a phone, app or device. Such gaps are dropped.
 */
export const CREDENTIAL_ASK =
  /\b(?:account|card|bank|routing|sort|iban|swift|bic|passport|licen[cs]e|tax|social security|national insurance|ssn)[\s-]*(?:numbers?|nos?\.?|codes?)\b|\biban\b|\bpass(?:word|code|phrase)s?\b|\bpins?\b|\blog[\s-]?ins?\b|\blogging in\b|\bsign[\s-]?in (?:details|steps)\b|\bcredentials?\b|\bsecurity (?:questions?|answers?)\b|\b2fa\b|\b(?:backup|recovery) codes?\b|\bseed phrases?\b|\bprivate keys?\b|\bcvv\b|\bunlock(?:s|ed|ing)?\b|\b(?:access(?:es|ed|ing)?|get(?:s|ting)? into|got into|break(?:s|ing)? into)\b[^.;:]{0,40}?\b(?:phones?|apps?|devices?|laptops?|computers?|tablets?|online banking|mobile banking|banking)\b/i;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** 4–6 non-empty lines of at most 120 characters. Blank lines are dropped before counting. */
export function validateCalavera(raw: unknown): Validated<CalaveraAi> {
  if (!isObj(raw) || !Array.isArray(raw.lines)) return reject('shape');
  if (!raw.lines.every((l) => typeof l === 'string')) return reject('shape');
  const nonBlank = (raw.lines as string[]).map(cleanText).filter((l) => l.length > 0);
  if (nonBlank.length < CALAVERA_MIN_LINES || nonBlank.length > CALAVERA_MAX_LINES) return reject('line_count');
  if (nonBlank.some((l) => charCount(l) > CALAVERA_LINE_MAX)) return reject('line_too_long');
  return { ok: true, value: { lines: nonBlank } };
}

/** Exactly the four Day sections (≤ 600 chars each) and at most 8 gaps with a known entry type (≤ 200 chars). */
export function validateDrill(raw: unknown): Validated<DrillAi> {
  if (!isObj(raw) || !isObj(raw.story) || !Array.isArray(raw.gaps)) return reject('shape');
  const storyIn = raw.story;
  const story = {} as Story;
  for (const d of STORY_DAYS) {
    if (typeof storyIn[d] !== 'string') return reject('shape');
    const s = cleanText(storyIn[d]);
    if (!s) return reject('shape');
    if (charCount(s) > DAY_MAX) return reject('day_too_long');
    story[d] = s;
  }
  if (raw.gaps.length > GAPS_MAX) return reject('too_many_gaps');
  const gaps: Gap[] = [];
  for (const g of raw.gaps) {
    if (!isObj(g) || !isEstateType(g.entryType) || typeof g.text !== 'string') return reject('shape');
    const t = cleanText(g.text);
    if (!t) return reject('shape');
    if (charCount(t) > GAP_TEXT_MAX) return reject('gap_too_long');
    if (CREDENTIAL_ASK.test(t)) continue; // never invite storing credentials or ID numbers
    gaps.push({ entryType: g.entryType, text: t });
  }
  return { ok: true, value: { story, gaps } };
}
