import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type EntryDto } from '../api';
import { COPY } from '../copy';
import type { DrillAi, Gap, Story } from '../../shared/aiTypes';
import { isEstateType } from '../../shared/entryTypes';
import { buildAiRequest, decryptFlagged, postAi } from '../lib/aiRequest';
import { decryptBucketRow, isBucketRow, type BucketItem } from '../lib/bucket';
import { closingLine, mergeGaps } from '../lib/drill';
import { ruleDrill } from '../lib/ruleDrill';

export interface DrillReport {
  story: Story;
  gaps: Gap[];
  closing: string;
  source: 'ai' | 'rule';
  /** Why this is the rule-based version, if it is. */
  note: string | null;
  at: number;
  /** What the AI could read: flagged entries and "Before I die" items, out of all of them. */
  read: { entries: number; entriesTotal: number; items: number; itemsTotal: number };
}

/**
 * "Rehearse my death". The rule-based drill needs only metadata. The closing line is built from all unfinished
 * "Before I die" items, decrypted locally; it never leaves the browser. Only AI-flagged rows are decrypted for
 * the AI request. The last report stays in memory for the tab, until it is run again or the vault is locked.
 * `added` remembers which gaps the owner has since filled ("Added: <title>"), by gap index.
 */
export function useDrillReport(vaultKey: CryptoKey | null) {
  const [report, setReport] = useState<DrillReport | null>(null);
  const [added, setAdded] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (vaultKey) return;
    setReport(null);
    setAdded({});
  }, [vaultKey]);

  const run = useCallback(async (): Promise<DrillReport | null> => {
    if (!vaultKey) return null;
    setBusy(true);
    setError(null);
    try {
      const { entries } = await api<{ entries: EntryDto[] }>('/api/vault/entries');
      const rule = ruleDrill(entries.map((e) => ({ entryType: e.entryType, aiFlag: e.aiFlag })));
      const bucket = (await Promise.all(entries.filter(isBucketRow).map((d) => decryptBucketRow(d, vaultKey)))).filter(
        (x): x is BucketItem => x !== null,
      );
      const closing = closingLine(bucket);
      const estate = entries.filter((e) => isEstateType(e.entryType));
      const items = entries.filter(isBucketRow);
      const read = {
        entries: estate.filter((e) => e.aiFlag).length,
        entriesTotal: estate.length,
        items: items.filter((e) => e.aiFlag).length,
        itemsTotal: items.length,
      };
      let next: DrillReport;
      // Nothing flagged for AI: the rule drill is the whole answer, and no request is made.
      if (rule.note) {
        next = { story: rule.story, gaps: rule.gaps, closing, source: 'rule', note: rule.note, at: Date.now(), read };
      } else {
        // Decrypt only AI-flagged rows, for this one request. The server stores and logs none of it.
        const payload = buildAiRequest(await decryptFlagged(entries, vaultKey));
        const r = await postAi<DrillAi>('/api/ai/drill', payload);
        next = r.available
          ? { story: r.result.story, gaps: mergeGaps(r.result.gaps, rule.gaps), closing, source: 'ai', note: null, at: Date.now(), read }
          : { story: rule.story, gaps: rule.gaps, closing, source: 'rule', note: COPY.ai.fallback[r.reason], at: Date.now(), read };
      }
      setReport(next);
      setAdded({});
      return next;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
      return null;
    } finally {
      setBusy(false);
    }
  }, [vaultKey]);

  const markAdded = useCallback((gap: number, title: string) => setAdded((a) => ({ ...a, [gap]: title })), []);
  return { report, added, busy, error, run, markAdded };
}

export type DrillReportApi = ReturnType<typeof useDrillReport>;
