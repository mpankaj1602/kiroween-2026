import { describe, expect, it } from 'vitest';
import { drillPrompt } from '../src/worker/lib/aiPrompts';
import type { AiEntry } from '../src/shared/aiTypes';

const entries: AiEntry[] = [
  { id: 'e1', entryType: 'account', title: 'Bank', body: 'My current account is with Fenwick Mutual.' },
];

describe('Death Drill prompt (spec 5)', () => {
  const call = drillPrompt('Alex', entries, []);

  it('tells the AI never to name a real company, bank or insurer the entries do not name', () => {
    expect(call.system).toContain(
      'Never name a real company, bank or insurer that the entries do not name: write "your bank" or "the insurer" instead.',
    );
  });

  it('keeps that rule in the system prompt, and the entries only in the DATA block', () => {
    expect(call.system).not.toContain('Fenwick Mutual');
    expect(call.user.startsWith('DATA:\n')).toBe(true);
    expect(call.user).toContain('Fenwick Mutual');
    expect(call.user).not.toContain('Never name a real company');
  });
});
