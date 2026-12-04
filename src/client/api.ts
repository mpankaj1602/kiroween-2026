import { COPY } from './copy';
import type { BUCKET, EstateType } from '../shared/entryTypes';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** JSON fetch helper. Throws ApiError carrying the server's (already user-friendly) error text. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
      headers: init.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(COPY.errors.network, 0);
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    const message = res.status === 401 ? COPY.errors.sessionInvalid : (data.error ?? COPY.errors.serverError);
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export function b64encode(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function b64decode(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export interface CheckinInfo {
  state: 'ACTIVE' | 'OVERDUE' | 'FINAL_REMINDER' | 'GRACE' | 'RELEASED';
  intervalDays: number;
  lastCheckinAt: number;
  lastPingAt: number | null;
  overdueAt: number | null;
  finalReminderAt: number | null;
  graceStartAt: number | null;
  releasedAt: number | null;
  dueAt: number;
  capAt: number;
  /** How many times the owner has checked in (spec 4): `POST /api/checkin` and check-in links, never pings. */
  checkinCount: number;
}

export interface Me {
  ownerId: string;
  email: string | null;
  displayName: string | null;
  demoMode: boolean;
  disclaimerAcknowledgedAt: number | null;
  hasVaultKey: boolean;
  thresholdK: number | null;
  hasPingToken: boolean;
  msPerDay: number;
  checkin: CheckinInfo | null;
}

export interface EntryDto {
  id: string;
  /** An estate type, or 'bucket' for an owner-only "Before I die" item. */
  entryType: EstateType | typeof BUCKET;
  ciphertext: string;
  iv: string;
  aiFlag: boolean;
  createdAt: number;
  updatedAt: number;
}

export type EntryType = EstateType;
/** A vault row known to be an estate entry (the release routes return only these). */
export type EstateEntryDto = EntryDto & { entryType: EstateType };

export interface EntryPlain {
  title: string;
  body: string;
}

export interface ContactDto {
  id: string;
  email: string;
  deliveryStatus: 'pending' | 'sent' | 'failed';
}

export function demoSharesKey(ownerId: string): string {
  return `demo-shares:${ownerId}`;
}
