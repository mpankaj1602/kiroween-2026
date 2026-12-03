// Vault row types. Pure, no I/O.

/** The four estate entry types from spec 1. `bucket` is deliberately not one of them. */
export const ESTATE_TYPES = ['letter', 'account', 'wish', 'contact'] as const;
export type EstateType = (typeof ESTATE_TYPES)[number];

/** "Before I die I want to…" items are vault rows of this type. Owner-only: never released. */
export const BUCKET = 'bucket';
export const BUCKET_MAX = 10;

/** Every value the vault routes accept for `entry_type`. */
export const VAULT_ROW_TYPES: readonly string[] = [...ESTATE_TYPES, BUCKET];

export function isEstateType(s: unknown): s is EstateType {
  return typeof s === 'string' && (ESTATE_TYPES as readonly string[]).includes(s);
}
