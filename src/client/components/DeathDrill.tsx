import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, type EntryDto } from '../api';
import { COPY, GHOST } from '../copy';
import { isEstateType } from '../../shared/entryTypes';
import { STORY_DAYS, type DrillAi, type Gap, type Story } from '../../shared/aiTypes';
import { buildAiRequest, decryptFlagged, postAi } from '../lib/aiRequest';
import { decryptBucketRow, isBucketRow, type BucketItem } from '../lib/bucket';
import { closingLine, gapHref, mergeGaps } from '../lib/drill';
import { ruleDrill } from '../lib/ruleDrill';
import { buttonClass, Card, ErrorText } from './Shell';

interface DrillView {
  story: Story;
  gaps: Gap[];
  closing: string;
  source: 'ai' | 'rule';
  /** Why this is the rule-based version, if it is. */
  note: string | null;
}

/**
 * "Rehearse my death". The rule-based drill needs only metadata. The closing line is built here from
 * all unfinished "Before I die" items, decrypted locally; it never leaves the browser.
 */
export function DeathDrill({ vaultKey, onRehearsed }: { vaultKey: CryptoKey; onRehearsed?: () => void }) {
  const [view, setView] = useState<DrillView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rehearse = async () => {
    setBusy(true);
    setError(null);
    try {
      const { entries } = await api<{ entries: EntryDto[] }>('/api/vault/entries');
      const rule = ruleDrill(entries.map((e) => ({ entryType: e.entryType, aiFlag: e.aiFlag })));
      const bucket = (await Promise.all(entries.filter(isBucketRow).map((d) => decryptBucketRow(d, vaultKey)))).filter(
        (x): x is BucketItem => x !== null,
      );
      const closing = closingLine(bucket);
      // Nothing flagged for AI: the rule drill is the whole answer, and no request is made.
      if (rule.note) {
        setView({ story: rule.story, gaps: rule.gaps, closing, source: 'rule', note: rule.note });
        onRehearsed?.();
        return;
      }
      // Decrypt only AI-flagged rows, for this one request. The server stores and logs none of it.
      const payload = buildAiRequest(await decryptFlagged(entries, vaultKey));
      const r = await postAi<DrillAi>('/api/ai/drill', payload);
      if (r.available) {
        setView({ story: r.result.story, gaps: mergeGaps(r.result.gaps, rule.gaps), closing, source: 'ai', note: null });
      } else {
        setView({ story: rule.story, gaps: rule.gaps, closing, source: 'rule', note: COPY.ai.fallback[r.reason] });
      }
      onRehearsed?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
    } finally {
      setBusy(false);
    }
  };

  const typeLabel = (g: Gap) => (isEstateType(g.entryType) ? COPY.vault.types[g.entryType] : '');

  return (
    <Card id="drill" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          <span aria-hidden="true">{GHOST} </span>
          {COPY.drill.heading}
        </h2>
        <button className={buttonClass} onClick={() => void rehearse()} disabled={busy}>
          {view ? COPY.drill.again : COPY.drill.button}
        </button>
      </div>
      <p className="text-sm text-slate-400">{COPY.drill.intro}</p>
      {busy && <p className="text-sm text-slate-300">{COPY.drill.running}</p>}
      {error && <ErrorText>{error}</ErrorText>}

      {view && !busy && (
        <div data-testid="drill-result" className="space-y-4">
          <p className="text-xs text-slate-500">{view.source === 'ai' ? COPY.drill.aiMade : COPY.drill.ruleMade}</p>
          {view.note && <p className="rounded bg-amber-500/10 p-3 text-sm text-amber-200">{view.note}</p>}

          <section>
            <h3 className="font-semibold">{COPY.drill.storyHeading}</h3>
            <ol className="mt-2 space-y-2">
              {STORY_DAYS.map((d) => (
                <li key={d}>
                  <p className="text-xs uppercase tracking-wide text-violet-300">{COPY.drill.days[d]}</p>
                  {/* Plain text only: AI output is never rendered as HTML or Markdown. */}
                  <p className="text-sm text-slate-200">{view.story[d]}</p>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h3 className="font-semibold">{COPY.drill.gapsHeading}</h3>
            {view.gaps.length === 0 ? (
              <p className="mt-2 text-sm text-slate-300">{COPY.drill.noGaps}</p>
            ) : (
              <ul className="mt-2 space-y-2" data-testid="drill-gaps">
                {view.gaps.map((g, i) => (
                  <li key={i} className="rounded-lg border border-slate-800 p-3 text-sm">
                    <p className="text-slate-200">{g.text}</p>
                    <Link to={gapHref(g.entryType)} className="text-violet-300 underline">
                      {COPY.drill.fixLink(typeLabel(g))}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="italic text-slate-300" data-testid="drill-closing">
            {view.closing}
          </p>
        </div>
      )}
    </Card>
  );
}
