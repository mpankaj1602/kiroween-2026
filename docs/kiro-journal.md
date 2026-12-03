2026-12-01 | Project scaffold and configuration | features: spec, steering | Used [assets] instead of legacy [site]; Tailwind v4 via @tailwindcss/vite.
2026-12-01 | Cloudflare deployment — hello-world Worker | features: spec, steering | Registered workers.dev subdomain lastwill-exe via API; deployed https://last-will-exe.lastwill-exe.workers.dev.
2026-12-01 | D1 database schema migration | features: spec, steering | Applied to local and remote D1; added three owner_id indexes.
2026-12-01 | Shared TypeScript types | features: spec, steering | lastPingAt only on CheckInState.
2026-12-01 | Pure state machine | features: spec, steering | Added dueAt and pingIgnoreWindowMs helpers (msPerDay/24).
2026-12-01 | Input pattern matchers | features: spec, steering | BIP-39 wordlist embedded so seed detection is exact; client-only module.
2026-12-01 | Crypto utility — hex encoding | features: spec, steering | nothing notable
2026-12-01 | Property test for hex round-trip | features: spec, steering | Property 3 passes (200 runs).
2026-12-01 | Crypto utility — Shamir secret sharing | features: spec, steering | Library is async and Uint8Array-native, so splitKey/combineShares are async and skip hex conversion.
2026-12-01 | Property tests for secret sharing | features: spec, steering | Properties 1, 2 pass (100 runs each); Property 3 passed in task 8.
2026-12-01 | Crypto utility — vault key generation and wrapping | features: spec, steering | Added exportVaultKey/importVaultKey helpers for Shamir splitting.
2026-12-01 | Crypto utility — entry encryption/decryption | features: spec, steering | nothing notable
2026-12-01 | Property tests for encryption | features: spec, steering | Properties 4, 5 pass (100 runs each).
2026-12-01 | Property tests for state machine | features: spec, steering | Properties 6-10 pass; repaired a corrupted stateMachine.ts doc comment that broke parsing.
2026-12-01 | Checkpoint — all property tests green | features: spec, steering | 11/11 tests pass; fixed corrupted types.ts, tsconfig for TS 7, BufferSource typing; tsc clean.
2026-12-02 | Create user-facing copy module | features: spec, steering | Worker imports error strings from copy.ts so API and UI messages match.
2026-12-02 | Worker infrastructure — token utilities and Hono app wiring | features: spec, MCP | Looked up scheduled handler and D1 API in Cloudflare docs; ciphertext stored as base64 text since D1 returns BLOBs as number arrays.
2026-12-02 | Auth middleware | features: spec | Rolling 7-day session expiry updated on each request.
2026-12-02 | Email dispatch module | features: spec, MCP | Done before task 19 because auth needs it. Returns a Promise<DeliveryResult> instead of void; added sendEmailWithRetry (3 attempts, 1s/2s back-off); demo mode needs no key.
2026-12-02 | Auth routes | features: spec, MCP | Added logout; verify claims the link with a conditional UPDATE so a link works once.
2026-12-02 | Settings routes | features: spec, MCP | Added GET /api/me and PUT /api/settings/disclaimer-ack (needed by tasks 29-30); demo-mode block message uses copy.ts.
2026-12-02 | Vault routes | features: spec, MCP | Ciphertext and IV travel as base64 strings and are validated for shape and size only.
2026-12-02 | Contact routes | features: spec, MCP, steering | POST /api/contacts also receives plaintext shares once, to email them (Req 6.4); they are never written to D1. Data-policy: no share reaches the AI.
2026-12-02 | Check-in routes and Cron job | features: spec, MCP | Added migrations/0002_cron_errors.sql (spec says log failures to D1 but had no table), APP_URL var for Cron links, demo check-in links last at least 1 h.
2026-12-02 | Proof-of-life ping route | features: spec, MCP | Ping time is recorded in every non-RELEASED state; only ACTIVE/OVERDUE can change state, via tick(). Rate window is msPerDay/24.
2026-12-02 | Release routes | features: spec, MCP, steering | Release link marks used_at on first fetch but allows re-fetch for 1 h so a reload does not strand a contact (Req 12.6 allows this reading). Error copy follows the calm release tone.
2026-12-02 | Demo routes | features: spec, MCP | Demo accounts start with a 7-day interval; advance-clock rejects non-demo owners; live demo accounts capped at 300; cleanup job already runs from scheduled().
2026-12-02 | Checkpoint — all backend routes complete, all tests pass | features: spec, MCP | 11/11 property tests pass; local wrangler dev smoke test ran demo create -> release end to end; fixed check-in after RELEASED returning a false welcome (now 409).
2026-12-02 | React app scaffold and vault key hook | features: spec, steering | Added react-router-dom, shared api helper, sign-in page, passphrase gate; bad magic links redirect to /?error=link for browsers.
2026-12-02 | Disclaimer components | features: spec, steering | Renders DISCLAIMER.md via ?raw import with a small markdown renderer; first-save reminder is once per browser session (sessionStorage).
2026-12-02 | Input warning component | features: spec, steering | Warning text comes from COPY.inputWarning (data-policy wording).
2026-12-02 | Vault editor component | features: spec, steering | Entry plaintext is JSON {title, body}, encrypted in the browser; first-save reminder wired through useFirstSaveReminder.
2026-12-02 | Contact setup component | features: spec, steering | Uses mailto: in the browser (see commit 'Shares never leave the browser'); key rotation, share encryption and re-wrap go in one atomic POST /api/contacts with a rekey block; owner re-enters passphrase, verified by unwrap before anything is replaced.
2026-12-02 | Check-in banner component | features: spec, steering | Grace countdown is graceStartAt + interval; useMe polls every 3s so the banner follows demo clock advances; interval and demo-mode controls added as SettingsPanel.
2026-12-02 | Proof-of-life ping UI | features: spec, steering | Ping URL lives only in component state and is blurred after copy; the simulate button needs a freshly generated link because the server keeps only a token hash.
2026-12-02 | Release portal component | features: spec, steering | Calm tone with no ghost; k share fields come from thresholdK, shares are combined and entries decrypted in the browser only; demo shares are read from localStorage when verify returns demoOwnerId.
2026-12-02 | Demo mode components | features: spec, steering | Outbox and AdvanceClock both poll every 2s while mounted and render on the vault page in demo mode; the banner component already existed from the scaffold.
2026-12-02 | Judge demo flow | features: spec, steering | Seeding runs wholly in the browser (key, wrap, four entries, 2-of-3 shares) and the demo contacts use .invalid addresses; the passphrase hint is shown by the existing passphrase gate.
2026-12-02 | Checkpoint — full application wired, manual smoke test | features: spec | 11 vitest tests pass; a scripted Chrome run against local wrangler dev covered judge demo, seeding, clock advance to release, outbox, demo shares and portal decryption; manual sign-in, vault edit/delete and input warnings were not exercised.
2026-12-02 | Final checkpoint — deploy and verify live URL | features: spec | Deployed with wrangler and ran the judge demo through release and portal decryption on the live URL (second run; the first read the outbox before the release emails had landed).
2026-12-03 | Spec 2 task 1: Shared entry types, release filter and spec 1 changes | features: spec, steering | Bucket rows reuse vault_entries; both release routes now filter through one tested allowlist, and the bucket cap is a single conditional insert.
2026-12-03 | Spec 2 task 2: Calavera templates and component | features: spec, steering | 13 templates in copy.ts; the property test runs 500 hostile names (newlines, braces, 300 emoji) through every template and checks 4–6 lines of at most 120 characters.
2026-12-03 | Spec 2 task 3: "Before I die I want to…" list | features: spec, steering | Items are encrypted bucket rows; ticking done re-encrypts the row, and the first-save disclaimer reminder and input warnings apply as for vault entries.
2026-12-03 | Spec 2 task 4: Rule_Drill and Death Drill screen | features: spec, steering | The rule drill reads only entry types and AI flags; the property test shuffles inputs and adds bucket rows to show the output never changes.
2026-12-03 | Spec 2 task 5: AI provider, quota and routes | features: spec, steering | Groq gpt-oss-20b with strict JSON Schema by default; locally there is no key, so a scripted check confirmed both routes answer "unconfigured" and reject unflagged, mistyped and oversized requests.
2026-12-03 | Spec 2 task 6: Judge demo seed and judge guide | features: spec, steering | A headless Chrome run on local wrangler dev went from Try the demo to a template calavera and the rule drill (one-account gap, closing line naming both bucket items) with AI correctly falling back.
2026-12-03 | Spec 2 task 7: Deploy and live check | features: spec, steering | Live: AI calavera and the bank/insurer drill gaps each appeared, and tail showed only logAiError lines; the first run made the drill suggest storing account numbers, so a credential filter was added, but Groq output then failed validation in about half the runs (fallbacks worked every time).
2026-12-03 | Spec 2 task 9: Demo clock waits for the judge | features: spec, steering | Headless Chrome locally: after 30 s on the disclaimer the vault was still active, the pre-filled passphrase unlocked it, the vault released 22 s after Start the clock, and Start a fresh demo opened a new vault.
