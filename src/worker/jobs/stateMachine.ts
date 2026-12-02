import { COPY } from '../../client/copy';
import { tick } from '../../shared/stateMachine';
import type { CheckInState } from '../../shared/types';
import type { Ctx, Env } from '../env';
import { DEMO_OWNER_EMAIL, rowToState, saveStateStatement } from '../lib/db';
import { generateToken, hashToken } from '../lib/tokens';
import { sendEmail, sendEmailWithRetry } from './emailDispatch';
import { DAY_MS, DEMO_DAY_MS } from '../env';

const HOUR_MS = 3_600_000;

export interface CronOptions {
  /** Process only this owner (used by the demo "advance clock" route). */
  ownerId?: string;
  /** Force msPerDay (demo advance-clock uses 1_000). Defaults to the owner's demo_mode flag. */
  msPerDay?: number;
  /** Base URL for links in emails. Defaults to env.APP_URL. */
  baseUrl?: string;
  /** Await email dispatch (demo route) instead of leaving it to ctx.waitUntil. */
  awaitEmails?: boolean;
  now?: number;
}

export interface CronResult {
  processed: number;
  transitions: { ownerId: string; from: string; to: string }[];
  errors: number;
}

type Row = Parameters<typeof rowToState>[0] & { demo_mode: number; email: string | null; display_name: string | null };

/** Create a single-use check-in link and return its full URL. */
export async function createCheckinLink(env: Env, ownerId: string, lifetimeMs: number, baseUrl: string, now: number): Promise<string> {
  const token = await generateToken();
  await env.DB.prepare('INSERT INTO checkin_links (id, owner_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), ownerId, await hashToken(token), now + lifetimeMs)
    .run();
  return `${baseUrl}/checkin/verify?token=${token}`;
}

/**
 * Check-in link lifetime is interval + 48 h. In demo mode (1 day = 1 s) that would be seconds,
 * too short to click a link in the outbox, so demo links last at least one hour.
 */
function linkLifetimeMs(s: CheckInState, msPerDay: number): number {
  const lifetime = s.intervalDays * msPerDay + 2 * msPerDay;
  return msPerDay === DEMO_DAY_MS ? Math.max(lifetime, HOUR_MS) : lifetime;
}

export async function runCronTick(env: Env, ctx: Ctx, opts: CronOptions = {}): Promise<CronResult> {
  const now = opts.now ?? Date.now();
  const baseUrl = (opts.baseUrl ?? env.APP_URL ?? '').replace(/\/$/, '');
  const result: CronResult = { processed: 0, transitions: [], errors: 0 };

  const query = `SELECT s.*, o.demo_mode, o.email, o.display_name FROM checkin_state s
       JOIN owners o ON o.id = s.owner_id WHERE s.state != 'RELEASED'${opts.ownerId ? ' AND s.owner_id = ?' : ''}`;
  const stmt = opts.ownerId ? env.DB.prepare(query).bind(opts.ownerId) : env.DB.prepare(query);
  const { results } = await stmt.all<Row>();

  for (const row of results) {
    try {
      const before = rowToState(row);
      const msPerDay = opts.msPerDay ?? (row.demo_mode ? DEMO_DAY_MS : DAY_MS);
      const after = tick(before, 'CRON', now, msPerDay);
      result.processed++;

      if (after !== before) await saveStateStatement(env, after).run();

      const to = row.email ?? DEMO_OWNER_EMAIL;
      const tasks: Promise<unknown>[] = [];

      if (after.state !== before.state) {
        result.transitions.push({ ownerId: before.ownerId, from: before.state, to: after.state });
        const link = () => createCheckinLink(env, before.ownerId, linkLifetimeMs(after, msPerDay), baseUrl, now);
        if (after.state === 'OVERDUE') {
          tasks.push(link().then((l) => sendEmail(env, before.ownerId, to, COPY.email.overdueSubject, COPY.email.overdueBody(l), ctx)));
        } else if (after.state === 'FINAL_REMINDER') {
          tasks.push(link().then((l) => sendEmail(env, before.ownerId, to, COPY.email.finalSubject, COPY.email.finalBody(l), ctx)));
        } else if (after.state === 'GRACE' && !row.demo_mode) {
          tasks.push(link().then((l) => sendEmail(env, before.ownerId, to, COPY.email.graceSubject, COPY.email.graceBody(l), ctx)));
        } else if (after.state === 'RELEASED') {
          tasks.push(dispatchRelease(env, ctx, before.ownerId, row.display_name || row.email || 'Someone you know', baseUrl, now));
        }
      } else if (after.state === 'GRACE' && !row.demo_mode && after.graceStartAt !== null) {
        // Daily reminder: send when the hourly run crosses a whole-day boundary since grace began.
        const elapsed = now - after.graceStartAt;
        if (elapsed >= DAY_MS && elapsed % DAY_MS < HOUR_MS) {
          const l = createCheckinLink(env, before.ownerId, linkLifetimeMs(after, msPerDay), baseUrl, now);
          tasks.push(l.then((u) => sendEmail(env, before.ownerId, to, COPY.email.graceSubject, COPY.email.graceBody(u), ctx)));
        }
      }

      if (tasks.length) {
        const all = Promise.all(tasks);
        if (opts.awaitEmails) await all;
        else ctx.waitUntil(all.catch(() => undefined));
      }
    } catch (e) {
      result.errors++;
      await logCronError(env, row.owner_id, e);
    }
  }
  return result;
}

async function logCronError(env: Env, ownerId: string, e: unknown): Promise<void> {
  const message = e instanceof Error ? e.message : String(e);
  try {
    await env.DB.prepare('INSERT INTO cron_errors (id, owner_id, message, created_at) VALUES (?, ?, ?, ?)')
      .bind(crypto.randomUUID(), ownerId, message.slice(0, 500), Date.now())
      .run();
  } catch {
    console.error('cron error (could not log to D1)', ownerId);
  }
}

/** On RELEASED: one single-use release link per contact, with retry and permanent-failure marking. */
export async function dispatchRelease(
  env: Env,
  ctx: Ctx,
  ownerId: string,
  ownerName: string,
  baseUrl: string,
  now: number,
): Promise<void> {
  const { results: contacts } = await env.DB.prepare('SELECT id, email FROM contacts WHERE owner_id = ?')
    .bind(ownerId)
    .all<{ id: string; email: string }>();

  await Promise.all(
    contacts.map(async (contact) => {
      const token = await generateToken();
      const linkId = crypto.randomUUID();
      await env.DB.prepare(
        'INSERT INTO release_links (id, contact_id, token_hash, created_at) VALUES (?, ?, ?, ?)',
      )
        .bind(linkId, contact.id, await hashToken(token), now)
        .run();

      const url = `${baseUrl}/release?token=${token}`;
      const { result, failures } = await sendEmailWithRetry(
        env,
        ownerId,
        contact.email,
        COPY.release.releaseEmailSubject(ownerName),
        COPY.release.releaseEmailBody(ownerName, url),
        ctx,
      );
      const status = result.ok ? 'sent' : failures >= 3 ? 'permanently_failed' : 'failed';
      await env.DB.prepare('UPDATE release_links SET delivery_status = ?, failure_count = ? WHERE id = ?')
        .bind(status, failures, linkId)
        .run();
    }),
  );
}

/** Deletes expired throwaway demo accounts; ON DELETE CASCADE removes everything they own. */
export async function cleanupDemoSessions(env: Env, now = Date.now()): Promise<void> {
  await env.DB.prepare('DELETE FROM owners WHERE id IN (SELECT owner_id FROM demo_sessions WHERE expires_at <= ?)')
    .bind(now)
    .run();
}
