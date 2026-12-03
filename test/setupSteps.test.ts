import { describe, expect, it } from 'vitest';
import { currentSetupStep, type SetupInput } from '../src/client/lib/setupSteps';

const done: SetupInput = { hasVaultKey: true, entryCount: 3, thresholdK: 2, intervalDays: 30, intervalConfirmed: true };

describe('currentSetupStep', () => {
  it('returns step 1 until a vault key exists, whatever else is known', () => {
    expect(currentSetupStep({ ...done, hasVaultKey: false })).toBe(1);
    expect(currentSetupStep({ hasVaultKey: false, entryCount: null, thresholdK: null, intervalDays: null, intervalConfirmed: false })).toBe(1);
  });

  it('returns step 2 for an unlocked vault with no entries', () => {
    expect(currentSetupStep({ ...done, entryCount: 0, thresholdK: null, intervalConfirmed: false })).toBe(2);
  });

  it('returns step 3 once there is an entry but no contacts', () => {
    expect(currentSetupStep({ ...done, thresholdK: null, intervalConfirmed: false })).toBe(3);
  });

  it('returns step 4 when contacts are set but the default interval is unconfirmed', () => {
    expect(currentSetupStep({ ...done, intervalConfirmed: false })).toBe(4);
    expect(currentSetupStep({ ...done, intervalDays: null, intervalConfirmed: false })).toBe(4);
  });

  it('counts a non-default interval, or a confirmed default, as step 4 done', () => {
    expect(currentSetupStep({ ...done, intervalDays: 14, intervalConfirmed: false })).toBeNull();
    expect(currentSetupStep(done)).toBeNull();
  });

  it('stays quiet (null) while the vault is locked and the entry count is unknown', () => {
    expect(currentSetupStep({ ...done, entryCount: null })).toBeNull();
    expect(currentSetupStep({ ...done, entryCount: null, thresholdK: null, intervalConfirmed: false })).toBeNull();
  });

  it('moves forward in order as steps are completed', () => {
    const base: SetupInput = { hasVaultKey: false, entryCount: null, thresholdK: null, intervalDays: 30, intervalConfirmed: false };
    const seen = [
      currentSetupStep(base),
      currentSetupStep({ ...base, hasVaultKey: true, entryCount: 0 }),
      currentSetupStep({ ...base, hasVaultKey: true, entryCount: 1 }),
      currentSetupStep({ ...base, hasVaultKey: true, entryCount: 1, thresholdK: 2 }),
      currentSetupStep({ ...base, hasVaultKey: true, entryCount: 1, thresholdK: 2, intervalConfirmed: true }),
    ];
    expect(seen).toEqual([1, 2, 3, 4, null]);
  });
});
