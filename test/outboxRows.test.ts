import { describe, expect, it } from 'vitest';
import type { CheckinInfo } from '../src/client/api';
import { COPY } from '../src/client/copy';
import { dayLabel, isToOwner, messageKind } from '../src/client/lib/outboxRows';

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

describe('isToOwner', () => {
  it('knows the demo owner address and a real owner email', () => {
    expect(isToOwner('demo-owner@last-will.invalid', null)).toBe(true);
    expect(isToOwner('Sam@Example.com', 'sam@example.com')).toBe(true);
    expect(isToOwner('keeper-one@demo.invalid', null)).toBe(false);
  });
});
