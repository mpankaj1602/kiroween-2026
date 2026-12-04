import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { COPY } from '../../copy';
import type { EntryRow } from '../../hooks/useDecryptedEntries';
import { ESTATE_TYPES, isEstateType } from '../../../shared/entryTypes';
import { useOwner } from '../../owner/OwnerProvider';
import { Icon } from '../Frame/Icon';
import { ui } from '../ui';
import { GhostSvg } from '../Visual/GhostSvg';

/**
 * The vault's list column: the Death Drill row, the entries grouped by type with counts, a "+" per type and the
 * gaps the last drill found, then the "Before I die" list (passed in as `children`). While the vault is locked,
 * groups show counts from the metadata only; titles stay encrypted.
 */
export function EntryList({ rows, headingLevel, children }: { rows: EntryRow[] | null; headingLevel: 1 | 2; children?: ReactNode }) {
  const { entries, drill, now } = useOwner();
  const H = headingLevel === 1 ? 'h1' : 'h2';
  const dtos = entries.dtos ?? [];
  const gapsByType = new Map<string, number>();
  for (const g of drill.report?.gaps ?? []) gapsByType.set(g.entryType, (gapsByType.get(g.entryType) ?? 0) + 1);
  const drillWhen = drill.report ? (now - drill.report.at < 60_000 ? COPY.vaultView.drillJustNow : COPY.vaultView.drillEarlier) : COPY.vaultView.drillNotYet;
  const total = dtos.filter((d) => isEstateType(d.entryType)).length;

  return (
    <div className="space-y-5">
      <H className={ui.pageTitle}>{COPY.vault.heading}</H>
      <NavLink
        to="/vault/drill"
        className={({ isActive }) =>
          `flex min-h-[52px] items-center gap-3 rounded-control border border-hairline px-3 py-2 text-bone no-underline hover:bg-rail hover:text-bone ${isActive ? 'bg-rail shadow-nav-active' : ''}`
        }
      >
        <span className="min-w-0 flex-1">
          <span className="block font-display soft text-[17px] font-semibold">{COPY.vaultView.drillRow}</span>
          <span className="block text-[13px] text-bone-muted">
            {drillWhen}
            {drill.report && ` · ${COPY.vaultView.gapBadge(drill.report.gaps.length)}`}
          </span>
        </span>
        <Icon name="chevronRight" color="#C7B8A4" />
      </NavLink>

      <nav aria-label={COPY.vaultView.listLabel} className="space-y-4">
        {ESTATE_TYPES.map((type) => {
          const inType = rows ? rows.filter((r) => r.dto.entryType === type) : null;
          const count = inType ? inType.length : dtos.filter((d) => d.entryType === type).length;
          const gaps = gapsByType.get(type) ?? 0;
          return (
            <section key={type} aria-labelledby={`group-${type}`}>
              <div className="flex items-center gap-2">
                <h3 id={`group-${type}`} className="m-0 flex-1 text-[14.5px] font-bold text-bone">
                  {COPY.vaultView.groups[type]} <span className="font-normal text-bone-muted">{count}</span>
                </h3>
                {gaps > 0 && <span className="rounded-full border border-coral px-2 text-xs font-bold text-coral">{COPY.vaultView.gapBadge(gaps)}</span>}
                <Link
                  to={`/vault/new?type=${type}`}
                  aria-label={COPY.vaultView.addType[type]}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-control text-marigold hover:bg-rail"
                >
                  <Icon name="plus" size={20} strokeWidth={2} />
                </Link>
              </div>
              {inType && inType.length > 0 && (
                <ul className="m-0 mt-1 list-none space-y-1 p-0">
                  {inType.map(({ dto, plain }) => (
                    <li key={dto.id} data-testid="vault-entry">
                      <NavLink
                        to={`/vault/${dto.id}`}
                        className={({ isActive }) =>
                          `flex min-h-11 items-center gap-2 rounded-nav px-2.5 text-[14.5px] text-bone no-underline hover:bg-rail hover:text-bone ${isActive ? 'bg-rail' : ''}`
                        }
                      >
                        <span className="min-w-0 flex-1 truncate">{plain ? plain.title : COPY.errors.entryUnreadable}</span>
                        {dto.aiFlag && <span className="shrink-0 rounded-full border border-jade px-1.5 text-[11.5px] font-bold text-jade">{COPY.vault.aiFlagBadge}</span>}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              )}
              {!rows && count > 0 && <p className="m-0 mt-1 px-2.5 text-[13px] text-bone-muted">{COPY.vaultView.lockedCount(count)}</p>}
            </section>
          );
        })}
      </nav>
      {rows && total === 0 && (
        <p className="m-0 flex items-start gap-3 text-[14.5px] text-bone">
          <GhostSvg size={36} />
          {COPY.vault.empty}
        </p>
      )}
      {children}
    </div>
  );
}
