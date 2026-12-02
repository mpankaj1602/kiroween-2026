import type { Env } from '../env';

export interface DeliveryResult {
  ok: boolean;
  /** 'outbox' for demo mode, 'resend' for live delivery. */
  channel: 'outbox' | 'resend';
  status?: number;
  error?: string;
}

const DEFAULT_FROM = 'Last Will.exe <onboarding@resend.dev>';

/**
 * Send an email on behalf of an owner.
 * - Demo mode (owners.demo_mode = 1): write to demo_outbox. Works with no Resend key.
 * - Live mode: POST to Resend using env.RESEND_API_KEY (never logged).
 * The work is registered with ctx.waitUntil() so the isolate stays alive; the returned
 * promise lets callers update delivery_status fields when they care about the result.
 */
export function sendEmail(
  env: Env,
  ownerId: string,
  to: string,
  subject: string,
  body: string,
  ctx: ExecutionContext,
): Promise<DeliveryResult> {
  const work = deliver(env, ownerId, to, subject, body);
  ctx.waitUntil(work.catch(() => undefined));
  return work;
}

async function deliver(env: Env, ownerId: string, to: string, subject: string, body: string): Promise<DeliveryResult> {
  const owner = await env.DB.prepare('SELECT demo_mode FROM owners WHERE id = ?').bind(ownerId).first<{ demo_mode: number }>();

  if (owner?.demo_mode === 1) {
    await env.DB.prepare(
      'INSERT INTO demo_outbox (id, owner_id, recipient, subject, body, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(crypto.randomUUID(), ownerId, to, subject, body, Date.now())
      .run();
    return { ok: true, channel: 'outbox' };
  }

  if (!env.RESEND_API_KEY) {
    return { ok: false, channel: 'resend', error: 'RESEND_API_KEY is not configured' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.RESEND_FROM ?? DEFAULT_FROM, to: [to], subject, text: body }),
    });
    return { ok: res.ok, channel: 'resend', status: res.status };
  } catch (e) {
    return { ok: false, channel: 'resend', error: e instanceof Error ? e.message : 'network error' };
  }
}

/**
 * Up to 3 attempts with exponential back-off between them (1 s, then 2 s; a 4 s wait would
 * follow a third failure but nothing is left to retry). `failures` is the number of non-2xx
 * results; 3 means the notification is permanently failed. Demo mode never fails.
 */
export async function sendEmailWithRetry(
  env: Env,
  ownerId: string,
  to: string,
  subject: string,
  body: string,
  ctx: ExecutionContext,
  delaysMs: number[] = [1000, 2000],
): Promise<{ result: DeliveryResult; failures: number }> {
  let failures = 0;
  let result = await sendEmail(env, ownerId, to, subject, body, ctx);
  while (!result.ok) {
    failures++;
    if (failures > delaysMs.length) break;
    await new Promise((r) => setTimeout(r, delaysMs[failures - 1]));
    result = await sendEmail(env, ownerId, to, subject, body, ctx);
  }
  return { result, failures };
}
