// Shared types. Zero I/O, no browser or Node dependencies.

export type StateMachineState =
  | 'ACTIVE'
  | 'OVERDUE'
  | 'FINAL_REMINDER'
  | 'GRACE'
  | 'RELEASED';

export interface Owner {
  id: string;
  email: string | null;
  displayName: string | null;
  wrappedVaultKey: string | null;
  pbkdf2Salt: string | null;
  iterationCount: number;
  thresholdK: number | null;
  demoMode: boolean;
  disclaimerAcknowledgedAt: number | null;
  /** SHA-256(Ping_Token), hex. lastPingAt lives only on CheckInState. */
  pingTokenHash: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface CheckInState {
  ownerId: string;
  state: StateMachineState;
  intervalDays: number; // 7 | 14 | 30 | 60 | 90
  lastCheckinAt: number; // Unix epoch ms
  overdueAt: number | null;
  finalReminderAt: number | null  finalReminderAt: number | null  finalReminderAt: number | null  finalReminderAt: number | null  finalReminderAt: number | null  finalReminderAt: number | null  fit: number | null;
}

export interface VaultEntry {
  id: string;
  ownerId: string;
  entryType: 'letter' | 'account' | 'wish' | 'contact';
  ciphertext: Uint8Array;
  iv: Uint8Array;
  aiFlag: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Contact {
  id: string;
  ownerId: string;
  email: string;
  encryptedShare: Uint8Array | null;
  shareIv: Uint8Array | null;
  deliveryStatus: 'pending' | 'sent' | 'failed';
}

export interface ReleaseLink {
  id: string;
  contactId: string;
  tokenHash: string;
  createdAt: number;
  usedAt: number | null;
  deliveryStatus: 'pending' | 'sent' | 'failed' | 'permanently_failed';
  failureCount: number;
}
