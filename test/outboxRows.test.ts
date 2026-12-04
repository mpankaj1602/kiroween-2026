import { describe, expect, it } from 'vitest';
import type { CheckinInfo } from '../src/client/api';
import { COPY } from '../src/client/copy';
import { collapseBatches, dayLabel, isToOwner, messageKind, recipientLabel, releaseLinkParts, releasePathFrom, upcomingLines } from '../src/client/lib/outboxRows';
import { schedule } from '../src/client/lib/schedule';

const MS = 1000;
const T0 = 1_800_000_000_000;
const demo: CheckinInfo = {
  state: 'GRACE',
  intervalDays: 7,
  lastCheckinAt: T0,
  lastPingAt: null,
  overdueAt: T0 + 8200,
  finalReminderAt: T0 + 10_400,
  graceStartAt: T0 + 12_600,
  releasedAt: null,
  dueAt: T0 + 7 * MS,
  capAt: T0 + 21 * MS,
  checkinCount: 0,
};

describe('messageKind', () => {
  it('recognises every subject the server sends', () => {
    expect(messageKind(COPY.email.overdueSubject)).toBe('reminder');
    expect(messageKind(COPY.email.finalSubject)).toBe('final');
    expect(messageKind(COPY.email.graceSubject)).toBe('grace');
    expect(messageKind(COPY.release.releaseEmailSubject('Alex'))).toBe('release');
    expect(messageKind(COPY.contacts.noticeSubject('Alex'))).toBe('notice');
    expect(messageKind(COPY.email.intervalSubject)).toBe('other');
    expect(messageKind('Something else')).toBe('other');
  });
});

describe('dayLabel', () => {
  it('labels the keeper notice Setup and mail from an older cycle Earlier', () => {
    expect(dayLabel({ subject: COPY.contacts.noticeSubject('Alex'), createdAt: T0 - 5000 }, demo, MS)).toBe('Setup');
    expect(dayLabel({ subject: COPY.email.overdueSubject, createdAt: T0 - 5000 }, demo, MS)).toBe('Earlier');
  });

  it('uses the nominal day for escalation mail even when the tick was late', () => {
    expect(dayLabel({ subject: COPY.email.overdueSubject, createdAt: T0 + 8200 }, demo, MS)).toBe('Day 7');
    expect(dayLabel({ subject: COPY.email.finalSubject, createdAt: T0 + 10_400 }, demo, MS)).toBe('Day 9');
    expect(dayLabel({ subject: COPY.email.graceSubject, createdAt: T0 + 12_600 }, demo, MS)).toBe('Day 11');
    expect(dayLabel({ subject: COPY.release.releaseEmailSubject('Alex'), createdAt: T0 + 20_000 }, demo, MS)).toBe('Day 18');
  });
});

describe('upcomingLines', () => {
  it('lists only the emails not sent yet, with day and recipient', () => {
    const s = schedule(demo, MS);
    const lines = upcomingLines(s, (b) => `Day ${Math.round(b.day)}`, 3, 'Alex');
    expect(lines).toEqual(['Day 18, to all 3 keepers: \u201cThe vault of Alex has been released\u201d.']);
    const fresh = schedule({ ...demo, overdueAt: null, finalReminderAt: null, graceStartAt: null }, MS);
    expect(upcomingLines(fresh, (b) => `Day ${Math.round(b.day)}`, 3, 'Alex')).toEqual([
      'Day 7, to you: \u201cTime to check in\u201d.',
      'Day 9, to you: \u201cFinal reminder: please check in\u201d.',
      'Day 11, to you: \u201cYour vault will be released soon\u201d.',
      'Day 18, to all 3 keepers: \u201cThe vault of Alex has been released\u201d.',
    ]);
  });
});

describe('collapseBatches and recipientLabel', () => {
  const notice = (n: number) => ({ id: `n${n}`, recipient: `keeper-${n}@demo.invalid`, subject: COPY.contacts.noticeSubject('Alex'), body: '', createdAt: T0 - 9000 + n });
  const reminder = { id: 'r', recipient: 'demo-owner@last-will.invalid', subject: COPY.email.overdueSubject, body: '', createdAt: T0 + 8200 };
  const all = [reminder, notice(3), notice(2), notice(1)];

  it('shows a batch sent to every keeper once, keeping newest-first order', () => {
    expect(collapseBatches(all, null).map((m) => m.id)).toEqual(['r', 'n3']);
  });

  it('labels a batch "To 3 keepers", owner mail "To you", and a single keeper mail by address', () => {
    expect(recipientLabel(notice(3), all, null, 3)).toBe('To 3 keepers');
    expect(recipientLabel(reminder, all, null, 3)).toBe('To you');
    expect(recipientLabel(notice(1), [notice(1)], null, 3)).toBe('To keeper-1@demo.invalid');
  });
});

describe('releasePathFrom', () => {
  it('takes only the release path, whatever the host', () => {
    const body = COPY.release.releaseEmailBody('Alex', 'https://last-will-exe.lastwill-exe.workers.dev/release?token=abc_DEF-123');
    expect(releasePathFrom(body)).toBe('/release?token=abc_DEF-123');
    expect(releasePathFrom('Check in with https://example.com/checkin/verify?token=x')).toBeNull();
    expect(releasePathFrom('/release?token=<script>')).toBeNull();
  });
});

describe('releaseLinkParts', () => {
  const join = (parts: { text: string }[]) => parts.map((p) => p.text).join('');
  it('makes the release URL in a release email a link to this origin, and keeps the rest as text', () => {
    const url = 'https://last-will-exe.lastwill-exe.workers.dev/release?token=abc_DEF-123';
    const body = COPY.release.releaseEmailBody('Alex', url);
    const parts = releaseLinkParts(body);
    expect(join(parts)).toBe(body);
    const links = parts.filter((p) => p.href);
    expect(links).toEqual([{ text: url, href: '/release?token=abc_DEF-123' }]);
  });
  it('links a bare release path at the start of a word', () => {
    expect(releaseLinkParts('Open /release?token=t1 now')).toEqual([
      { text: 'Open ' },
      { text: '/release?token=t1', href: '/release?token=t1' },
      { text: ' now' },
    ]);
  });
  it('leaves every other URL as plain text', () => {
    const body = 'Check in: https://example.com/checkin/verify?token=x and https://example.com/other/release?token=y.';
    const parts = releaseLinkParts(body);
    expect(parts.filter((p) => p.href)).toEqual([]);
    expect(join(parts)).toBe(body);
  });
  it('returns the body as one text part when there is no link', () => {
    expect(releaseLinkParts('Nothing here.')).toEqual([{ text: 'Nothing here.' }]);
    expect(releaseLinkParts('')).toEqual([]);
  });
});

describe('isToOwner', () => {
  it('knows the demo owner address and a real owner email', () => {
    expect(isToOwner('demo-owner@last-will.invalid', null)).toBe(true);
    expect(isToOwner('Sam@Example.com', 'sam@example.com')).toBe(true);
    expect(isToOwner('keeper-one@demo.invalid', null)).toBe(false);
  });
});
