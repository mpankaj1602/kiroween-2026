import { Hono, type Context } from 'hono';
import { COPY } from '../../client/copy';
import type { AppEnv } from '../env';
import { requireAuth } from '../middleware/auth';
import { BUCKET, isEstateType } from '../../shared/entryTypes';
import {
  AI_MAX_BODY_BYTES,
  AI_MAX_ENTRIES,
  AI_MAX_ITEMS,
  type AiEntry,
  type AiItem,
  type NotAvailableReason,
} from '../../shared/aiTypes';
import { validateCalavera, validateDrill, type Validated } from '../../shared/aiValidate';
import { consumeQuota, type AiRoute } from '../lib/aiQuota';
import { ProviderError, ProviderTimeout, selectProvider, type JsonCall } from '../lib/aiProvider';
import { calaveraPrompt, drillPrompt } from '../lib/aiPrompts';
import { logAiError } from '../lib/aiLog';

// Nothing in this file stores, caches or logs a request body, a prompt or a provider response.
// The only log line is logAiError(route, provider, status, class).

export const aiRoutes = new Hono<AppEnv>();
aiRoutes.use('/api/ai/*', requireAuth);

const MAX_ID = 64;
/** Whole-request budget for provider work, below the browser's 10 s timeout. */
const AI_BUDGET_MS = 9_000;
/** Only retry when at least this much of the budget is left. */
const RETRY_MIN_MS = 3_000;
const MAX_TITLE = 500;
const MAX_BODY = 8_000;
const MAX_ITEM_TEXT = 500;

const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max;

function parseItems(x: unknown): AiItem[] | null {
  if (!Array.isArray(x) || x.length > AI_MAX_ITEMS) return null;
  const out: AiItem[] = [];
  for (const i of x) {
    if (typeof i !== 'object' || i === null) return null;
    const { id, text, done } = i as Record<string, unknown>;
    if (!str(id, MAX_ID) || !id || !str(text, MAX_ITEM_TEXT) || typeof done !== 'boolean') return null;
    out.push({ id, text, done });
  }
  return out;
}

function parseEntries(x: unknown): AiEntry[] | null {
  if (!Array.isArray(x) || x.length > AI_MAX_ENTRIES) return null;
  const out: AiEntry[] = [];
  for (const e of x) {
    if (typeof e !== 'object' || e === null) return null;
    const { id, entryType, title, body } = e as Record<string, unknown>;
    if (!str(id, MAX_ID) || !id || !isEstateType(entryType) || !str(title, MAX_TITLE) || !str(body, MAX_BODY)) return null;
    out.push({ id, entryType, title, body });
  }
  return out;
}

/** Read the body once with a hard size cap. Returns 'too_large', null (bad JSON) or the parsed value. */
async function readBody(c: Context<AppEnv>): Promise<unknown | 'too_large' | null> {
  const declared = Number(c.req.header('content-length') ?? '0');
  if (declared > AI_MAX_BODY_BYTES) return 'too_large';
  const raw = await c.req.text();
  if (new TextEncoder().encode(raw).length > AI_MAX_BODY_BYTES) return 'too_large';
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/**
 * Every requested ID must belong to this owner, be flagged for AI in D1, and have the claimed type
 * (estate type for entries, bucket for items). No duplicates.
 */
async function idsAreFlagged(c: Context<AppEnv>, ownerId: string, entries: AiEntry[], items: AiItem[]): Promise<boolean> {
  const claimed = new Map<string, string>();
  for (const e of entries) claimed.set(e.id, e.entryType);
  for (const i of items) claimed.set(i.id, BUCKET);
  if (claimed.size !== entries.length + items.length) return false;
  if (claimed.size === 0) return true;
  const ids = [...claimed.keys()];
  const { results } = await c.env.DB.prepare(
    `SELECT id, entry_type FROM vault_entries WHERE owner_id = ? AND ai_flag = 1 AND id IN (${ids.map(() => '?').join(',')})`,
  )
    .bind(ownerId, ...ids)
    .all<{ id: string; entry_type: string }>();
  return results.length === ids.length && results.every((r) => claimed.get(r.id) === r.entry_type);
}

const notAvailable = (c: Context<AppEnv>, reason: NotAvailableReason) =>
  c.json({ available: false, reason }, reason === 'limited' ? 429 : 200);

async function runAi(
  c: Context<AppEnv>,
  route: AiRoute,
  parse: (body: Record<string, unknown>) => { entries: AiEntry[]; items: AiItem[] } | null,
  prompt: (name: string, entries: AiEntry[], items: AiItem[]) => JsonCall,
  validate: (raw: unknown) => Validated<unknown>,
) {
  const started = Date.now();
  const body = await readBody(c);
  if (body === 'too_large') return c.json({ error: COPY.errors.aiTooLarge }, 413);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return c.json({ error: COPY.errors.badRequest }, 400);
  const parsed = parse(body as Record<string, unknown>);
  if (!parsed) return c.json({ error: COPY.errors.badRequest }, 400);

  const ownerId = c.get('ownerId');
  const owner = await c.env.DB.prepare('SELECT display_name, demo_mode FROM owners WHERE id = ?')
    .bind(ownerId)
    .first<{ display_name: string | null; demo_mode: number }>();
  if (!owner) return c.json({ error: COPY.errors.sessionInvalid }, 401);

  if (!(await consumeQuota(c.env, ownerId, route, !!owner.demo_mode))) return notAvailable(c, 'limited');
  if (!(await idsAreFlagged(c, ownerId, parsed.entries, parsed.items))) return c.json({ error: COPY.errors.badRequest }, 400);

  const provider = selectProvider(c.env);
  if (!provider) return notAvailable(c, 'unconfigured');

  const name = owner.display_name?.trim() || COPY.calavera.fallbackName;
  const call = prompt(name, parsed.entries, parsed.items);
  // One retry inside a 9 s budget (the browser gives up at 10 s). Quota was consumed once, above.
  const deadline = started + AI_BUDGET_MS;
  let last: NotAvailableReason = 'provider_error';
  for (let attempt = 1; attempt <= 2; attempt++) {
    const remaining = deadline - Date.now();
    if (attempt > 1 && remaining < RETRY_MIN_MS) break;
    try {
      const checked = validate(await provider.json(call, remaining));
      if (checked.ok) return c.json({ available: true, result: checked.value });
      logAiError(route, provider.name, 200, `invalid_output:${checked.reason}`, attempt);
      last = 'invalid_output';
    } catch (e) {
      if (e instanceof ProviderTimeout) {
        logAiError(route, provider.name, 0, 'timeout', attempt);
        return notAvailable(c, 'timeout'); // the budget is spent: no retry
      }
      const pe = e instanceof ProviderError ? e : null;
      logAiError(route, provider.name, pe?.status ?? 0, pe ? `ProviderError${pe.code ? `:${pe.code}` : ''}` : 'unknown', attempt);
      last = 'provider_error';
      if (pe?.status === 429) break; // rate limited: retrying now would only be limited again
    }
  }
  return notAvailable(c, last);
}

aiRoutes.post('/api/ai/calavera', (c) =>
  runAi(
    c,
    'calavera',
    (b) => {
      const items = parseItems(b.items);
      return items ? { entries: [], items } : null;
    },
    (name, _entries, items) => calaveraPrompt(name, items),
    validateCalavera,
  ),
);

aiRoutes.post('/api/ai/drill', (c) =>
  runAi(
    c,
    'drill',
    (b) => {
      const entries = parseEntries(b.entries);
      const items = parseItems(b.items ?? []);
      return entries && items ? { entries, items } : null;
    },
    drillPrompt,
    validateDrill,
  ),
);
