import { Hono } from 'hono';
import { COPY } from '../../client/copy';
import type { AppEnv } from '../env';
import { requireAuth } from '../middleware/auth';

const ENTRY_TYPES = ['letter', 'account', 'wish', 'contact'];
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

type Payload = { entryType?: string; ciphertext?: string; iv?: string; aiFlag?: boolean };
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
  await c.env.DB.prepare(
    'INSERT INTO vault_entries (id, owner_id, entry_type, ciphertext, iv, ai_flag, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(id, c.get('ownerId'), b.entryType, b.ciphertext, b.iv, b.aiFlag ? 1 : 0, now, now)
    .run();
  return c.json({ id, createdAt: now }, 201);
});

vaultRoutes.put('/api/vault/entries/:id', async (c) => {
  const b = await c.req.json<Payload>().catch(() => ({}) as Payload);
  if (!validB64(b.ciphertext) || !validB64(b.iv) || (b.entryType !== undefined && !ENTRY_TYPES.includes(b.entryType))) {
    return c.json({ error: COPY.errors.badRequest }, 400);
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
