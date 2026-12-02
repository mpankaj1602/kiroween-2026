import { Hono } from 'hono';
import { COPY } from '../../client/copy';
import type { AppEnv, Ctx, Env } from '../env';
import { sendEmail } from '../jobs/emailDispatch';
import { requireAuth } from '../middleware/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const B64_RE = /^[A-Za-z0-9+/]+=*$/;

export const contactRoutes = new Hono<AppEnv>();
contactRoutes.use('/api/contacts', requireAuth);
contactRoutes.use('/api/contacts/*', requireAuth);

async function ownerLabel(env: Env, ownerId: string): Promise<string> {
  const o = await env.DB.prepare('SELECT display_name, email FROM owners WHERE id = ?')
    .bind(ownerId)
    .first<{ display_name: string | null; email: string | null }>();
  return o?.display_name || o?.email || 'Someone you know';
}

/**
 * Email a notice to a trusted contact. The notice never contains a share: shares leave the
 * browser only through the owner's own email app (mailto:), never through this server or Resend.
 */
async function sendNotice(env: Env, ctx: Ctx, ownerId: string, to: string): Promise<void> {
  const name = await ownerLabel(env, ownerId);
  await sendEmail(env, ownerId, to, COPY.contacts.noticeSubject(name), COPY.contacts.noticeBody(name), ctx);
}

contactRoutes.get('/api/contacts', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, email, delivery_status FROM contacts WHERE owner_id = ? ORDER BY created_at ASC',
  )
    .bind(c.get('ownerId'))
    .all<{ id: string; email: string; delivery_status: string }>();
  const owner = await c.env.DB.prepare('SELECT threshold_k FROM owners WHERE id = ?')
    .bind(c.get('ownerId'))
    .first<{ threshold_k: number | null }>();
  return c.json({
    thresholdK: owner?.threshold_k ?? null,
    contacts: results.map((r) => ({ id: r.id, email: r.email, deliveryStatus: r.delivery_status })),
  });
});

type NewContact = { email?: string; encryptedShare?: string; shareIv?: string };
type Rekey = { wrappedVaultKey?: string; pbkdf2Salt?: string; entries?: { id?: string; ciphertext?: string; iv?: string }[] };

/**
 * Replaces the owner's contact list. The browser has already rotated the Vault_Key and re-split it.
 * Accepts only AES-GCM-encrypted shares; a request that carries a plaintext `share` is rejected.
 * An optional `rekey` block (new wrapped key plus every entry re-encrypted) is applied in the same
 * D1 batch, so the vault can never be left half-rotated.
 */
contactRoutes.post('/api/contacts', async (c) => {
  const b = await c.req
    .json<{ contacts?: NewContact[]; thresholdK?: number; rekey?: Rekey }>()
    .catch(() => ({}) as Record<string, never>);
  const { contacts, thresholdK: k, rekey } = b as { contacts?: NewContact[]; thresholdK?: number; rekey?: Rekey };

  if (Array.isArray(contacts) && contacts.some((x) => x && typeof x === 'object' && 'share' in x)) {
    return c.json({ error: COPY.errors.plaintextShareRejected }, 400);
  }
  if (!Array.isArray(contacts) || contacts.length < 3 || contacts.length > 5 || !Number.isInteger(k) || (k as number) < 2 || (k as number) > contacts.length) {
    return c.json({ error: COPY.errors.invalidContacts }, 400);
  }
  const emails = contacts.map((x) => (x.email ?? '').trim().toLowerCase());
  if (
    emails.some((e) => !EMAIL_RE.test(e)) ||
    new Set(emails).size !== emails.length ||
    contacts.some((x) => typeof x.encryptedShare !== 'string' || !B64_RE.test(x.encryptedShare) || typeof x.shareIv !== 'string' || !B64_RE.test(x.shareIv))
  ) {
    return c.json({ error: COPY.errors.invalidContacts }, 400);
  }

  const ownerId = c.get('ownerId');
  const now = Date.now();
  const rekeyStatements: D1PreparedStatement[] = [];
  if (rekey) {
    const { results: existing } = await c.env.DB.prepare('SELECT id FROM vault_entries WHERE owner_id = ?')
      .bind(ownerId)
      .all<{ id: string }>();
    const given = rekey.entries ?? [];
    const sameSet =
      given.length === existing.length &&
      new Set(given.map((e) => e.id)).size === given.length &&
      existing.every((e) => given.some((g) => g.id === e.id));
    if (
      typeof rekey.wrappedVaultKey !== 'string' ||
      typeof rekey.pbkdf2Salt !== 'string' ||
      !sameSet ||
      given.some((e) => typeof e.ciphertext !== 'string' || !B64_RE.test(e.ciphertext) || typeof e.iv !== 'string' || !B64_RE.test(e.iv))
    ) {
      return c.json({ error: COPY.errors.badRequest }, 400);
    }
    rekeyStatements.push(
      c.env.DB.prepare('UPDATE owners SET wrapped_vault_key = ?, pbkdf2_salt = ? WHERE id = ?').bind(rekey.wrappedVaultKey, rekey.pbkdf2Salt, ownerId),
      ...given.map((e) =>
        c.env.DB.prepare('UPDATE vault_entries SET ciphertext = ?, iv = ?, updated_at = ? WHERE id = ? AND owner_id = ?').bind(e.ciphertext, e.iv, now, e.id, ownerId),
      ),
    );
  }

  const ids = contacts.map(() => crypto.randomUUID());
  await c.env.DB.batch([
    ...rekeyStatements,
    c.env.DB.prepare('DELETE FROM contacts WHERE owner_id = ?').bind(ownerId),
    ...contacts.map((x, i) =>
      c.env.DB.prepare(
        'INSERT INTO contacts (id, owner_id, email, encrypted_share, share_iv, delivery_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ).bind(ids[i], ownerId, emails[i], x.encryptedShare, x.shareIv, 'pending', now),
    ),
    c.env.DB.prepare('UPDATE owners SET threshold_k = ?, updated_at = ? WHERE id = ?').bind(k, now, ownerId),
  ]);

  await Promise.all(emails.map((e) => sendNotice(c.env, c.executionCtx, ownerId, e)));
  return c.json(
    {
      thresholdK: k,
      contacts: contacts.map((_, i) => ({ id: ids[i], email: emails[i], deliveryStatus: 'pending' })),
    },
    201,
  );
});

async function findContact(c: { env: Env; get: (k: 'ownerId') => string; req: { param: (k: string) => string } }) {
  return c.env.DB.prepare('SELECT id, email, encrypted_share, share_iv FROM contacts WHERE id = ? AND owner_id = ?')
    .bind(c.req.param('id'), c.get('ownerId'))
    .first<{ id: string; email: string; encrypted_share: string | null; share_iv: string | null }>();
}

// Re-send: the browser fetches the encrypted share, decrypts it with the in-session Vault_Key and rebuilds the mailto: link.
contactRoutes.post('/api/contacts/:id/resend-share', async (c) => {
  const contact = await findContact(c);
  if (!contact) return c.json({ error: COPY.errors.notFound }, 404);
  return c.json({ encryptedShare: contact.encrypted_share, shareIv: contact.share_iv });
});

// The owner confirms they sent the share from their own email app ("I've sent it").
contactRoutes.post('/api/contacts/:id/mark-sent', async (c) => {
  const res = await c.env.DB.prepare("UPDATE contacts SET delivery_status = 'sent' WHERE id = ? AND owner_id = ?")
    .bind(c.req.param('id'), c.get('ownerId'))
    .run();
  if (!res.meta.changes) return c.json({ error: COPY.errors.notFound }, 404);
  return c.json({ ok: true, deliveryStatus: 'sent' });
});

contactRoutes.delete('/api/contacts/:id', async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM contacts WHERE id = ? AND owner_id = ?')
    .bind(c.req.param('id'), c.get('ownerId'))
    .run();
  if (!res.meta.changes) return c.json({ error: COPY.errors.notFound }, 404);
  return c.json({ ok: true });
});
