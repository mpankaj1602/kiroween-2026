export type SetupStep = 1 | 2 | 3 | 4;

/** The check-in interval a new vault starts with. Keeping it counts as a choice only once the owner confirms it. */
export const DEFAULT_INTERVAL_DAYS = 30;

export interface SetupInput {
  /** `me.hasVaultKey` */
  hasVaultKey: boolean;
  /** Entries loaded by the vault editor. `null` while the vault is locked or still loading. */
  entryCount: number | null;
  /** `me.thresholdK`: set once contacts are saved. */
  thresholdK: number | null;
  /** `me.checkin?.intervalDays` */
  intervalDays: number | null;
  /** The owner pressed "Keep 30 days" (browser preference only). */
  intervalConfirmed: boolean;
}

/**
 * The first first-time setup step the owner has not finished: 1 passphrase, 2 first entry, 3 contacts,
 * 4 check-in interval. Returns null when all four are done, and also while the vault is locked (entries unknown),
 * so a returning owner never sees a wrong step.
 */
export function currentSetupStep(i: SetupInput): SetupStep | null {
  if (!i.hasVaultKey) return 1;
  if (i.entryCount === null) return null;
  if (i.entryCount === 0) return 2;
  if (i.thresholdK === null) return 3;
  const intervalChosen = i.intervalConfirmed || (i.intervalDays !== null && i.intervalDays !== DEFAULT_INTERVAL_DAYS);
  if (!intervalChosen) return 4;
  return null;
}
