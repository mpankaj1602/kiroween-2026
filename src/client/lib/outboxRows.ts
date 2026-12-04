import type { CheckinInfo } from '../api';
import { COPY } from '../copy';
import { schedule, type Boundary, type Schedule } from './schedule';

/** One email in the demo outbox, as `/api/demo/outbox` returns it. */
export interface OutboxMessage {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  createdAt: number;
}

/** The address the server uses for a demo owner, who has no email (src/worker/lib/db.ts). */
export const DEMO_OWNER_RECIPIENT = 'demo-owner@last-will.invalid';

/** True when the message went to the owner rather than to a keeper. */
export function isToOwner(recipient: string, ownerEmail: string | null): boolean {
  const r = recipient.trim().toLowerCase();
  return r === DEMO_OWNER_RECIPIENT || (ownerEmail !== null && r === ownerEmail.trim().toLowerCase());
}

export type MessageKind = 'notice' | 'reminder' | 'final' | 'grace' | 'release' | 'other';

/** Does `subject` match a subject template that takes a name, whatever the name is? */
function matchesTemplate(subject: string, template: (name: string) => string): boolean {
  const [pre, post] = template('\u0000').split('\u0000');
  return subject.length > pre.length + post.length && subject.startsWith(pre) && subject.endsWith(post);
}

/** What kind of email this is, from its subject. The server builds every subject from `COPY`. */
export function messageKind(subject: string): MessageKind {
  if (subject === COPY.email.overdueSubject) return 'reminder';
  if (subject === COPY.email.finalSubject) return 'final';
  if (subject === COPY.email.graceSubject) return 'grace';
  if (matchesTemplate(subject, COPY.release.releaseEmailSubject)) return 'release';
  if (matchesTemplate(subject, COPY.contacts.noticeSubject)) return 'notice';
  return 'other';
}

/**
 * The release portal path in a release email. Only `/release?token=…` is taken, and it is opened on the current
 * origin whatever host the email names (APP_URL points at the live site even in local dev). Anything else gives
 * null.
 */
export function releasePathFrom(body: string): string | null {
  const m = body.match(/\/release\?token=[A-Za-z0-9_-]+/);
  return m ? m[0] : null;
}

/** A piece of an email body: plain text, or a release link to open on this origin. */
export interface BodyPart {
  text: string;
  href?: string;
}

/** A release URL with its host, or a bare `/release?token=…` path that starts a word. */
const RELEASE_URL = /(?:https?:\/\/[^\s/]+|(?<![^\s(]))\/release\?token=[A-Za-z0-9_-]+/g;

/**
 * Split an email body so each release URL can be a real link (spec 5). The link text stays as the email wrote it;
 * the `href` is the path on this origin, from `releasePathFrom`. Every other part is plain text, never HTML.
 */
export function releaseLinkParts(body: string): BodyPart[] {
  const parts: BodyPart[] = [];
  let last = 0;
  for (const m of body.matchAll(RELEASE_URL)) {
    const at = m.index ?? 0;
    if (at > last) parts.push({ text: body.slice(last, at) });
    parts.push({ text: m[0], href: releasePathFrom(m[0]) ?? undefined });
    last = at + m[0].length;
  }
  if (last < body.length) parts.push({ text: body.slice(last) });
  return parts;
}

/** The notice and the release email go to every keeper at once: one batch per kind. */
function isKeeperBatch(m: OutboxMessage, ownerEmail: string | null): boolean {
  const kind = messageKind(m.subject);
  return (kind === 'notice' || kind === 'release') && !isToOwner(m.recipient, ownerEmail);
}

/** Show each keeper batch once (its newest copy), keeping newest-first order. The full outbox lists every copy. */
export function collapseBatches(messages: OutboxMessage[], ownerEmail: string | null): OutboxMessage[] {
  const seen = new Set<MessageKind>();
  return messages.filter((m) => {
    if (!isKeeperBatch(m, ownerEmail)) return true;
    const kind = messageKind(m.subject);
    if (seen.has(kind)) return false;
    seen.add(kind);
    return true;
  });
}

/** "To you", "To keeper-one@…", or "To 3 keepers" for a batch that went to several keepers. */
export function recipientLabel(m: OutboxMessage, all: OutboxMessage[], ownerEmail: string | null, keepers: number): string {
  if (isToOwner(m.recipient, ownerEmail)) return COPY.outbox.toYou;
  if (isKeeperBatch(m, ownerEmail)) {
    const kind = messageKind(m.subject);
    const copies = all.filter((x) => isKeeperBatch(x, ownerEmail) && messageKind(x.subject) === kind).length;
    if (copies > 1) return COPY.home.toKeepers(Math.max(keepers, copies));
  }
  return COPY.outbox.toKeeper(m.recipient);
}

const SUBJECT_TO_YOU: Record<'due' | 'final' | 'grace', string> = {
  due: COPY.email.overdueSubject,
  final: COPY.email.finalSubject,
  grace: COPY.email.graceSubject,
};

/**
 * "Next, only if nobody checks in": the emails still to come, in order, with when and to whom.
 * Taken from the schedule only; nothing is predicted beyond what the state machine does.
 */
export function upcomingLines(s: Schedule, when: (b: Boundary) => string, keepers: number, ownerName: string): string[] {
  return s.boundaries
    .filter((b) => !b.recorded)
    .map((b) =>
      b.kind === 'release'
        ? COPY.home.nextToKeepers(when(b), keepers, COPY.release.releaseEmailSubject(ownerName))
        : COPY.home.nextToYou(when(b), SUBJECT_TO_YOU[b.kind]),
    );
}

type DayInput = Pick<
  CheckinInfo,
  'lastCheckinAt' | 'dueAt' | 'intervalDays' | 'overdueAt' | 'finalReminderAt' | 'graceStartAt' | 'releasedAt'
>;

/**
 * The day chip of an outbox row. The keeper notice is "Setup". Mail from before the last check-in is "Earlier".
 * Escalation mail uses its nominal day (7, 9, 11, 18 in the demo), so it matches the status line.
 */
export function dayLabel(m: Pick<OutboxMessage, 'subject' | 'createdAt'>, c: DayInput, msPerDay: number): string {
  const kind = messageKind(m.subject);
  if (kind === 'notice') return COPY.outbox.setupLabel;
  if (m.createdAt < c.lastCheckinAt) return COPY.outbox.earlierLabel;
  const s = schedule(c, msPerDay);
  const nominal: Partial<Record<MessageKind, number>> = { reminder: s.due.day, final: s.final.day, grace: s.grace.day, release: s.release.day };
  const day = nominal[kind] ?? Math.floor((m.createdAt - c.lastCheckinAt) / msPerDay);
  return COPY.outbox.dayLabel(Math.round(day));
}
