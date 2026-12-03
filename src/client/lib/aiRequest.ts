import { b64decode, type EntryDto } from '../api';
import { decryptEntry } from '../crypto/entries';
import { BUCKET, isEstateType, type EstateType } from '../../shared/entryTypes';
import type { AiResult, DrillRequest, NotAvailableReason } from '../../shared/aiTypes';

/** A decrypted vault row, as held in the browser. May carry other fields; the builder ignores them. */
export type DecryptedRow =
  | { id: string; entryType: EstateType; aiFlag: boolean; title: string; body: string }
  | { id: string; entryType: typeof BUCKET; aiFlag: boolean; text: string; done: boolean };

/**
 * The AI data boundary. Keeps only rows whose AI flag is true and copies only allowlisted fields:
 * entries → id, entryType, title, body; items → id, text, done. No name, key, share, ciphertext or IV.
 */
export function buildAiRequest(rows: readonly DecryptedRow[]): DrillRequest {
  const out: DrillRequest = { entries: [], items: [] };
  for (const r of rows) {
    if (r.aiFlag !== true) continue;
    if (r.entryType === BUCKET) out.items.push({ id: r.id, text: r.text, done: r.done });
    else if (isEstateType(r.entryType)) out.entries.push({ id: r.id, entryType: r.entryType, title: r.title, body: r.body });
  }
  return out;
}

type Decrypt = (ciphertext: Uint8Array, iv: Uint8Array, key: CryptoKey) => Promise<string>;

/** Decrypt only the rows flagged for AI. Unflagged rows are never passed to `decrypt`. Unreadable rows are skipped. */
export async function decryptFlagged(dtos: readonly EntryDto[], key: CryptoKey, decrypt: Decrypt = decryptEntry): Promise<DecryptedRow[]> {
  const flagged = dtos.filter((d) => d.aiFlag === true);
  const rows = await Promise.all(
    flagged.map(async (d): Promise<DecryptedRow | null> => {
      try {
        const p = JSON.parse(await decrypt(b64decode(d.ciphertext), b64decode(d.iv), key)) as Record<string, unknown>;
        if (d.entryType === BUCKET) {
          if (typeof p.text !== 'string') return null;
          return { id: d.id, entryType: BUCKET, aiFlag: true, text: p.text, done: p.done === true };
        }
        if (!isEstateType(d.entryType)) return null;
        return { id: d.id, entryType: d.entryType, aiFlag: true, title: String(p.title ?? ''), body: String(p.body ?? '') };
      } catch {
        return null;
      }
    }),
  );
  return rows.filter((r): r is DecryptedRow => r !== null);
}

export const CLIENT_AI_TIMEOUT_MS = 10_000;
export type ClientReason = NotAvailableReason | 'too_large';
export type ClientAiResult<T> = { available: true; result: T } | { available: false; reason: ClientReason };

/** POST to an AI route. Never throws: every failure becomes a reason the UI maps to a fallback message. */
export async function postAi<T>(path: string, payload: unknown): Promise<ClientAiResult<T>> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'same-origin',
      signal: AbortSignal.timeout(CLIENT_AI_TIMEOUT_MS),
    });
    if (res.status === 429) return { available: false, reason: 'limited' };
    if (res.status === 413) return { available: false, reason: 'too_large' };
    if (!res.ok) return { available: false, reason: 'provider_error' };
    const data = (await res.json()) as AiResult<T>;
    if (data && data.available === true) return { available: true, result: data.result };
    return { available: false, reason: data && data.available === false ? data.reason : 'provider_error' };
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return { available: false, reason: timedOut ? 'timeout' : 'provider_error' };
  }
}
