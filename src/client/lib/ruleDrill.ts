import { COPY } from '../copy';
import { ESTATE_TYPES, isEstateType, type EstateType } from '../../shared/entryTypes';
import type { Gap, Story } from '../../shared/aiTypes';

export interface RowMeta {
  entryType: string;
  aiFlag: boolean;
}

export interface RuleDrill {
  gaps: Gap[];
  story: Story;
  /** Set when nothing is flagged for AI: a hint, not a gap. */
  note: string | null;
}

/** Which gap drives the rule-based story, most pressing first. */
const LEAD_PRIORITY: readonly EstateType[] = ['contact', 'account', 'letter', 'wish'];

/**
 * Deterministic, non-AI drill from metadata only: no decryption, no network, no clock, no randomness.
 * Bucket rows (and anything that is not an estate type) are ignored.
 */
export function ruleDrill(rows: readonly RowMeta[]): RuleDrill {
  const estate = rows.filter((r) => isEstateType(r.entryType));
  const counts = Object.fromEntries(ESTATE_TYPES.map((t) => [t, 0])) as Record<EstateType, number>;
  for (const r of estate) counts[r.entryType as EstateType] += 1;

  const gaps: Gap[] = [];
  for (const t of ESTATE_TYPES) {
    if (counts[t] === 0) gaps.push({ entryType: t, text: COPY.drill.gapText.missing[t] });
    else if (t === 'account' && counts[t] === 1) gaps.push({ entryType: 'account', text: COPY.drill.gapText.oneAccount });
  }

  const lead = LEAD_PRIORITY.find((t) => gaps.some((g) => g.entryType === t)) ?? 'none';
  const story: Story = { ...COPY.drill.ruleStory[lead] };
  const note = estate.some((r) => r.aiFlag) ? null : COPY.drill.flagNote;
  return { gaps, story, note };
}
