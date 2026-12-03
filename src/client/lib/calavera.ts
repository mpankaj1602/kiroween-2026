import { COPY } from '../copy';
import { cleanText, truncate } from '../../shared/text';

export type CalaveraNeeds = 'none' | 'item' | 'count';
export interface CalaveraTemplate {
  readonly id: string;
  readonly needs: CalaveraNeeds;
  readonly lines: readonly string[];
}

export const TEMPLATES: readonly CalaveraTemplate[] = COPY.calavera.templates;
export const NAME_MAX = 40;
export const LINE_MAX = 120;
const LAST_KEY = 'lw.lastCalavera';

/** Make untrusted text safe to drop into a template line: one line, no braces, at most 40 characters. */
export function sanitizeName(s: string | null | undefined, fallback: string = COPY.calavera.fallbackName): string {
  const cleaned = cleanText((s ?? '').replace(/[{}]/g, ''));
  return cleaned ? truncate(cleaned, NAME_MAX) : fallback;
}

export interface CalaveraVars {
  name: string | null | undefined;
  item?: string | null;
  count?: number;
}

/** Single-pass substitution, so placeholder-like text inside a name is never expanded again. */
export function renderCalavera(t: CalaveraTemplate, vars: CalaveraVars): string[] {
  const values: Record<string, string> = {
    name: sanitizeName(vars.name),
    item: sanitizeName(vars.item, ''),
    count: String(vars.count ?? 0),
  };
  return t.lines.map((line) => line.replace(/\{(name|item|count)\}/g, (_, k: string) => values[k]));
}

/** Locked vault (email link): only templates that need no item data. Unlocked: unfinished item texts. */
export function templatesFor(ctx: 'locked' | { unfinished: readonly string[] }): CalaveraTemplate[] {
  if (ctx === 'locked') return TEMPLATES.filter((t) => t.needs === 'none');
  const n = ctx.unfinished.length;
  return TEMPLATES.filter((t) => t.needs === 'none' || (t.needs === 'item' && n >= 1) || (t.needs === 'count' && n >= 2));
}

export function pickTemplate(
  candidates: readonly CalaveraTemplate[],
  lastId: string | null,
  rand: () => number = Math.random,
): CalaveraTemplate {
  const fresh = candidates.filter((t) => t.id !== lastId);
  const pool = fresh.length > 0 ? fresh : candidates;
  return pool[Math.floor(rand() * pool.length) % pool.length];
}

/** Choose and render a template calavera, remembering its ID so the next one differs. */
export function templateCalavera(name: string | null, unfinished: readonly string[] | null): string[] {
  let lastId: string | null = null;
  try {
    lastId = localStorage.getItem(LAST_KEY);
  } catch {
    /* storage unavailable: repeats are harmless */
  }
  const t = pickTemplate(templatesFor(unfinished === null ? 'locked' : { unfinished }), lastId);
  try {
    localStorage.setItem(LAST_KEY, t.id);
  } catch {
    /* ignore */
  }
  const item = unfinished && unfinished.length ? unfinished[Math.floor(Math.random() * unfinished.length)] : null;
  return renderCalavera(t, { name, item, count: unfinished?.length ?? 0 });
}
