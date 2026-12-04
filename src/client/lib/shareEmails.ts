import { demoSharesKey } from '../api';
import { COPY } from '../copy';

/**
 * The email each keeper got from the owner at setup, rebuilt in this browser for the demo outbox (spec 5). The
 * owner sends these from their own email app, so the server never has them: these helpers only read
 * localStorage and write to the clipboard, and nothing here sends a request.
 */
export interface ShareEmail {
  id: string;
  to: string;
  subject: string;
  body: string;
  share: string;
}

/** The demo shares this browser holds for the owner (written by the demo seed and by a demo re-key), or null. */
export function readDemoShares(ownerId: string, storage: Pick<Storage, 'getItem'> | null = browserStorage()): string[] | null {
  try {
    const raw = storage?.getItem(demoSharesKey(ownerId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 && parsed.every((s) => typeof s === 'string' && s !== '') ? (parsed as string[]) : null;
  } catch {
    return null;
  }
}

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * One email per keeper, in the order the shares were split. Both writers post the contacts in that same order, and
 * the server lists them in it. Any k shares open the vault, so the pairing only affects which address a share is
 * shown under.
 */
export function shareEmails(
  shares: readonly string[],
  contacts: readonly { email: string }[],
  ownerName: string,
  origin: string,
): ShareEmail[] {
  return contacts.flatMap((c, i) => {
    const share = shares[i];
    if (!share) return [];
    return [
      {
        id: `share:${c.email}`,
        to: c.email,
        subject: COPY.contacts.mailSubject(ownerName),
        body: COPY.contacts.mailBody(ownerName, share, `${origin}/release`),
        share,
      },
    ];
  });
}

/** "Copy share": only the share text goes to the clipboard, never the whole email. */
export async function copyShare(share: string, clipboard: Pick<Clipboard, 'writeText'> = navigator.clipboard): Promise<void> {
  await clipboard.writeText(share);
}
