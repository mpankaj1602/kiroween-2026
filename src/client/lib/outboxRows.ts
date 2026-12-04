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
