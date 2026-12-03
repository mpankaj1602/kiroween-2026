import { describe, expect, it } from 'vitest';
import { validateCalavera as vCal, validateDrill as vDrill } from '../src/shared/aiValidate';

// Unwrap to value-or-null for the shape assertions; reason codes are checked separately below.
const validateCalavera = (x: unknown) => {
  const r = vCal(x);
  return r.ok ? r.value : null;
};
const validateDrill = (x: unknown) => {
  const r = vDrill(x);
  return r.ok ? r.value : null;
};
const reasonOf = (r: { ok: boolean; reason?: string }) => (r.ok ? 'ok' : r.reason);
import { closingLine, gapHref, mergeGaps } from '../src/client/lib/drill';
import { selectProvider } from '../src/worker/lib/aiProvider';
import type { Env } from '../src/worker/env';

const line = (n: number) => 'x'.repeat(n);
const story = { day1: 'a', day3: 'b', day7: 'c', day30: 'd' };

describe('validateCalavera', () => {
  it('accepts 4 and 6 lines, rejects 3 and 7', () => {
    expect(validateCalavera({ lines: ['a', 'b', 'c', 'd'] })).toEqual({ lines: ['a', 'b', 'c', 'd'] });
    expect(validateCalavera({ lines: Array(6).fill('a') })).not.toBeNull();
    expect(validateCalavera({ lines: ['a', 'b', 'c'] })).toBeNull();
    expect(validateCalavera({ lines: Array(7).fill('a') })).toBeNull();
  });
  it('enforces 120 characters per line, counting code points', () => {
    expect(validateCalavera({ lines: [line(120), 'b', 'c', 'd'] })).not.toBeNull();
    expect(validateCalavera({ lines: [line(121), 'b', 'c', 'd'] })).toBeNull();
    expect(validateCalavera({ lines: ['\u{1F47B}'.repeat(120), 'b', 'c', 'd'] })).not.toBeNull();
  });
  it('drops blank lines before counting, and flattens control characters', () => {
    expect(validateCalavera({ lines: ['a', '', '  ', 'b', 'c'] })).toBeNull();
    expect(validateCalavera({ lines: ['a\nb', 'c\u0000', 'd', 'e'] })).toEqual({ lines: ['a b', 'c', 'd', 'e'] });
  });
  it('rejects non-objects, non-string lines and missing keys; drops extra keys', () => {
    for (const bad of [null, 'text', 42, [], {}, { lines: 'a\nb\nc\nd' }, { lines: ['a', 'b', 'c', 4] }]) {
      expect(validateCalavera(bad)).toBeNull();
    }
    expect(validateCalavera({ lines: ['a', 'b', 'c', 'd'], html: '<b>' })).toEqual({ lines: ['a', 'b', 'c', 'd'] });
  });
});

describe('validateDrill', () => {
  it('accepts a minimal valid drill and drops unknown keys', () => {
    const out = validateDrill({ story: { ...story, day2: 'x' }, gaps: [{ entryType: 'account', text: 'Which bank?', href: 'javascript:1' }], extra: 1 });
    expect(out).toEqual({ story, gaps: [{ entryType: 'account', text: 'Which bank?' }] });
  });
  it('requires all four Day sections, each 1–600 characters', () => {
    expect(validateDrill({ story: { day1: 'a', day3: 'b', day7: 'c' }, gaps: [] })).toBeNull();
    expect(validateDrill({ story: { ...story, day30: '' }, gaps: [] })).toBeNull();
    expect(validateDrill({ story: { ...story, day7: line(600) }, gaps: [] })).not.toBeNull();
    expect(validateDrill({ story: { ...story, day7: line(601) }, gaps: [] })).toBeNull();
  });
  it('allows at most 8 gaps, each with a known type and 1–200 characters', () => {
    const gap = { entryType: 'letter', text: 'x' };
    expect(validateDrill({ story, gaps: Array(8).fill(gap) })).not.toBeNull();
    expect(validateDrill({ story, gaps: Array(9).fill(gap) })).toBeNull();
    expect(validateDrill({ story, gaps: [{ entryType: 'bucket', text: 'x' }] })).toBeNull();
    expect(validateDrill({ story, gaps: [{ entryType: 'insurance', text: 'x' }] })).toBeNull();
    expect(validateDrill({ story, gaps: [{ entryType: 'wish', text: line(200) }] })).not.toBeNull();
    expect(validateDrill({ story, gaps: [{ entryType: 'wish', text: line(201) }] })).toBeNull();
    expect(validateDrill({ story, gaps: [{ entryType: 'wish', text: '   ' }] })).toBeNull();
  });
  it('drops gaps that ask for credentials or ID numbers, keeps the rest', () => {
    const asks = [
      'Write down your bank account number and sort code.',
      'Leave the login steps for the banking app.',
      'Note your password manager master password.',
      'Add the PIN for your phone.',
      'Keep the recovery codes somewhere safe.',
      'List your IBAN for the savings account.',
      'Record your passport number.',
    ];
    const keep = 'Name your insurer and how your parents can reach its claims team from abroad.';
    const out = validateDrill({ story, gaps: [...asks.map((text) => ({ entryType: 'account', text })), { entryType: 'contact', text: keep }] });
    expect(out?.gaps).toEqual([{ entryType: 'contact', text: keep }]);
    // Ordinary words that merely contain the letters are not caught.
    expect(validateDrill({ story, gaps: [{ entryType: 'wish', text: 'Say which spinning class friends to invite.' }] })?.gaps).toHaveLength(1);
  });
  it('drops device-access tips (unlocking or getting into a phone, app or device)', () => {
    const asks = [
      'Include a note on how to access the banking app and who can unlock it.',
      'List the savings account name and how to access it in your phone\u2019s banking app.',
      'Write a note for Mum and Dad explaining how to access your online banking.',
      'Say who can get into your laptop.',
      'Leave your phone unlock pattern somewhere safe.',
    ];
    const keep = [
      'Name the bank and how your family can contact its bereavement team.',
      'Explain how your parents can access the bereavement team at your bank.',
      'Add a note on which apps you pay for each month, so they can be cancelled.',
    ];
    const out = validateDrill({ story, gaps: [...asks, ...keep].map((text) => ({ entryType: 'account', text })) });
    expect(out?.gaps.map((g) => g.text)).toEqual(keep);
  });
  it('rejects non-object input', () => {
    for (const bad of [null, undefined, 'json', [], { story }, { gaps: [] }, { story: 'x', gaps: [] }]) {
      expect(validateDrill(bad)).toBeNull();
    }
  });
});

describe('reject reason codes', () => {
  it('names why output was rejected, and never includes output text', () => {
    expect(reasonOf(vCal('not json'))).toBe('shape');
    expect(reasonOf(vCal({ lines: ['a', 'b', 'c'] }))).toBe('line_count');
    expect(reasonOf(vCal({ lines: [line(121), 'b', 'c', 'd'] }))).toBe('line_too_long');
    expect(reasonOf(vDrill({ story: { day1: 'a' }, gaps: [] }))).toBe('shape');
    expect(reasonOf(vDrill({ story: { ...story, day3: line(601) }, gaps: [] }))).toBe('day_too_long');
    expect(reasonOf(vDrill({ story, gaps: Array(9).fill({ entryType: 'wish', text: 'x' }) }))).toBe('too_many_gaps');
    expect(reasonOf(vDrill({ story, gaps: [{ entryType: 'wish', text: line(201) }] }))).toBe('gap_too_long');
    expect(reasonOf(vDrill({ story, gaps: [{ entryType: 'bucket', text: 'x' }] }))).toBe('shape');
    expect(reasonOf(vDrill({ story, gaps: [] }))).toBe('ok');
  });
});

describe('drill helpers', () => {
  it('mergeGaps keeps every AI gap and adds rule gaps only for uncovered types', () => {
    const ai = [
      { entryType: 'account' as const, text: 'Which bank?' },
      { entryType: 'account' as const, text: 'Which insurer?' },
    ];
    const rule = [
      { entryType: 'account' as const, text: 'Only one account' },
      { entryType: 'wish' as const, text: 'No wishes' },
    ];
    expect(mergeGaps(ai, rule)).toEqual([...ai, rule[1]]);
  });
  it('closingLine covers empty, all done, one and many', () => {
    expect(closingLine([])).toMatch(/empty/);
    expect(closingLine([{ text: 'a', done: true }])).toMatch(/did everything/);
    expect(closingLine([{ text: 'Swim', done: false }])).toBe('And you never got to: Swim.');
    expect(closingLine([{ text: 'A', done: false }, { text: 'B', done: false }, { text: 'C', done: false }])).toBe(
      'And you never got to: A, B and C.',
    );
  });
  it('gapHref is built from the entry type only', () => {
    expect(gapHref('contact')).toBe('/vault?new=contact');
  });
});

describe('selectProvider', () => {
  it('returns null when the chosen provider is not configured (local dev)', () => {
    expect(selectProvider({} as Env)).toBeNull();
    expect(selectProvider({ AI_PROVIDER: 'workers-ai' } as Env)).toBeNull();
    expect(selectProvider({ GROQ_API_KEY: 'k' } as Env)?.name).toBe('groq');
    expect(selectProvider({ AI_PROVIDER: 'workers-ai', AI: {} as Ai } as Env)?.name).toBe('workers-ai');
  });
});
