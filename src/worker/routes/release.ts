import { Hono } from 'hono';
import { COPY } from '../../client/copy';
import type { AppEnv, Env } from '../env';
import { hashToken } from '../lib/tokens';
import { releasableRows } from '../../shared/releaseFilter';

/** After first use, a release link can still re-fetch ciphertext for this long (so a page reload does not strand a grieving contact). */
export const RELEASE_REFETCH_WINDOW_MS = 60 * 60_000;

export const releaseRoutes = new Hono<AppEnv>();

type LinkContext = {
  link_id: string;
  used_at: number | null;
  owner_id: string;
  display_name: string | null;
  email: string | null;
  threshold_k: number | null;
  demo_mode: number;
  state: string;
};

async function lookup(env: Env, token: string | undefined): Promise<LinkContext | null> {
  if (!token) return null;
  return env.DB.prepare(
    `SELECT rl.id AS link_id, rl.used_at, o.id AS owner_id, o.display_name, o.email, o.threshold_k, o.demo_mode, s.state
       FROM release_links rl
       JOIN contacts c ON c.id = rl.contact_id
       JOIN owners o ON o.id = c.owner_id
       JOIN checkin_state s ON s.owner_id = o.id
      WHERE rl.token_hash = ?`,
  )
    .bind(await hashToken(token))
    .first<LinkContext>();
}

releaseRoutes.get('/api/release/verify', async (c) => {
  const ctx = await lookup(c.env, c.req.query('token'));
  if (!ctx) return c.json({ error: COPY.errors.releaseLinkInvalid }, 400);
  if (ctx.state !== 'RELEASED') return c.json({ error: COPY.errors.vaultNotReleased }, 400);

  // Bucket ("Before I die") rows are owner-only: count only what a release exposes.
  const { results: types } = await c.env.DB.prepare('SELECT entry_type FROM vault_entries WHERE owner_id = ?')
    .bind(ctx.owner_id)
    .all<{ entry_type: string }>();
  return c.json({
    ownerName: ctx.display_name || ctx.email || null,
    entryCount: releasableRows(types).length,
    thresholdK: ctx.threshold_k,
    // Only throwaway demo owners expose their id: the demo portal uses it to find demo shares in localStorage.
    demoOwnerId: ctx.demo_mode ? ctx.owner_id : null,
  });
});

releaseRoutes.get('/api/release/entries', async (c) => {
  const ctx = await lookup(c.env, c.req.query('token'));
  if (!ctx) return c.json({ error: COPY.errors.releaseLinkInvalid }, 400);
  if (ctx.state !== 'RELEASED') return c.json({ error: COPY.errors.vaultNotReleased }, 400);

  const now = Date.now();
  if (ctx.used_at !== null && now - ctx.used_at > RELEASE_REFETCH_WINDOW_MS) {
    return c.json({ error: COPY.errors.releaseLinkInvalid }, 400);
  }
  if (ctx.used_at === null) {
    await c.env.DB.prepare('UPDATE release_links SET used_at = ? WHERE id = ? AND used_at IS NULL')
      .bind(now, ctx.link_id)
      .run();
  }

  const { results } = await c.env.DB.prepare(
    'SELECT id, entry_type, ciphertext, iv, ai_flag, created_at FROM vault_entries WHERE owner_id = ? ORDER BY created_at ASC',
  )
    .bind(ctx.owner_id)
    .all<{ id: string; entry_type: string; ciphertext: string; iv: string; ai_flag: number; created_at: number }>();

  return c.json({
    entries: releasableRows(results).map((r) => ({
      id: r.id,
      entryType: r.entry_type,
      ciphertext: r.ciphertext,
      iv: r.iv,
      aiFlag: !!r.ai_flag,
      createdAt: r.created_at,
    })),
  });
});
