# Design Document

## Overview

Last Will.exe is a browser-encrypted digital-legacy dead man's switch. The application is a single Cloudflare Worker that serves both a Hono JSON API and a React + Vite single-page application. All cryptographic operations — key generation, entry encryption, Shamir splitting, passphrase-based key-wrapping — execute entirely in the owner's browser. The server stores only ciphertext, a wrapped vault key, and AES-GCM-encrypted share blobs. It never sees plaintext entries, the vault key, or raw Shamir shares. Shares reach contacts only through the owner's own email app (a `mailto:` link built in the browser); the Worker and Resend never receive a plaintext share.

The design covers six coupled slices: authentication, vault management, trusted contacts and secret sharing, check-in scheduling, vault release, and demo / judge mode.

---

## Architecture

### Deployment topology

```
Browser (Owner / Contact)
  │
  │  HTTPS
  ▼
Cloudflare Worker  (src/worker/index.ts)
  ├─ Hono router  — REST API  (/api/*)
  ├─ Static asset handler  — serves Vite build  (/* )
  ├─ scheduled() handler  — Cron-driven state machine ticks
  └─ D1 binding  — SQLite via Cloudflare D1
        ├─ owners
        ├─ magic_links
        ├─ sessions
        ├─ vault_entries
        ├─ contacts
        ├─ checkin_state
        ├─ checkin_links
        ├─ release_links
        ├─ demo_outbox
        └─ demo_sessions

External
  ├─ Resend (email delivery)  — called only from Worker
  └─ LLM API (Groq / CF Workers AI)  — AI executor (out of scope for this spec)
```

### Request lifecycle (authenticated API call)

1. Browser sends request with an HttpOnly, Secure, SameSite=Strict session cookie set by the Worker on successful magic-link verification. The browser never accesses this cookie via JavaScript.
2. Hono auth middleware (`src/worker/middleware/auth.ts`) looks up `sessions` table, verifies token, attaches `owner_id` to context.
3. Route handler executes business logic, queries D1, returns JSON.
4. Cryptographic work happens before the request (encrypt in browser) or after the response (decrypt in browser).

### Cron lifecycle

Cloudflare Cron fires the `scheduled()` handler on the configured schedule (every hour in production). The handler iterates over all owners not in RELEASED state, evaluates the state machine transition rules, fires email side effects via Resend, and writes updated state to D1. Total CPU target is under 10 ms per invocation (D1 reads are batched; all email sends — whether triggered from the `scheduled()` handler or from a request handler (e.g. magic-link send, share delivery, check-in confirmation) — are wrapped in `ctx.waitUntil()`. This ensures the Worker runtime keeps the isolate alive until the Resend HTTP call completes, preventing dropped emails on early isolate termination.

---

## Components and Interfaces

### Worker (src/worker/)

| Module | Responsibility |
|---|---|
| `index.ts` | Entry point; wires Hono app and `scheduled()` handler |
| `middleware/auth.ts` | Session cookie validation; reads the HttpOnly session cookie, looks up `sessions` table, verifies token hash, attaches `ownerId` to Hono context |
| `routes/auth.ts` | `POST /api/auth/request-link`, `GET /api/auth/verify` |
| `routes/vault.ts` | CRUD for vault entries (ciphertext in, ciphertext out) |
| `routes/contacts.ts` | Contact management. `POST /api/contacts` accepts encrypted shares only (and rejects any plaintext `share`), optionally applies an atomic `rekey` block, and emails each contact a notice with no share. `POST /api/contacts/:id/resend-share` returns the encrypted share for the browser to decrypt. `POST /api/contacts/:id/mark-sent` records the owner's "I've sent it" tick. There is no deliver-share route. |
| `routes/checkin.ts` | `POST /api/checkin` (button), `GET /api/checkin/verify` (link token) |
| `routes/release.ts` | Release portal validation; ciphertext retrieval |
| `routes/demo.ts` | `POST /api/demo/create`, `POST /api/demo/advance-clock`. `POST /api/demo/advance-clock` calls `tick()` for the requesting owner immediately with `msPerDay = 1_000`, persists the new state, and dispatches any resulting emails to the demo outbox — all within the request handler using `ctx.waitUntil()`. It does not wait for the hourly Cron. |
| `routes/settings.ts` | Interval config, passphrase-wrapped key storage |
| `jobs/stateMachine.ts` | Pure state-transition logic called by `scheduled()` |
| `routes/ping.ts` | `POST /api/ping/:token` (session-free); rate-limit: ignore pings within `msPerDay / 24` ms of the last ping (1 hour live; scales with Demo_Mode); records `lastPingAt`; handles rotation and revocation |
| `lib/tokens.ts` | Cryptographically random token generation + SHA-256 hashing |

### Client (src/client/)

| Module | Responsibility |
|---|---|
| `crypto/vaultKey.ts` | `generateVaultKey`, `wrapVaultKey`, `unwrapVaultKey` (Web Crypto) |
| `crypto/entries.ts` | `encryptEntry`, `decryptEntry` (AES-GCM) |
| `crypto/shares.ts` | `splitKey`, `combineShares` (wraps `shamir-secret-sharing`) |
| `crypto/hex.ts` | `toHex`, `fromHex` (pure encode/decode utilities) |
| `copy.ts` | All user-facing strings: page headings, button labels, empty-state messages, error messages (each including what happened and what to do next), input warning text, demo/judge banners, disclaimer footer summary. No string literals for user-facing text appear in components or hooks; they import from this module instead. |
| `components/VaultEditor.tsx` | Entry list, add/edit/delete, AI flag toggle |
| `components/InputWarning.tsx` | Pattern matcher + inline warning display. Warning text sourced from `copy.ts`. |
| `components/ContactSetup.tsx` | Contact form, threshold picker, share generation, per-contact "Send with my email app" (`mailto:`), Copy, and "I've sent it" tick. Demo owners keep plaintext shares in localStorage under the demo owner id. |
| `components/CheckInBanner.tsx` | Check-in due date, "Check In Now" button |
| `components/CheckIn/PingPanel.tsx` | Proof-of-life ping URL display (session-only, never re-fetched), last ping time, cap-date message, copy button, demo "Simulate ping" button; all strings from `copy.ts` |
| `components/Release/ShareCollector.tsx` | Coordinator UI: collect k shares, reconstruct, decrypt |
| `components/Demo/Outbox.tsx` | In-app email outbox for demo mode |
| `components/Demo/AdvanceClock.tsx` | Manual Cron trigger button, plus a "Start the clock" / "Pause the clock" toggle. The clock is paused on mount; only after the presenter presses "Start the clock" does a client-side `setInterval` call `POST /api/demo/advance-clock` every 2 seconds. The interval is cleared on pause and on unmount. (Corrected by spec 2 change 14.8: it used to start on mount, which released a judge's vault while they read the disclaimer.) |
| `components/Disclaimer.tsx` | Full disclaimer modal (first session) + persistent footer |
| `hooks/useVaultKey.ts` | Session-scoped Vault_Key state; passphrase prompt on mount. Error messages sourced from `copy.ts`. |

### Shared (src/shared/)

| Module | Contents |
|---|---|
| `types.ts` | Shared TypeScript interfaces: `Owner`, `VaultEntry`, `Contact`, `CheckInState`, `StateMachineState` enum |
| `patterns.ts` | Six pattern-matching regexes for sensitive-data detection (client-side only; the server never receives plaintext, so server-side validation is not applicable) |
| `stateMachine.ts` | **Pure** state-transition function `tick(state, event, now, msPerDay)` (no I/O); imported by worker job and by test suite. `msPerDay` is `86_400_000` in production and `1_000` in demo mode (1 second represents one day). The Cron job passes the value derived from the owner's `demo_mode` flag. Property tests pass arbitrary positive values to exercise the arithmetic independently of wall-clock time. Event union: `'CRON' | 'CHECKIN' | 'PING'`. PING event behaviour: in ACTIVE, records `lastPingAt` and recalculates due date using `max(lastCheckinAt, min(lastPingAt, lastCheckinAt + 2 × interval)) + interval` without changing state; in OVERDUE, recalculates due date and transitions to ACTIVE only if the result is in the future; in FINAL_REMINDER, GRACE, or RELEASED, PING has no effect. |

---

## Data Models

### D1 Schema

```sql
-- Owners (one row per registered user)
CREATE TABLE owners (
  id                          TEXT PRIMARY KEY,          -- UUID
  email                       TEXT UNIQUE,               -- NULL for judge/throwaway demo accounts
  display_name                TEXT,                      -- optional friendly name
  wrapped_vault_key           TEXT,                      -- base64(AES-KW wrapped Vault_Key); NULL until vault created
  pbkdf2_salt                 TEXT,                      -- base64(16-byte random salt); NULL until vault created
  iteration_count             INTEGER NOT NULL DEFAULT 600000,
  threshold_k                 INTEGER,                   -- Shamir threshold k; NULL until contacts configured
  demo_mode                   INTEGER NOT NULL DEFAULT 0, -- 0=off, 1=on
  disclaimer_acknowledged_at  INTEGER,                   -- Unix epoch ms; NULL until owner acknowledges
  ping_token_hash             TEXT UNIQUE,               -- SHA-256(Ping_Token), hex-encoded; NULL until owner generates a ping token
  created_at                  INTEGER NOT NULL,          -- Unix epoch ms
  updated_at                  INTEGER NOT NULL
);

-- Magic links (one row per outstanding link)
CREATE TABLE magic_links (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,      -- SHA-256(token), hex-encoded
  expires_at      INTEGER NOT NULL,          -- Unix epoch ms (created + 15 min)
  used_at         INTEGER                    -- NULL = not yet used
);

-- Sessions
CREATE TABLE sessions (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,      -- SHA-256(session token); the plaintext token is never stored
  created_at      INTEGER NOT NULL,
  last_seen_at    INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL           -- rolling 7-day expiry from last_seen_at
);
-- The raw session token is set as an HttpOnly, Secure, SameSite=Strict cookie on the Set-Cookie response header
-- when the magic link is verified. The token_hash column stores SHA-256(token) only; the plaintext token is never stored.

-- Vault entries (ciphertext only; server never sees plaintext)
CREATE TABLE vault_entries (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  entry_type      TEXT NOT NULL,             -- 'letter' | 'account' | 'wish' | 'contact'
  ciphertext      BLOB NOT NULL,             -- AES-GCM encrypted title+body JSON
  iv              BLOB NOT NULL,             -- 12-byte AES-GCM IV
  ai_flag         INTEGER NOT NULL DEFAULT 0,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);

-- Trusted contacts
CREATE TABLE contacts (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  encrypted_share BLOB,                      -- AES-GCM(share, Vault_Key); NULL until shares generated
  share_iv        BLOB,                      -- IV for the encrypted_share
  delivery_status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'sent' | 'failed'
  created_at      INTEGER NOT NULL
);

-- Check-in state machine (one row per owner)
CREATE TABLE checkin_state (
  owner_id            TEXT PRIMARY KEY REFERENCES owners(id) ON DELETE CASCADE,
  state               TEXT NOT NULL DEFAULT 'ACTIVE',
                      -- 'ACTIVE' | 'OVERDUE' | 'FINAL_REMINDER' | 'GRACE' | 'RELEASED'
  interval_days       INTEGER NOT NULL DEFAULT 30,
  last_checkin_at     INTEGER NOT NULL,      -- Unix epoch ms
  overdue_at          INTEGER,               -- when first reminder was sent
  final_reminder_at   INTEGER,               -- when second reminder was sent
  grace_start_at      INTEGER,               -- when GRACE was entered
  released_at         INTEGER,               -- when RELEASED was entered
  last_ping_at        INTEGER                -- Unix epoch ms of most recent valid Proof_Of_Life_Ping; NULL until first ping
);

-- Check-in link tokens
CREATE TABLE checkin_links (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,
  expires_at      INTEGER NOT NULL,          -- interval_days + 48 h from creation
  used_at         INTEGER
);

-- Release links (one per contact per release event)
CREATE TABLE release_links (
  id              TEXT PRIMARY KEY,
  contact_id      TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,
  created_at      INTEGER NOT NULL,
  used_at         INTEGER,                    -- NULL = not yet used
  delivery_status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'sent' | 'failed' | 'permanently_failed'
  failure_count   INTEGER NOT NULL DEFAULT 0  -- incremented on each Resend non-2xx; max 3 before permanent failure
);

-- Demo outbox (in-app email substitute for demo mode)
CREATE TABLE demo_outbox (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  recipient       TEXT NOT NULL,
  subject         TEXT NOT NULL,
  body            TEXT NOT NULL,
  created_at      INTEGER NOT NULL
);

-- Demo sessions (throwaway judge accounts)
CREATE TABLE demo_sessions (
  owner_id        TEXT PRIMARY KEY REFERENCES owners(id) ON DELETE CASCADE,
  created_at      INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL           -- created_at + 2 h
);
```

### TypeScript interfaces (src/shared/types.ts)

```typescript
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
  pingTokenHash: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface CheckInState {
  ownerId: string;
  state: StateMachineState;
  intervalDays: number;        // 7 | 14 | 30 | 60 | 90
  lastCheckinAt: number;       // Unix epoch ms
  overdueAt: number | null;
  finalReminderAt: number | null;
  graceStartAt: number | null;
  releasedAt: number | null;
  lastPingAt: number | null;   // Unix epoch ms of most recent valid Proof_Of_Life_Ping; NULL until first ping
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
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Secret sharing round-trip

*For any* 32-byte Vault_Key and any valid (k, n) pair with 2 ≤ k ≤ n ≤ 5, splitting the key into n shares and then combining any k-sized subset of those shares produces a byte array equal to the original Vault_Key.

**Validates: Requirements 14.1**

---

### Property 2: Insufficient shares do not reconstruct

*For any* 32-byte Vault_Key and any valid (k, n) pair with 3 ≤ k ≤ n ≤ 5, splitting the key and then combining any subset of exactly k − 1 shares produces a byte array that is NOT equal to the original Vault_Key.

**Validates: Requirements 14.2**

---

### Property 3: Hex share round-trip

*For any* Uint8Array of arbitrary length and content, encoding it to a hex string and then decoding that hex string produces a byte array that is byte-for-byte equal to the original.

**Validates: Requirements 14.3**

---

### Property 4: Encryption round-trip

*For any* plaintext string (varying length and Unicode content) and any freshly generated 256-bit AES-GCM key, encrypting the plaintext and then decrypting the resulting ciphertext with the same key produces a string equal to the original plaintext.

**Validates: Requirements 15.1**

---

### Property 5: Tampered ciphertext fails authentication

*For any* plaintext and 256-bit AES-GCM key, after encrypting, flipping any single byte at any position within the ciphertext blob causes the decryption operation to reject with an authentication error and return no partial plaintext.

**Validates: Requirements 15.2**

---

### Property 6: State machine never releases early

*For any* valid check-in interval and any sequence of Cron-tick and owner-check-in events simulated against the pure state machine, the machine MUST NOT enter the RELEASED state at a simulated clock time earlier than grace_start_at + intervalDays (in the same time unit as the simulation).

**Validates: Requirements 16.1, 11.2**

---

### Property 7: State machine transition rules

*For any* valid event sequence applied to the state machine:
(a) each CRON event moves the machine at most one step forward in the sequence [ACTIVE, OVERDUE, FINAL_REMINDER, GRACE, RELEASED];
(b) a CHECKIN event in any non-RELEASED state moves the machine to ACTIVE regardless of the current state;
(c) a PING event in OVERDUE moves the machine to ACTIVE if and only if the recalculated due date (max(lastCheckinAt, min(lastPingAt, lastCheckinAt + 2 × interval)) + interval) is in the future; in all other non-RELEASED states a PING changes nothing;
(d) once the machine is in RELEASED, no event produces any state change.

**Validates: Requirements 16.2**

---

### Property 8: Check-in resets the machine and requires a full interval before re-entering OVERDUE

*For any* initial state in {OVERDUE, FINAL_REMINDER, GRACE}, applying an owner-check-in event transitions the machine to ACTIVE. A subsequent Cron-tick event at simulated time (check-in time + interval − 1 ms) MUST NOT transition the machine out of ACTIVE.

**Validates: Requirements 16.3, 9.1, 10.6**

---

### Property 9: Pings never trigger or hasten release

*For any* event sequence containing CRON, CHECKIN, and PING events, if the machine reaches RELEASED at time t, then the same sequence with all PING events removed reaches RELEASED by time t (pings cannot accelerate release).

**Validates: Requirements 19.4, 19.5, 19.6**

---

### Property 10: Passive extension is bounded

*For any* event sequence of only CRON and PING events after the last CHECKIN, the machine enters OVERDUE no later than `lastCheckinAt + 3 × interval + 1 Cron step` (the cap holds).

**Validates: Requirements 19.3**

---

## Error Handling

All user-facing error strings are defined in `src/client/copy.ts`; components and hooks import them rather than embedding string literals.

### Authentication errors

| Scenario | HTTP status | Response |
|---|---|---|
| Missing or invalid session cookie | 401 | `{ error: "Unauthorized" }` |
| Magic link expired or already used | 400 | `{ error: "This link has expired or already been used. Please request a new one." }` |
| Wrong vault passphrase (AES-KW unwrap fail) | — | Client-side only: "Incorrect passphrase. Please try again." No partial key material exposed |

### Vault / crypto errors

| Scenario | Handling |
|---|---|
| AES-GCM decrypt rejects (tampered or wrong key) | Promise rejects; client displays generic "Decryption failed" and logs nothing that exposes key material |
| Shamir combine with wrong shares | Produces an incorrect byte array (library does not throw); client must verify integrity by attempting AES-GCM decrypt — a failure there surfaces the error |

### Email delivery errors

| Scenario | Handling |
|---|---|
| Share not yet sent | Contact stays `pending`; the UI shows a reminder until the owner ticks "I've sent it" (Requirement 6.6). Shares are never emailed by the server. |
| Resend non-2xx for release notification | Update `release_links.delivery_status` to `'failed'` and increment `release_links.failure_count`; retry up to 3 times with exponential back-off (1 s, 2 s, 4 s); set `delivery_status = 'permanently_failed'` after third failure (Requirement 11.4) |

### State machine errors

The Cron job wraps each owner's tick in a try/catch. A failure for one owner is logged to D1 and does not prevent other owners from being processed. The job is explicitly designed to be idempotent: re-running it at the same wall-clock time produces the same state.

### Demo mode constraints

If the owner attempts to enable Demo_Mode on a vault that already has live entries, the server returns HTTP 400 with `{ error: "Demo mode cannot be enabled on a vault with existing entries." }` and the client surfaces the message verbatim (Requirement 13.7).

---

## Testing Strategy

### Unit / example-based tests (Vitest)

- **Auth middleware**: session token present/absent/expired; magic link expiry; token hash storage (SHA-256, not plaintext).
- **State machine** (`src/shared/stateMachine.ts`): concrete walk-throughs of each transition with fixed timestamps; check-in cancels release from each non-RELEASED state.
- **Input pattern matchers**: one positive and one negative example per pattern class (password, PIN, 2FA, card, gov ID, seed phrase); Luhn edge cases; BIP-39 word-count boundary.
- **Disclaimer enforcement**: first-session gate; persistent footer present; session-scoped save reminder.
- **Demo outbox routing**: when `demoMode = true`, email calls write to `demo_outbox` and do NOT call Resend.
- **Judge demo setup**: **Judge demo seeding** is performed entirely in the browser. `POST /api/demo/create` creates only the bare `owners` row (no `wrapped_vault_key`, no entries). After receiving the new `owner_id`, the browser: (1) generates a fresh 256-bit AES-GCM Vault_Key via Web Crypto; (2) wraps it with PBKDF2-SHA256("demo-passphrase", stored salt, 600_000 iterations) + AES-KW and uploads the wrapped key and salt via `PUT /api/settings/vault-key`; (3) encrypts four sample entries (one of each type) with the Vault_Key and uploads them via `POST /api/vault/entries`. The server never sees the Vault_Key, the passphrase, or the plaintext sample entries. This matches the same cryptographic path a real owner follows.

### Property-based tests (Vitest + fast-check, minimum 100 iterations each)

Property-based tests live in `test/properties/`. Each test file uses `fc.assert(fc.asyncProperty(...))` from the `fast-check` package.

**Test file: `test/properties/secretSharing.test.ts`**

```typescript
// Feature: vault-checkin-release, Property 1: Secret sharing round-trip
// Feature: vault-checkin-release, Property 2: Insufficient shares do not reconstruct
// Feature: vault-checkin-release, Property 3: Hex share round-trip
```

- **Property 1** — Arbitrary: `fc.uint8Array({ minLength: 32, maxLength: 32 })` for Vault_Key; `fc.tuple(fc.integer({min:2, max:5}), fc.integer({min:2, max:5}))` filtered so k ≤ n. Arbitrarily pick k indices from the n shares. Assert byte equality.
- **Property 2** — Same generator; pick k-1 share indices. Assert result ≠ original. Constrain k ≥ 3 so k-1 ≥ 2 (combine requires at least 2 shares).
- **Property 3** — `fc.uint8Array()` of arbitrary length. Assert round-trip equality.

**Test file: `test/properties/encryption.test.ts`**

```typescript
// Feature: vault-checkin-release, Property 4: Encryption round-trip
// Feature: vault-checkin-release, Property 5: Tampered ciphertext fails authentication
```

- **Property 4** — `fc.string()` for plaintext; generate a fresh AES-GCM key per iteration inside the async property. Assert TextDecoder(decrypted) === original plaintext.
- **Property 5** — Same generator; after encryption, use `fc.integer({min:0})` modulo ciphertext length to pick a byte position; XOR that byte with `0x01`. Assert `crypto.subtle.decrypt` rejects.

> **Note on Web Crypto in tests**: Vitest runs in Node.js; `globalThis.crypto.subtle` is available from Node 19+. For Node 18 compatibility, polyfill via `import { webcrypto } from 'node:crypto'; global.crypto = webcrypto as unknown as Crypto;` in `test/setup.ts`.

**Test file: `test/properties/stateMachine.test.ts`**

```typescript
// Feature: vault-checkin-release, Property 6: State machine never releases early
// Feature: vault-checkin-release, Property 7: State machine transitions are forward-only
// Feature: vault-checkin-release, Property 8: Check-in resets machine correctly
// Feature: vault-checkin-release, Property 9: Pings never trigger or hasten release
// Feature: vault-checkin-release, Property 10: Passive extension is bounded
```

- Uses `src/shared/stateMachine.ts`, which is a **pure function** `tick(state: CheckInState, event: Event, now: number, msPerDay: number): CheckInState`. No I/O; no Resend calls; safe for 100 iterations.
- **Property 6** — `fc.array(fc.oneof(fc.constant('CRON'), fc.constant('CHECKIN'), fc.constant('PING')))` for event sequence; `fc.integer({min:0, max:100})` for time steps. Simulate, record each `state.releasedAt`. Assert if `state === 'RELEASED'` then `now >= state.graceStartAt + state.intervalDays * msPerDay`.
- **Property 7** — Use `fc.array(fc.oneof(fc.constant('CRON'), fc.constant('CHECKIN'), fc.constant('PING')))` for event sequence. Assert: (a) each CRON advances at most one step forward; (b) CHECKIN in any non-RELEASED state produces ACTIVE; (c) PING in OVERDUE produces ACTIVE only when the recalculated due date is in the future; (d) no event from RELEASED changes state.
- **Property 8** — `fc.constantFrom('OVERDUE', 'FINAL_REMINDER', 'GRACE')` for initial state. Apply CHECKIN. Assert ACTIVE. Apply CRON at now = lastCheckinAt + intervalMs - 1. Assert still ACTIVE.
- **Property 9** — Generate a CRON/CHECKIN/PING event sequence. Run the simulation once with all events (recording RELEASED time `t_ping`). Run again with all PING events removed (recording RELEASED time `t_no_ping`). First assert that the no-ping run also reached RELEASED (a null `t_no_ping` must fail the property, since `t_ping >= null` is true in JavaScript). Then, if the ping run reached RELEASED, assert `t_ping >= t_no_ping` (pings cannot accelerate release).
- **Property 10** — Generate CRON+PING-only event sequences with a fixed `lastCheckinAt`. Assert that OVERDUE is entered at a simulated time no later than `lastCheckinAt + 3 × interval + 1 Cron step` (the passive cap holds regardless of ping frequency).

### Integration / smoke tests

- Full magic-link request → verify → session cycle (Miniflare or `wrangler dev --local`).
- Contact setup → share generation → mailto link built in the browser → re-send share (verify Encrypted_Share decrypt path). Verify `POST /api/contacts` rejects a plaintext `share`.
- State machine Cron job against a local D1 instance: advance time manually, verify emails dispatched to outbox in demo mode.
- Release portal: seed DB in RELEASED state with known ciphertext; submit k shares; verify decrypted output.
- Judge demo: `POST /api/demo/create` → browser drives crypto path (generate Vault_Key, wrap with "demo-passphrase" via `crypto/vaultKey.ts` helpers, upload wrapped key, encrypt and upload four sample entries) → verify four entries decryptable, passphrase unlocks vault, expiry = 2 h.

### Coverage targets

- Core crypto utilities (`vaultKey.ts`, `entries.ts`, `shares.ts`, `hex.ts`): 100% branch coverage via property tests.
- State machine (`stateMachine.ts`): 100% branch coverage via property tests + concrete walk-throughs.
- Hono routes: example-based tests for happy paths and all defined error responses.
