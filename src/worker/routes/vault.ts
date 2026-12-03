import { Hono } from 'hono';
import { COPY } from '../../client/copy';
import type { AppEnv } from '../env';
import { requireAuth } from '../middleware/auth';
import { BUCKET, BUCKET_MAX, VAULT_ROW_TYPES } from '../../shared/entryTypes';

const ENTRY_TYPES = VAULT_ROW_TYPES;
/** Seeded "days since you wrote it" may go back at most this far (judge demo only). */
const MAX_BACKDATE_MS = 2 * 365 * 86_400_000;
const MAX_B64_LENGTH = 400_000; // roughly 300 KB of ciphertext

export const vaultRoutes = new Hono<AppEnv>();
vaultRoutes.use('/api/vault/*', requireAuth);

type EntryRow = {
  id: string;
  entry_type: string;
  ciphertext: string;
  iv: string;
  ai_flag: number;
  created_at: number;
  updated_at: number;
};

const toJson = (r: EntryRow) => ({
  id: r.id,
  entryType: r.entry_type,
  ciphertext: r.ciphertext,
  iv: r.iv,
  aiFlag: !!r.ai_flag,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

type Payload = { entryType?: string; ciphertext?: string; iv?: string; aiFlag?: boolean; createdAt?: number };
const validB64 = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= MAX_B64_LENGTH && /^[A-Za-z0-9+/]+=*$/.test(s);

// The server never inspects ciphertext; blobs are opaque base64 strings.
vaultRoutes.get('/api/vault/entries', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM vault_entries WHERE owner_id = ? ORDER BY created_at ASC')
    .bind(c.get('ownerId'))
    .all<EntryRow>();
  return c.json({ entries: results.map(toJson) });
});

vaultRoutes.post('/api/vault/entries', async (c) => {
  const b = await c.req.json<Payload>().catch(() => ({}) as Payload);
  if (!b.entryType || !ENTRY_TYPES.includes(b.entryType) || !validB64(b.ciphertext) || !validB64(b.iv)) {
    return c.json({ error: COPY.errors.badRequest }, 400);
  }
  const id = crypto.randomUUID();
  const now = Date.now();
  const ownerId = c.get('ownerId');
  if (b.entryType === BUCKET) {
    // Judge demo seed only: a past creation time so "days since you wrote it" is non-zero.
    let createdAt = now;
    if (typeof b.createdAt === 'number' && Number.isInteger(b.createdAt) && b.createdAt < now && b.createdAt >= now - MAX_BACKDATE_MS) {
      const owner = await c.env.DB.prepare('SELECT demo_mode FROM owners WHERE id = ?').bind(ownerId).first<{ demo_mode: number }>();
      if (owner?.demo_mode) createdAt = b.createdAt;
    }
    // Single conditional insert, so two concurrent saves cannot push the list past the cap.
    const res = await c.env.DB.prepare(
      `INSERT INTO vault_entries (id, owner_id, entry_type, ciphertext, iv, ai_flag, created_at, updated_at)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?
        WHERE (SELECT COUNT(*) FROM vault_entries WHERE owner_id = ? AND entry_type = ?) < ?`,
    )
      .bind(id, ownerId, BUCKET, b.ciphertext, b.iv, b.aiFlag ? 1 : 0, createdAt, now, ownerId, BUCKET, BUCKET_MAX)
      .run();
    if (!res.meta.changes) return c.json({ error: COPY.errors.bucketFull }, 409);
    return c.json({ id, createdAt }, 201);
  }
  await c.env.DB.prepare(
    'INSERT INTO vault_entries (id, owner_id, entry_type, ciphertext, iv, ai_flag, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(id, ownerId, b.entryType, b.ciphertext, b.iv, b.aiFlag ? 1 : 0, now, now)
    .run();
  return c.json({ id, createdAt: now }, 201);
});

vaultRoutes.put('/api/vault/entries/:id', async (c) => {
  const b = await c.req.json<Payload>().catch(() => ({}) as Payload);
  if (!validB64(b.ciphertext) || !validB64(b.iv) || (b.entryType !== undefined && !ENTRY_TYPES.includes(b.entryType))) {
    return c.json({ error: COPY.errors.badRequest }, 400);
  }
  if (b.entryType !== undefined) {
    // A row cannot move between the estate types and the owner-only bucket list.
    const row = await c.env.DB.prepare('SELECT entry_type FROM vault_entries WHERE id = ? AND owner_id = ?')
      .bind(c.req.param('id'), c.get('ownerId'))
      .first<{ entry_type: string }>();
    if (!row) return c.json({ error: COPY.errors.notFound }, 404);
    if ((row.entry_type === BUCKET) !== (b.entryType === BUCKET)) return c.json({ error: COPY.errors.badRequest }, 400);
  }
  const res = await c.env.DB.prepare(
    `UPDATE vault_entries SET ciphertext = ?, iv = ?, ai_flag = COALESCE(?, ai_flag),
       entry_type = COALESCE(?, entry_type), updated_at = ? WHERE id = ? AND owner_id = ?`,
  )
    .bind(
      b.ciphertext,
      b.iv,
      typeof b.aiFlag === 'boolean' ? (b.aiFlag ? 1 : 0) : null,
      b.entryType ?? null,
      Date.now(),
      c.req.param('id'),
      c.get('ownerId'),
    )
    .run();
  if (!res.meta.changes) return c.json({ error: COPY.errors.notFound }, 404);
  return c.json({ ok: true });
});

vaultRoutes.delete('/api/vault/entries/:id', async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM vault_entries WHERE id = ? AND owner_id = ?')
    .bind(c.req.param('id'), c.get('ownerId'))
    .run();
  if (!res.meta.changes) return c.json({ error: COPY.errors.notFound }, 404);
  return c.json({ ok: true, deleted: true });
});
