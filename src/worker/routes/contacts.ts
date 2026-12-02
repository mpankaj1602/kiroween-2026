import { Hono } from 'hono';
import { COPY } from '../../client/copy';
import type { AppEnv, Env } from '../env';
import { sendEmail } from '../jobs/emailDispatch';
import { requireAuth } from '../middleware/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const B64_RE = /^[A-Za-z0-9+/]+=*$/;
const SHARE_RE = /^[0-9a-fA-F]{2,2048}$/;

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
 * Email one share. The plaintext share exists in memory for this call only:
 * it is placed in the email and is never written to D1 (demo mode copies the email body
 * to the demo outbox, which exists only on throwaway demo accounts).
 */
async function deliverShare(
  env: Env,
  ctx: ExecutionContext,
  ownerId: string,
  contactId: string,
  to: string,
  shareHex: string,
): Promise<'sent' | 'failed'> {
  const name = await ownerLabel(env, ownerId);
  const result = await sendEmail(
    env,
    ownerId,
    to,
    COPY.release.shareEmailSubject(name),
    COPY.release.shareEmailBody(name, shareHex),
    ctx,
  );
  const status = result.ok ? 'sent' : 'failed';
  await env.DB.prepare('UPDATE contacts SET delivery_status = ? WHERE id = ?').bind(status, contactId).run();
  return status;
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

type NewContact = { email?: string; encryptedShare?: string; shareIv?: string; share?: string };

/** Replaces the owner's contact list (the browser has already rotated the key and re-split it). */
contactRoutes.post('/api/contacts', async (c) => {
  const b = await c.req.json<{ contacts?: NewContact[]; thresholdK?: number }>().catch(() => ({}) as Record<string, never>);
  const contacts = (b as { contacts?: NewContact[] }).contacts;
  const k = (b as { thresholdK?: number }).thresholdK;
  if (!Array.isArray(contacts) || contacts.length < 3 || contacts.length > 5 || !Number.isInteger(k) || (k as number) < 2 || (k as number) > contacts.length) {
    return c.json({ error: COPY.errors.invalidContacts }, 400);
  }
  const emails = contacts.map((x) => (x.email ?? '').trim().toLowerCase());
  if (
    emails.some((e) => !EMAIL_RE.test(e)) ||
    new Set(emails).size !== emails.length ||
    contacts.some(
      (x) =>
        typeof x.encryptedShare !== 'string' ||
        !B64_RE.test(x.encryptedShare) ||
        typeof x.shareIv !== 'string' ||
        !B64_RE.test(x.shareIv) ||
        typeof x.share !== 'string' ||
        !SHARE_RE.test(x.share),
    )
  ) {
    return c.json({ error: COPY.errors.invalidContacts }, 400);
  }

  const ownerId = c.get('ownerId');
  const now = Date.now();
  const ids = contacts.map(() => crypto.randomUUID());
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM contacts WHERE owner_id = ?').bind(ownerId),
    ...contacts.map((x, i) =>
      c.env.DB.prepare(
        'INSERT INTO contacts (id, owner_id, email, encrypted_share, share_iv, delivery_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ).bind(ids[i], ownerId, emails[i], x.encryptedShare, x.shareIv, 'pending', now),
    ),
    c.env.DB.prepare('UPDATE owners SET threshold_k = ?, updated_at = ? WHERE id = ?').bind(k, now, ownerId),
  ]);

  const statuses = await Promise.all(
    contacts.map((x, i) => deliverShare(c.env, c.executionCtx, ownerId, ids[i], emails[i], x.share as string)),
  );
  return c.json(
    {
      thresholdK: k,
      contacts: contacts.map((_, i) => ({ id: ids[i], email: emails[i], deliveryStatus: statuses[i] })),
    },
    201,
  );
});

async function findContact(c: { env: Env; get: (k: 'ownerId') => string; req: { param: (k: string) => string } }) {
  return c.env.DB.prepare('SELECT id, email, encrypted_share, share_iv FROM contacts WHERE id = ? AND owner_id = ?')
    .bind(c.req.param('id'), c.get('ownerId'))
    .first<{ id: string; email: string; encrypted_share: string | null; share_iv: string | null }>();
}

// Step 1 of a re-send: the browser fetches the encrypted share, decrypts it with the in-session Vault_Key.
contactRoutes.post('/api/contacts/:id/resend-share', async (c) => {
  const contact = await findContact(c);
  if (!contact) return c.json({ error: COPY.errors.notFound }, 404);
  return c.json({ encryptedShare: contact.encrypted_share, shareIv: contact.share_iv });
});

// Step 2: the browser posts the plaintext share once; it is emailed and not stored.
contactRoutes.post('/api/contacts/:id/deliver-share', async (c) => {
  const { share } = await c.req.json<{ share?: string }>().catch(() => ({}) as { share?: string });
  if (typeof share !== 'string' || !SHARE_RE.test(share)) return c.json({ error: COPY.errors.shareInvalid }, 400);
  const contact = await findContact(c);
  if (!contact) return c.json({ error: COPY.errors.notFound }, 404);
  const status = await deliverShare(c.env, c.executionCtx, c.get('ownerId'), contact.id, contact.email, share);
  if (status === 'failed') return c.json({ error: COPY.errors.shareDeliveryFailed, deliveryStatus: status }, 502);
  return c.json({ ok: true, deliveryStatus: status });
});

contactRoutes.delete('/api/contacts/:id', async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM contacts WHERE id = ? AND owner_id = ?')
    .bind(c.req.param('id'), c.get('ownerId'))
    .run();
  if (!res.meta.changes) return c.json({ error: COPY.errors.notFound }, 404);
  return c.json({ ok: true });
});
