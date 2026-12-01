import { split, combine } from 'shamir-secret-sharing';

/**
 * Split a secret key into n shares, any k of which reconstruct it.
 * The audited `shamir-secret-sharing` package works on Uint8Array and is async,
 * so no hex conversion is needed here; use crypto/hex.ts only when a share
 * must be shown or emailed as text.
 */
export async function splitKey(key: Uint8Array, n: number, k: number): Promise<Uint8Array[]> {
  return split(key, n, k);
}

export async function combineShares(shares: Uint8Array[]): Promise<Uint8Array> {
  return combine(shares);
}
