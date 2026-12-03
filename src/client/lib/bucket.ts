import { api, b64decode, b64encode, type EntryDto } from '../api';
import { decryptEntry, encryptEntry } from '../crypto/entries';
import { BUCKET } from '../../shared/entryTypes';

/** A decrypted "Before I die I want to…" item. Text and done live inside the ciphertext. */
export interface BucketItem {
  id: string;
  text: string;
  done: boolean;
  aiFlag: boolean;
  createdAt: number;
}

export interface BucketPlain {
  text: string;
  done: boolean;
}

export const BUCKET_TEXT_MAX = 140;

export function isBucketRow(dto: EntryDto): boolean {
  return dto.entryType === BUCKET;
}

/** Decrypt one bucket row. Returns null when it cannot be read (wrong key or damaged). */
export async function decryptBucketRow(dto: EntryDto, key: CryptoKey): Promise<BucketItem | null> {
  try {
    const p = JSON.parse(await decryptEntry(b64decode(dto.ciphertext), b64decode(dto.iv), key)) as Partial<BucketPlain>;
    if (typeof p.text !== 'string') return null;
    return { id: dto.id, text: p.text, done: p.done === true, aiFlag: dto.aiFlag, createdAt: dto.createdAt };
  } catch {
    return null;
  }
}

/** Load and decrypt every bucket row (owner-only, in the browser). Unreadable rows are counted, not shown. */
export async function loadBucketItems(key: CryptoKey): Promise<{ items: BucketItem[]; unreadable: number }> {
  const { entries } = await api<{ entries: EntryDto[] }>('/api/vault/entries');
  const decoded = await Promise.all(entries.filter(isBucketRow).map((dto) => decryptBucketRow(dto, key)));
  const items = decoded.filter((x): x is BucketItem => x !== null);
  return { items, unreadable: decoded.length - items.length };
}

export async function encryptBucket(plain: BucketPlain, key: CryptoKey): Promise<{ ciphertext: string; iv: string }> {
  const enc = await encryptEntry(JSON.stringify({ text: plain.text, done: plain.done }), key);
  return { ciphertext: b64encode(enc.ciphertext), iv: b64encode(enc.iv) };
}

export function daysSince(createdAt: number, now: number = Date.now()): number {
  return Math.max(0, Math.floor((now - createdAt) / 86_400_000));
}
