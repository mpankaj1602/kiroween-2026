import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Guards the public-text rules in .kiro/steering/ux-tone.md:
// no em or en dashes, and no mention of judges.
const FILES = ['src/client/copy.ts', 'DISCLAIMER.md', 'README.md', 'docs/kiro-usage.md'];

const DASH = /[\u2013\u2014]|\\u201[34]/i; // literal characters, or the escapes inside a string literal
const JUDGE = /\bjudges?\b/i;

function lines(file: string): string[] {
  return readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').split('\n');
}

function offenders(file: string, pattern: RegExp): string[] {
  return lines(file)
    .map((text, i) => ({ n: i + 1, text }))
    .filter(({ text }) => pattern.test(text))
    .map(({ n, text }) => `${file}:${n}: ${text.trim().slice(0, 100)}`);
}

describe('public text style', () => {
  for (const file of FILES) {
    it(`${file} has no em or en dashes`, () => {
      expect(offenders(file, DASH)).toEqual([]);
    });
    it(`${file} never mentions judges`, () => {
      expect(offenders(file, JUDGE)).toEqual([]);
    });
  }

  it('the patterns catch what they should', () => {
    expect(DASH.test('a \u2014 b')).toBe(true);
    expect(DASH.test('4\u20136')).toBe(true);
    expect(DASH.test('a \\u2014 b')).toBe(true);
    expect(DASH.test('a - b, a hyphen is fine')).toBe(false);
    expect(JUDGE.test('Welcome, judge.')).toBe(true);
    expect(JUDGE.test('For Judges')).toBe(true);
    expect(JUDGE.test('No judgement from the ghost.')).toBe(false);
  });
});
