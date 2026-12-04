import { COPY } from '../copy';
import type { EstateType } from '../../shared/entryTypes';
import type { Gap } from '../../shared/aiTypes';
import { cleanText } from '../../shared/text';
import type { BucketItem } from './bucket';

/** Keep every AI gap; add a rule gap only when no AI gap covers its entry type. */
export function mergeGaps(ai: readonly Gap[], rule: readonly Gap[]): Gap[] {
  return [...ai, ...rule.filter((r) => !ai.some((a) => a.entryType === r.entryType))];
}

/** Link target for a gap. Built from the validated entry type only, never from AI text. */
export function gapHref(entryType: EstateType): string {
  return `/vault?new=${encodeURIComponent(entryType)}`;
}

/**
 * Spec 4 link from a Death Drill gap to the editor, with that type chosen and a way back to the report.
 * Built from the validated entry type and the gap's position only, never from AI text.
 */
export function drillGapHref(entryType: EstateType, gapIndex: number): string {
  const n = Number.isInteger(gapIndex) && gapIndex >= 0 && gapIndex < 1000 ? gapIndex : 0;
  return `/vault/new?type=${encodeURIComponent(entryType)}&from=drill&gap=${n + 1}`;
}

/** Built in the browser from all unfinished items. Never sent anywhere. */
export function closingLine(items: readonly Pick<BucketItem, 'text' | 'done'>[]): string {
  if (items.length === 0) return COPY.drill.closingEmpty;
  const open = items.filter((i) => !i.done).map((i) => cleanText(i.text)).filter(Boolean);
  if (open.length === 0) return COPY.drill.closingAllDone;
  const list = open.length === 1 ? open[0] : `${open.slice(0, -1).join(', ')} and ${open[open.length - 1]}`;
  return COPY.drill.closingSome(list);
}
