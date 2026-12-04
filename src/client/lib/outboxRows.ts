import type { CheckinInfo } from '../api';
import { COPY } from '../copy';
import { schedule } from './schedule';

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
