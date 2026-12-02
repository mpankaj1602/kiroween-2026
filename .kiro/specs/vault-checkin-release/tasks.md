# Implementation Plan: Vault Check-In Release (Last Will.exe)

## Overview

Build the full Last Will.exe application: a single Cloudflare Worker serving a Hono JSON API and a React + Vite SPA. All cryptographic operations run in the browser. The plan follows the strict ordering constraint: scaffold → shared pure modules → crypto utilities → property tests → worker infrastructure → routes → frontend components → demo/judge mode → deployment config.

## Tasks

- [x] 1. Project scaffold and configuration
  - Create `package.json` with all required dependencies: `hono`, `@cloudflare/workers-types`, `react`, `react-dom`, `@vitejs/plugin-react`, `tailwindcss`, `shamir-secret-sharing`, `resend`, `vitest`, `fast-check`, `@vitest/coverage-v8`, wrangler dev deps
  - Create `wrangler.toml` with Worker name, D1 binding (`DB`), Cron trigger (`0 * * * *` = every hour), and `[site]` bucket pointing at `dist/`
  - Create `tsconfig.json` targeting ES2022, `moduleResolution: bundler`, `lib: ["ES2022", "DOM"]`, path aliases for `@worker`, `@client`, `@shared`
  - Create `vite.config.ts` with React plugin, `build.outDir = dist`, `test.environment = node`, `test.setupFiles = ['test/setup.ts']`, `test.coverage.provider = v8`
  - Create `vitest.config.ts` (or inline in `vite.config.ts`) pointing at `test/**/*.test.ts`
  - Create top-level directory skeleton: `src/worker/`, `src/worker/routes/`, `src/worker/jobs/`, `src/worker/middleware/`, `src/worker/lib/`, `src/client/`, `src/client/crypto/`, `src/client/components/`, `src/client/components/Release/`, `src/client/components/Demo/`, `src/client/hooks/`, `src/shared/`, `test/`, `test/properties/`, `public/`
  - Create `test/setup.ts` with the Node 18 Web Crypto polyfill: `import { webcrypto } from 'node:crypto'; (global as any).crypto = webcrypto;`
  - _Requirements: 1.1–1.6, 5.1, 14.1–14.3, 15.1–15.2, 16.1–16.3_

- [x] 2. Cloudflare deployment — hello-world Worker
  - Verify `wrangler.toml` has the correct Worker name, D1 database binding name `DB`, Cron schedule `0 * * * *`, and `[site]` or `[assets]` block pointing at Vite build output
  - Write a minimal `src/worker/index.ts` that exports a `fetch` handler returning `"Last Will.exe — coming soon"` and a no-op `scheduled` handler; this confirms the Worker boots before any real logic is added
  - Run `npm run build && npx wrangler deploy` and confirm the Worker is live at its assigned URL with the D1 binding and Cron trigger configured
  - Add a `build` script in `package.json` that runs `vite build` before `wrangler deploy`
  - Document `npx wrangler secret put RESEND_API_KEY` and any other required secrets in `README.md`
  - Confirm `.kiro/` is NOT in `.gitignore` (judging requirement)
  - _Requirements: 1.1 (Resend delivery SLA), 8.4 (Cron schedule)_

- [x] 3. D1 database schema migration
  - Create `migrations/0001_initial.sql` containing all 10 `CREATE TABLE` statements from the design: `owners`, `magic_links`, `sessions`, `vault_entries`, `contacts`, `checkin_state`, `checkin_links`, `release_links`, `demo_outbox`, `demo_sessions`
  - Add all foreign key constraints, `ON DELETE CASCADE`, `NOT NULL` constraints, default values, and unique indexes as specified in the design schema
  - Add `wrangler d1 migrations apply` instructions to `README.md`
  - _Requirements: 1.5, 3.3, 5.3, 6.5, 8.2, 9.2, 10.1–10.3, 11.3, 11.4, 12.1, 13.2, 18.2_

- [x] 4. Shared TypeScript types
  - Create `src/shared/types.ts` with the `StateMachineState` union type and all five interfaces from the design: `Owner`, `CheckInState`, `VaultEntry`, `Contact`, `ReleaseLink`
  - Export all types; ensure the file has zero I/O and zero browser/Node dependencies
  - _Requirements: 3.1, 3.7, 6.1–6.2, 8.1, 10.1, 11.1_

- [x] 5. Pure state machine
  - Create `src/shared/stateMachine.ts` exporting the pure function `tick(state: CheckInState, event: 'CRON' | 'CHECKIN' | 'PING', now: number, msPerDay: number): CheckInState`
  - Implement all five state transitions exactly as specified in the design and requirements: ACTIVE→OVERDUE (interval elapsed), OVERDUE→FINAL_REMINDER (48 h gap), FINAL_REMINDER→GRACE (48 h gap), GRACE→RELEASED (full interval elapsed), and CHECKIN event in OVERDUE/FINAL_REMINDER/GRACE → ACTIVE
  - Add `'PING'` to the event union type: `'CRON' | 'CHECKIN' | 'PING'`
  - Implement PING event: in ACTIVE, record `lastPingAt`; in OVERDUE, recalculate due date using `max(lastCheckinAt, min(lastPingAt, lastCheckinAt + 2 × interval)) + interval` and transition to ACTIVE only if due date is in the future; in FINAL_REMINDER, GRACE, RELEASED, PING has no effect
  - Add `lastPingAt: number | null` to `CheckInState`
  - The function MUST have no I/O, no side effects, and no imports outside `src/shared/types.ts`
  - `msPerDay` is `86_400_000` in production and `1_000` in demo mode; all interval arithmetic must use this parameter
  - _Requirements: 10.1–10.6, 11.1–11.2, 16.1–16.3, 19.3–19.6_

- [x] 6. Input pattern matchers
  - Create `src/shared/patterns.ts` exporting six compiled `RegExp` constants (one per pattern class) and a `detectSensitivePattern(text: string): string | null` function that returns the matched category label or `null`
  - Pattern classes: passwords/passphrases, PINs (4–8 standalone digits), 2FA/backup codes (6–8 digit TOTP or one-time recovery blocks), payment card numbers (Luhn-valid 13–19 digit strings), government IDs (SSN `XXX-XX-XXXX`, passport `[A-Z]{1,2}[0-9]{6,9}`), and cryptocurrency seed phrases (12 or 24 space-separated BIP-39 words)
  - Include a Luhn-check helper for the payment card pattern
  - This file is consumed only by client-side code; do NOT import it in any worker module
  - _Requirements: 4.1–4.5_

- [x] 7. Crypto utility — hex encoding
  - Create `src/client/crypto/hex.ts` exporting `toHex(bytes: Uint8Array): string` and `fromHex(hex: string): Uint8Array`
  - Both functions must be pure with no I/O
  - _Requirements: 14.3_

- [x] 8. Property test for hex round-trip
  - Create `test/properties/secretSharing.test.ts` (this file will grow across tasks 8, 9, 10)
  - Write Property 3 test first: `fc.uint8Array()` of arbitrary length → `toHex` → `fromHex` → assert byte-for-byte equality
  - Use `fc.assert(fc.property(...))` with at least 100 iterations
  - Add the file header comment: `// Feature: vault-checkin-release, Property 3: Hex share round-trip`
  - Run `npx vitest run test/properties/secretSharing.test.ts` and confirm it passes before continuing
  - _Requirements: 14.3_

- [x] 8.1 Property 3 passes (hex round-trip)
  - **Property 3: Hex share round-trip**
  - **Validates: Requirements 14.3**

- [x] 9. Crypto utility — Shamir secret sharing
  - Create `src/client/crypto/shares.ts` exporting `splitKey(key: Uint8Array, n: number, k: number): Uint8Array[]` and `combineShares(shares: Uint8Array[]): Uint8Array`
  - Wrap the `shamir-secret-sharing` npm package; use `toHex`/`fromHex` from `crypto/hex.ts` to convert between `Uint8Array` and the library's hex-string interface
  - _Requirements: 6.3, 6.5, 6.7, 12.3–12.4, 14.1–14.2_

- [x] 10. Property tests for secret sharing
  - Add Property 1 and Property 2 to `test/properties/secretSharing.test.ts`
  - **Property 1**: `fc.uint8Array({ minLength: 32, maxLength: 32 })` × filtered `(k, n)` with 2 ≤ k ≤ n ≤ 5 → split → pick any k indices → combine → assert equality to original
  - **Property 2**: same generator, constrain k ≥ 3, pick k−1 indices → combine → assert result ≠ original
  - Use `fc.assert(fc.property(...))` with at least 100 iterations for each
  - Add file header comments for Properties 1 and 2
  - Run `npx vitest run test/properties/secretSharing.test.ts` and confirm all three properties pass
  - _Requirements: 14.1–14.2_

- [x] 10.1 Property 1 passes (secret sharing round-trip)
  - **Property 1: Secret sharing round-trip**
  - **Validates: Requirements 14.1**

- [x] 10.2 Property 2 passes (insufficient shares do not reconstruct)
  - **Property 2: Insufficient shares do not reconstruct**
  - **Validates: Requirements 14.2**

- [x] 11. Crypto utility — vault key generation and wrapping
  - Create `src/client/crypto/vaultKey.ts` exporting:
    - `generateVaultKey(): Promise<CryptoKey>` — calls `crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])`
    - `wrapVaultKey(vaultKey: CryptoKey, passphrase: string, salt: Uint8Array): Promise<{ wrappedKey: ArrayBuffer; salt: Uint8Array }>` — PBKDF2-SHA256 with provided salt and 600,000 iterations → AES-KW wrap
    - `unwrapVaultKey(wrappedKey: ArrayBuffer, passphrase: string, salt: Uint8Array): Promise<CryptoKey>` — PBKDF2-SHA256 → AES-KW unwrap; throws on wrong passphrase
  - All operations use `globalThis.crypto.subtle` (Web Crypto)
  - _Requirements: 5.1–5.6, 7.1–7.5_

- [x] 12. Crypto utility — entry encryption/decryption
  - Create `src/client/crypto/entries.ts` exporting:
    - `encryptEntry(plaintext: string, vaultKey: CryptoKey): Promise<{ ciphertext: Uint8Array; iv: Uint8Array }>` — generates a fresh 12-byte IV per call; encrypts via AES-GCM
    - `decryptEntry(ciphertext: Uint8Array, iv: Uint8Array, vaultKey: CryptoKey): Promise<string>` — decrypts via AES-GCM; rejects (never returns partial plaintext) if authentication fails
  - _Requirements: 3.2–3.4, 15.1–15.2_

- [x] 13. Property tests for encryption
  - Create `test/properties/encryption.test.ts`
  - Add file header comments for Properties 4 and 5
  - **Property 4**: `fc.string()` → generate fresh AES-GCM key per iteration → `encryptEntry` → `decryptEntry` → assert equality; use `fc.assert(fc.asyncProperty(...))`, minimum 100 iterations
  - **Property 5**: same generator → encrypt → `fc.integer({ min: 0 })` modulo ciphertext length → XOR byte at that position with `0x01` → assert `crypto.subtle.decrypt` rejects
  - Run `npx vitest run test/properties/encryption.test.ts` and confirm both properties pass
  - _Requirements: 15.1–15.2_

- [x] 13.1 Property 4 passes (encryption round-trip)
  - **Property 4: Encryption round-trip**
  - **Validates: Requirements 15.1**

- [x] 13.2 Property 5 passes (tampered ciphertext fails authentication)
  - **Property 5: Tampered ciphertext fails authentication**
  - **Validates: Requirements 15.2**

- [x] 14. Property tests for state machine
  - Create `test/properties/stateMachine.test.ts`
  - Add file header comments for Properties 6, 7, 8, 9, and 10
  - **Property 6**: `fc.array(fc.oneof(fc.constant('CRON'), fc.constant('CHECKIN'), fc.constant('PING')))` for event sequence × `fc.integer({ min: 0, max: 100 })` for time steps → simulate tick() with arbitrary positive `msPerDay` → if final state is RELEASED assert `now >= graceStartAt + intervalDays * msPerDay`
  - **Property 7**: use `fc.array(fc.oneof(fc.constant('CRON'), fc.constant('CHECKIN'), fc.constant('PING')))` for event sequence; assert (a) each CRON moves at most one step forward; (b) CHECKIN in any non-RELEASED state → ACTIVE; (c) PING in OVERDUE → ACTIVE only when recalculated due date is in the future; (d) no event from RELEASED changes state
  - **Property 8**: `fc.constantFrom('OVERDUE', 'FINAL_REMINDER', 'GRACE')` → apply CHECKIN → assert ACTIVE → apply CRON at `lastCheckinAt + intervalMs - 1` → assert still ACTIVE
  - **Property 9**: generate CRON/CHECKIN/PING sequence; run with pings; run with pings stripped; if the ping run reached RELEASED, first assert the no-ping run also reached RELEASED (null must not pass the comparison), then assert RELEASED time with pings ≥ RELEASED time without pings
  - **Property 10**: generate CRON+PING-only sequence after fixed lastCheckinAt; assert OVERDUE entered ≤ lastCheckinAt + 3 × interval + 1 Cron step
  - Use `fc.assert(fc.property(...))` with at least 100 iterations for each
  - Run `npx vitest run test/properties/stateMachine.test.ts` and confirm all five properties pass
  - _Requirements: 16.1–16.3, 19.3–19.6_

- [x] 14.1 Property 6 passes (state machine never releases early)
  - **Property 6: State machine never releases early**
  - **Validates: Requirements 16.1, 11.2**

- [x] 14.2 Property 7 passes (transition rules)
  - **Property 7: State machine transition rules**
  - **Validates: Requirements 16.2**

- [x] 14.3 Property 8 passes (check-in resets machine correctly)
  - **Property 8: Check-in resets the machine and requires a full interval before re-entering OVERDUE**
  - **Validates: Requirements 16.3, 9.1, 10.6**

- [x] 14.4 Property 9 passes (pings never trigger or hasten release)
  - **Property 9: Pings never trigger or hasten release**
  - **Validates: Requirements 19.4, 19.5, 19.6**

- [x] 14.5 Property 10 passes (passive extension is bounded)
  - **Property 10: Passive extension is bounded**
  - **Validates: Requirements 19.3**

- [x] 15. Checkpoint — all property tests green
  - Run `npx vitest run test/properties/` and confirm all property tests pass. Ask the user if any test fails before proceeding.

- [x] 16. Create user-facing copy module
  - Create `src/client/copy.ts` exporting a typed `COPY` object (or named exports) containing every user-facing string in the application
  - Owner-screen strings must follow the playful-spooky ghost tone from `.kiro/steering/ux-tone.md`: empty-state messages, button labels, check-in prompts, share delivery confirmations
  - Trusted-contact and release-screen strings must follow the calm, kind, plain tone: portal intro, decryption complete message, share error
  - Every error string must include both what happened and what to do next, following the pattern in `ux-tone.md`. Examples:
    - `magicLinkExpired`: "This link has already been used. Request a new one from the sign-in page."
    - `wrongPassphrase`: "Incorrect passphrase. Try again. It cannot be reset — we never see it."
    - `shareInvalid`: "That share does not look right. Check for missing characters and re-enter it."
    - `shareDeliveryFailed`: "The share email could not be delivered. Check the address and re-send from the contacts page."
    - `demoModeBlocked`: "Demo mode cannot be enabled on a vault with existing entries. Create a fresh account to try the demo."
    - `checkinLinkExpired`: "This check-in link has expired. No check-in was recorded. Use the Check In Now button in the app instead."
    - `vaultNotReleased`: "The vault has not been released yet. You will receive an email when it is ready."
    - `decryptionFailed`: "Decryption failed. One or more shares may be incorrect. Check each share and try again."
  - Include empty-state copy for the vault editor (ghost-guided), the demo outbox, and the contacts list
  - _Requirements: 1.3, 4.2, 5.6, 6.6, 7.4, 9.3, 12.2, 13.4, 13.7, 18.4_

- [x] 17. Worker infrastructure — token utilities and Hono app wiring
  - Create `src/worker/lib/tokens.ts` exporting:
    - `generateToken(): Promise<string>` — 128-bit random token encoded as hex (32 hex chars) using `crypto.getRandomValues`
    - `hashToken(token: string): Promise<string>` — SHA-256 of the UTF-8 token bytes, returned as hex; this is the value stored in D1; the plaintext token is NEVER stored
  - Create `src/worker/index.ts` as the Worker entry point: instantiate the Hono app, register all route modules, export `{ fetch: app.fetch, scheduled }` where `scheduled` is the Cron handler
  - _Requirements: 1.4–1.5, 9.2_

- [x] 18. Auth middleware
  - Create `src/worker/middleware/auth.ts` exporting a Hono middleware that:
    - Reads the `session` HttpOnly cookie from the request
    - Looks up `sessions` by `token_hash = SHA-256(cookie value)` in D1
    - Rejects with HTTP 401 `{ error: "Unauthorized" }` if the row is missing, expired, or the token hash does not match
    - On success, attaches `ownerId` to the Hono context and updates `last_seen_at`
  - The session cookie must be HttpOnly, Secure, and SameSite=Strict; it is NEVER read from JavaScript
  - _Requirements: 1.6_

- [x] 19. Auth routes
  - Create `src/worker/routes/auth.ts` with two routes:
    - `POST /api/auth/request-link`: validate email format → upsert `owners` row → insert `magic_links` row (token stored as SHA-256 hash only, expires 15 min) → send magic-link email via Resend wrapped in `ctx.waitUntil()` → return 200
    - `GET /api/auth/verify?token=...`: look up `magic_links` by `token_hash`; if expired or already used return 400 with the message "This link has expired or already been used. Please request a new one."; otherwise mark used, upsert `sessions` row, set the HttpOnly session cookie on `Set-Cookie`, redirect to vault editor
  - Error response strings (`magicLinkExpired`, `sessionInvalid`) must match the strings defined in `copy.ts` so the client can surface them verbatim
  - _Requirements: 1.1–1.6_

- [ ]* 19.1 Write unit tests for auth routes
  - Test session token present / absent / expired scenarios
  - Test magic link expiry and double-use rejection
  - Confirm token hash storage (SHA-256, not plaintext)
  - _Requirements: 1.3–1.5_

- [x] 20. Settings routes
  - Create `src/worker/routes/settings.ts` with:
    - `PUT /api/settings/vault-key`: authenticated; store `wrapped_vault_key`, `pbkdf2_salt`, and `iteration_count` on the owner's row in D1
    - `GET /api/settings/vault-key`: authenticated; return `wrapped_vault_key`, `pbkdf2_salt`, `iteration_count`
    - `PUT /api/settings/interval`: authenticated; update `checkin_state.interval_days`; validate value is in `[7, 14, 30, 60, 90]`; send confirmation email wrapped in `ctx.waitUntil()`
    - `PUT /api/settings/demo-mode`: authenticated; toggle `owners.demo_mode`; return 400 if enabling demo mode and vault already has entries (message: "Demo mode cannot be enabled on a vault with existing entries.")
  - _Requirements: 5.3, 7.2, 8.1–8.3, 13.1, 13.7_

- [x] 21. Vault routes
  - Create `src/worker/routes/vault.ts` with:
    - `GET /api/vault/entries`: authenticated; return all ciphertext blobs + IVs + metadata for the owner; never return plaintext
    - `POST /api/vault/entries`: authenticated; insert new `vault_entries` row with ciphertext, IV, entry_type, ai_flag, timestamps
    - `PUT /api/vault/entries/:id`: authenticated; replace ciphertext and IV for the entry; update `updated_at`
    - `DELETE /api/vault/entries/:id`: authenticated; remove the row; confirm deletion
  - The server never inspects ciphertext content; all blobs pass through opaquely
  - _Requirements: 3.1–3.7_

- [ ]* 21.1 Write unit tests for vault routes
  - Test CRUD happy paths and 404 on missing entry
  - Confirm server never receives or logs plaintext
  - _Requirements: 3.2–3.5_

- [x] 22. Email dispatch module
  - Create `src/worker/jobs/emailDispatch.ts` exporting `sendEmail(env: Env, ownerId: string, to: string, subject: string, body: string, ctx: ExecutionContext): void`
  - If `owners.demo_mode = 1`: insert a row into `demo_outbox` (recipient, subject, body) instead of calling Resend; wrap the D1 insert in `ctx.waitUntil()`
  - If `owners.demo_mode = 0`: call Resend `POST /emails` with the owner's Resend API key from env; wrap the HTTP call in `ctx.waitUntil()`
  - Return a delivery result that callers can use to update `delivery_status` fields
  - _Requirements: 1.1, 6.4, 6.6, 8.3, 10.1–10.5, 11.3–11.4, 13.2_

- [ ]* 22.1 Write unit tests for email dispatch
  - Test demo-mode routing: when `demo_mode = 1`, assert no Resend call and a `demo_outbox` row is written
  - Test live-mode routing: when `demo_mode = 0`, assert Resend is called with correct recipient and subject
  - _Requirements: 13.2_

- [x] 23. Contact routes
  - Create `src/worker/routes/contacts.ts` with:
    - `GET /api/contacts`: authenticated; return all contacts for owner (email, delivery_status, id; NOT encrypted_share)
    - `POST /api/contacts`: authenticated; replace the contact list; validate 3-5 contacts and 2 <= k <= n; store `encrypted_share` and `share_iv` as uploaded by the browser; REJECT (HTTP 400) any request that includes a plaintext `share`; optional `rekey` block (new wrapped key + every entry re-encrypted) applied in the same D1 batch; email each contact a notice that contains no share via `sendEmail`
    - `POST /api/contacts/:id/resend-share`: authenticated; return the contact's `encrypted_share` and `share_iv` to the browser (the browser decrypts it and rebuilds the `mailto:` link)
    - `POST /api/contacts/:id/mark-sent`: authenticated; set `delivery_status = 'sent'` (the owner's "I've sent it" tick)
    - There is NO deliver-share route: plaintext shares never reach the server or Resend
    - `DELETE /api/contacts/:id`: authenticated; remove contact; caller must re-generate shares if needed
  - _Requirements: 6.1–6.8_

- [ ]* 23.1 Write unit tests for contact routes
  - Test that `encrypted_share` is stored and that a request containing a plaintext `share` is rejected
  - Test that `mark-sent` sets `delivery_status = 'sent'`
  - _Requirements: 6.5–6.6_

- [x] 24. Check-in routes and Cron job
  - Create `src/worker/routes/checkin.ts` with:
    - `POST /api/checkin`: authenticated; call `tick(currentState, 'CHECKIN', Date.now(), msPerDay)` where `msPerDay` is derived from `owner.demo_mode`; write updated state to D1; return 200
    - `GET /api/checkin/verify?token=...`: look up `checkin_links` by token_hash; reject if expired or used (message: "This check-in link has expired. No check-in was recorded."); otherwise mark used, call tick with CHECKIN event, return confirmation page
  - Create `src/worker/jobs/stateMachine.ts` with the `runCronTick(env: Env, ctx: ExecutionContext)` function:
    - Batch-read all owners not in RELEASED state from D1
    - For each owner, call `tick(state, 'CRON', Date.now(), msPerDay)` and write updated state
    - If a state transition requires email (OVERDUE, FINAL_REMINDER, GRACE daily reminder, RELEASED), call `sendEmail` via `emailDispatch.ts` wrapped in `ctx.waitUntil()`
    - For RELEASED: generate one `release_links` row per contact, deliver via `sendEmail`, implement 3-attempt exponential back-off (1 s, 2 s, 4 s) for Resend non-2xx; set `permanently_failed` after 3 failures
    - Suppress GRACE daily reminder emails when `owner.demo_mode = 1` (Requirement 13.6)
    - Wrap each owner tick in a try/catch; log failures to D1; do not let one failure block others
  - Wire `runCronTick` into `scheduled()` in `src/worker/index.ts`
  - _Requirements: 8.2–8.4, 9.1–9.4, 10.1–10.6, 11.1–11.6, 13.3, 13.5–13.6_

- [ ]* 24.1 Write unit tests for the Cron state machine job
  - Concrete walk-throughs of each transition with fixed timestamps
  - Verify check-in cancels release from each non-RELEASED state
  - Verify GRACE daily reminder suppression in demo mode
  - _Requirements: 10.1–10.6, 11.1–11.2, 13.6_

- [x] 25. Proof-of-life ping route
  - Create `src/worker/routes/ping.ts` with:
    - `POST /api/ping/:token`: look up owner by `ping_token_hash = SHA-256(token)`; return HTTP 404 if not found or revoked; if a ping was recorded within the last `msPerDay / 24` ms (1 hour live; scales with Demo_Mode, using the same `msPerDay` as the Cron job) return HTTP 200 with no D1 write; otherwise update `checkin_state.last_ping_at = now` and, if state is OVERDUE and new due date is in the future, call `tick(state, 'PING', now, msPerDay)` and persist updated state
    - `POST /api/settings/ping-token`: authenticated; generate a new Ping_Token, store SHA-256 hash in `owners.ping_token_hash`, return the plaintext token to the browser once; it is NEVER stored server-side
    - `DELETE /api/settings/ping-token`: authenticated; set `owners.ping_token_hash = NULL` (revoke without replacement)
  - _Requirements: 19.1–19.7_

- [x] 26. Release routes
  - Create `src/worker/routes/release.ts` with:
    - `GET /api/release/verify?token=...`: validate `release_links` token; return 400 "The vault has not been released." if owner state is not RELEASED; otherwise return the release metadata (owner display name, number of entries) without ciphertext
    - `GET /api/release/entries?token=...`: validate token and RELEASED state; return all ciphertext blobs + IVs to the browser; mark `release_links.used_at` on first use
  - The server returns ciphertext only; plaintext reconstruction happens entirely in the browser
  - _Requirements: 11.3, 11.5, 12.1–12.6_

- [ ]* 26.1 Write unit tests for release routes
  - Test that ciphertext is served only when state = RELEASED
  - Test that non-RELEASED access returns "The vault has not been released."
  - _Requirements: 12.1–12.2_

- [x] 27. Demo routes
  - Create `src/worker/routes/demo.ts` with:
    - `POST /api/demo/create`: create a bare `owners` row (no wrapped_vault_key, no entries) with `demo_mode = 1`; insert a `demo_sessions` row with `expires_at = created_at + 2 h`; set session cookie; return `ownerId` and `demoPassphrase = "demo-passphrase"` so the browser can seed the vault
    - `POST /api/demo/advance-clock`: authenticated; call `runCronTick` immediately for this owner only with `msPerDay = 1_000`; persist new state; dispatch any resulting emails to demo outbox via `ctx.waitUntil()`
    - `GET /api/demo/outbox`: authenticated; return all `demo_outbox` rows for this owner ordered by `created_at DESC`
  - Add a cleanup job in `scheduled()` that deletes expired `demo_sessions` rows and cascades to the owner
  - _Requirements: 13.1–13.7, 18.1–18.7_

- [ ]* 27.1 Write unit tests for demo routes
  - Verify `POST /api/demo/create` creates a bare owners row and sets demo_mode = 1
  - Verify `advance-clock` calls tick with msPerDay = 1_000 and routes emails to outbox
  - _Requirements: 13.2–13.5, 18.2_

- [x] 28. Checkpoint — all backend routes complete, all tests pass
  - Run `npx vitest run` and confirm all property tests and unit tests pass. Ask the user if any test fails before proceeding.

- [x] 29. React app scaffold and vault key hook
  - Create `src/client/main.tsx` mounting the React root with React Router
  - Create `src/client/hooks/useVaultKey.ts`: session-scoped state holding the `CryptoKey`; on mount, fetch wrapped key + salt from `/api/settings/vault-key`; prompt owner for passphrase; call `unwrapVaultKey`; on success store key in state; on failure display "Incorrect passphrase. Please try again." and re-prompt; discard key on unmount (session end)
  - Import error messages (`wrongPassphrase`) from `copy.ts`
  - Set up React Router routes: `/` (sign-in), `/vault` (vault editor, authenticated), `/checkin/verify` (check-in link handler), `/release` (release portal), `/demo` (judge demo), `/demo/outbox` (demo outbox)
  - _Requirements: 5.4–5.6, 7.1–7.5_

- [x] 30. Disclaimer components
  - Create `src/client/components/Disclaimer.tsx` with:
    - Full-screen modal on first sign-in: render `DISCLAIMER.md` content; require explicit acknowledgement button click; call `PUT /api/settings/disclaimer-ack` on acknowledge; block vault editor until acknowledged
    - Persistent non-dismissible footer: shown on every vault editor page after first ack; displays disclaimer summary with link to full text
    - First-save session reminder: non-blocking modal shown once per session before first entry save; links to full disclaimer
  - _Requirements: 2.1–2.4_

- [x] 31. Input warning component
  - Create `src/client/components/InputWarning.tsx` accepting `value: string` prop; call `detectSensitivePattern(value)` from `src/shared/patterns.ts` on each render; if a match is returned render the inline, non-blocking warning: "This looks like [category]. Last Will.exe is not a secure credential store — see the disclaimer before saving."
  - The warning must disappear when the field value no longer matches any pattern
  - Pattern evaluation is purely client-side; no data is sent to the server
  - Import the input warning string template from `copy.ts` rather than embedding the string literal in the component
  - _Requirements: 4.1–4.5_

- [x] 32. Vault editor component
  - Create `src/client/components/VaultEditor.tsx`:
    - Fetch and decrypt all entries on mount using `decryptEntry` with the vault key from `useVaultKey`
    - Support creating, editing, and deleting entries of the four types (letter, account, wish, contact)
    - Embed `<InputWarning>` in every text field (title and body)
    - Show AI Flag toggle per entry with visual indicator when active; on toggle display "This entry will be shared with an AI model when the executor runs."
    - On save: call `encryptEntry`, POST/PUT ciphertext + IV + metadata to `/api/vault/entries`; plaintext never leaves the browser
    - On delete: call `DELETE /api/vault/entries/:id` and confirm to owner
    - Enforce disclaimer first-save reminder via `Disclaimer.tsx`
  - _Requirements: 2.3, 3.1–3.7, 4.1–4.5, 17.4_

- [x] 33. Contact setup component
  - Create `src/client/components/ContactSetup.tsx`:
    - Form to add/remove contacts (3–5), set threshold k (2 ≤ k ≤ n)
    - On confirm: ask for the passphrase again and verify it by unwrapping; generate a new vault key, re-encrypt all entries, `splitKey(new key bytes, n, k)`, encrypt each share with the new vault key via `encryptEntry`, re-wrap the key, and POST contacts + encrypted shares + `rekey` block to `/api/contacts` in one request
    - Per contact: a "Send with my email app" button that opens a `mailto:` link built in the browser (subject, the share, a short explanation, the release portal URL), a Copy button, and an "I've sent it" tick that calls `POST /api/contacts/:id/mark-sent`
    - Re-send flow: fetch `encrypted_share` + `share_iv` from `/api/contacts/:id/resend-share` -> `decryptEntry` in the browser -> rebuild the `mailto:` link; plaintext shares never go to the server
    - Plaintext shares are held in browser memory for the current page only. Demo owners (throwaway accounts) also keep them in localStorage under `demo-shares:<ownerId>` for the demo release portal
    - Show delivery status per contact (pending until ticked); show a reminder next to any contact not yet marked sent
    - On contact list or threshold change: regenerate vault key → re-encrypt all entries → re-split → re-wrap → upload; warn owner before proceeding
  - _Requirements: 6.1–6.8_

- [x] 34. Check-in banner component
  - Create `src/client/components/CheckInBanner.tsx`:
    - Fetch current check-in state from the server; display next check-in due date
    - Render "Check In Now" button; on click POST `/api/checkin`; show confirmation
    - If state is OVERDUE, FINAL_REMINDER, or GRACE: display a prominent warning and countdown
  - _Requirements: 9.4, 10.1–10.6_

- [x] 35. Proof-of-life ping UI
  - Create `src/client/components/CheckIn/PingPanel.tsx`:
    - On first mount after token generation: display the full ping URL with a copy button; store URL in browser session memory only; blur/hide after copy (never re-fetched from server after page reload)
    - Display last ping timestamp (or "No pings recorded yet." in ghost tone)
    - Compute and display: "Pings alone keep you alive until \<date\>; after that, check in yourself." using the cap formula
    - WHERE Demo_Mode is enabled: show a "Simulate phone ping" button that calls `POST /api/ping/:token` programmatically
    - All strings from `copy.ts` (owner tone, no third-party brand names)
  - Add ping-related strings to `copy.ts` task 16: `pingUrlCopied`, `noPingsYet`, `pingCapMessage`, `simulatePing`, `overdueCapReached`
  - _Requirements: 19.1, 19.9–19.11_

- [x] 36. Release portal component
  - Create `src/client/components/Release/ShareCollector.tsx`:
    - On load, verify the release link token via `GET /api/release/verify`; if not RELEASED show "The vault has not been released." error page
    - Tell the visiting contact to enter the share they received by email (never display shares from the server)
    - Demo only: when `release/verify` returns a `demoOwnerId` and localStorage holds `demo-shares:<ownerId>`, show a "Fill in the demo shares" button that fills the share fields
    - Coordinator UI: collect k share strings (typed or pasted); call `combineShares` → `importVaultKey` → `decryptEntry` for each ciphertext blob → display decrypted vault contents
    - Plaintext never sent to server during reconstruction
    - Import all portal strings (intro, share error, decryption complete, vault-not-released error) from `copy.ts`
  - _Requirements: 12.1–12.6_

- [x] 37. Demo mode components
  - Create `src/client/components/Demo/Outbox.tsx`: fetch and display `demo_outbox` rows ordered by newest first; show recipient, subject, and full body for each; auto-refresh every 2 seconds while mounted
  - Create `src/client/components/Demo/AdvanceClock.tsx`: render "Advance Clock" button; on mount start a `setInterval` calling `POST /api/demo/advance-clock` every 2 seconds; clear interval on unmount; the button also fires the call immediately on click
  - Add demo mode banner: persistent "DEMO MODE — time is compressed" banner on every screen when `owner.demo_mode = 1`
  - _Requirements: 13.1–13.6_

- [x] 38. Judge demo flow
  - Add "Try the demo" button to the sign-in page alongside the magic-link form
  - On click: call `POST /api/demo/create` → receive `ownerId` and `demoPassphrase`
  - Browser-side seeding (all in the browser, never plaintext to server):
    - Generate fresh 256-bit AES-GCM vault key via `generateVaultKey`
    - Derive wrapping key from `"demo-passphrase"` + returned salt via PBKDF2-SHA256 → wrap vault key via `wrapVaultKey` → `PUT /api/settings/vault-key`
    - Encrypt four sample entries (one of each type: Personal Letter, Account Instructions, Personal Wish, Contact Note) via `encryptEntry` → `POST /api/vault/entries` for each
    - Split the vault key into 3 shares (k = 2) for three demo contacts, POST the encrypted shares to `/api/contacts`, and store the plaintext shares in localStorage under `demo-shares:<ownerId>` (demo only)
  - Display persistent banner "JUDGE DEMO — this account and all its data will be deleted after 2 hours."
  - Display vault passphrase prominently: "Vault passphrase: demo-passphrase"
  - _Requirements: 18.1–18.7_

- [x] 39. Checkpoint — full application wired, manual smoke test
  - Run `npx vitest run` and confirm all tests pass
  - Start `npx wrangler dev` locally and manually verify: sign-in flow, vault add/edit/delete, disclaimer modal + footer, input warnings, contact setup, check-in button, demo mode advance clock, outbox, judge demo seeding. Ask the user if any issue arises before proceeding.

- [x] 40. Final checkpoint — deploy and verify live URL
  - Run `npx vitest run` one last time; confirm all tests pass
  - Run `npx wrangler deploy` to push the final build, verify the live URL is accessible, and confirm the judge demo flow works end-to-end. Ask the user if any deployment issue arises.

## Notes

- Property-test sub-tasks (8.1, 10.1, 10.2, 13.1, 13.2, 14.1, 14.2, 14.3, 14.4, 14.5) are required — they are a judging criterion. Route unit-test sub-tasks (19.1, 21.1, 22.1, 23.1, 24.1, 26.1, 27.1) are optional for a faster MVP build.
- Each task references specific requirements for traceability
- Checkpoints (tasks 15, 28, 39, 40) validate incremental progress before moving to the next phase
- The `tick()` function in `src/shared/stateMachine.ts` is intentionally pure (no I/O) so property tests can run 100+ iterations without hitting network or database
- All email sends in both request handlers and the `scheduled()` handler MUST be wrapped in `ctx.waitUntil()` to prevent dropped emails on early isolate termination
- The judge demo seeding path runs entirely in the browser; the server never sees the vault key, the passphrase, or any plaintext entry

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3"] },
    { "id": 2, "tasks": ["4", "5", "6"] },
    { "id": 3, "tasks": ["7"] },
    { "id": 4, "tasks": ["8.1"] },
    { "id": 5, "tasks": ["9"] },
    { "id": 6, "tasks": ["10.1", "10.2", "11", "12"] },
    { "id": 7, "tasks": ["13.1", "13.2", "14.1", "14.2", "14.3", "14.4", "14.5"] },
    { "id": 8, "tasks": ["15"] },
    { "id": 9, "tasks": ["16", "17"] },
    { "id": 10, "tasks": ["18"] },
    { "id": 11, "tasks": ["19.1"] },
    { "id": 12, "tasks": ["20", "21.1", "22.1"] },
    { "id": 13, "tasks": ["23.1", "24.1"] },
    { "id": 14, "tasks": ["25", "26.1", "27.1"] },
    { "id": 15, "tasks": ["28"] },
    { "id": 16, "tasks": ["29", "30", "31"] },
    { "id": 17, "tasks": ["32", "33", "34"] },
    { "id": 18, "tasks": ["35", "36", "37"] },
    { "id": 19, "tasks": ["38"] },
    { "id": 20, "tasks": ["39"] },
    { "id": 21, "tasks": ["40"] }
  ]
}
```
