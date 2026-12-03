import { isEstateType } from './entryTypes';

/**
 * Rows a release may expose. An allowlist on the estate types, so `bucket` rows (and any unknown type)
 * never reach a trusted contact. Order and row objects are preserved.
 */
export function releasableRows<T extends { entry_type: string }>(rows: readonly T[]): T[] {
  return rows.filter((r) => isEstateType(r.entry_type));
}
