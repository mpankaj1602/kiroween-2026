import { describe, expect, it } from 'vitest';
import { COPY, GHOST } from '../src/client/copy';

type Side = 'owner' | 'release' | 'shared';

// Every key in COPY.errors must be classified here. Adding a key without a side fails the first test.
const SIDES: Record<keyof typeof COPY.errors, Side> = {
  unauthorized: 'owner',
  sessionInvalid: 'owner',
  magicLinkExpired: 'owner',
  invalidEmail: 'owner',
  wrongPassphrase: 'owner',
  plaintextShareRejected: 'owner',
  demoModeBlocked: 'owner',
  checkinLinkExpired: 'owner',
  alreadyReleased: 'owner', // serious on purpose: no joke
  invalidInterval: 'owner',
  invalidContacts: 'owner',
  notFound: 'owner',
  badRequest: 'owner',
  pingTokenUnknown: 'owner',
  entryUnreadable: 'owner',
  copyFailed: 'owner',
  bucketFull: 'owner',
  aiTooLarge: 'owner',
  serverError: 'shared',
  network: 'shared',
  decryptionFailed: 'shared',
  shareInvalid: 'release',
  vaultNotReleased: 'release',
  releaseLinkInvalid: 'release',
};

const JOKE_WORDS = [GHOST, 'ghost', 'haunt', 'spook', 'mist', 'seance', 's\u00e9ance', 'halloween'];

const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter(Boolean);
const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];

describe('COPY.errors classification', () => {
  it('classifies every key and nothing else', () => {
    expect(Object.keys(SIDES).sort()).toEqual(Object.keys(COPY.errors).sort());
  });

  it('has a calm twin in releaseErrors for each shared key, and only for them', () => {
    const shared = keys(SIDES).filter((k) => SIDES[k] === 'shared').sort();
    expect(Object.keys(COPY.releaseErrors).sort()).toEqual(shared);
  });
});

describe('release-side error text is calm', () => {
  const calm = [
    ...keys(SIDES).filter((k) => SIDES[k] === 'release').map((k) => [k, COPY.errors[k]] as const),
    ...keys(COPY.releaseErrors).map((k) => [`releaseErrors.${k}`, COPY.releaseErrors[k]] as const),
  ];

  it.each(calm)('%s has no joke or themed word', (_key, text) => {
    const lower = text.toLowerCase();
    for (const w of JOKE_WORDS) expect(lower, `"${w}" in: ${text}`).not.toContain(w.toLowerCase());
  });

  it.each(calm)('%s says what happened and what to do', (_key, text) => {
    expect(sentences(text).length).toBeGreaterThanOrEqual(2);
  });
});

describe('owner-side error text', () => {
  const owner = keys(SIDES).filter((k) => SIDES[k] !== 'release').map((k) => [k, COPY.errors[k]] as const);

  it.each(owner)('%s has at least two sentences (what happened, then what to do)', (_key, text) => {
    expect(sentences(text).length).toBeGreaterThanOrEqual(2);
  });

  it('keeps the facts a joke must not replace', () => {
    expect(COPY.errors.wrongPassphrase).toContain('cannot be reset');
    expect(COPY.errors.invalidInterval).toMatch(/7, 14, 30, 60 or 90/);
    expect(COPY.errors.bucketFull).toContain('10');
  });

  it('leaves the already-released message serious', () => {
    const lower = COPY.errors.alreadyReleased.toLowerCase();
    for (const w of JOKE_WORDS) expect(lower).not.toContain(w.toLowerCase());
  });
});
