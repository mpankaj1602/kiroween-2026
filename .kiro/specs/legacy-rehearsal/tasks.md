# Implementation Plan: Legacy Rehearsal (spec 2)

## Overview

The non-AI path comes first (templates, bucket list, Rule_Drill, Death Drill screen), then the AI routes and
provider, then the demo seed and judge guide, then the deploy. The release-portal executor is optional and last.
Every task leaves the app working without AI. No task creates, reads or requires `.dev.vars`; local runs use the
non-AI fallback, and real Groq calls are tested only on the deployed Worker.

Tasks marked `*` are optional.

## Tasks

- [x] 1. Shared entry types, release filter and spec 1 changes
  - Create `src/shared/entryTypes.ts` (`ESTATE_TYPES`, `BUCKET`, `EstateType`, `isEstateType`)
  - Create `src/shared/releaseFilter.ts` (`releasableRows`, allowlist on estate types, order preserved)
  - 14.1: `vault.ts` accepts `bucket`; conditional insert caps bucket rows at 10 (409 `COPY.errors.bucketFull`);
    `PUT` cannot change `entry_type` to or from `bucket`
  - 14.4: `POST /api/vault/entries` accepts a past `createdAt` for `bucket` rows on demo accounts only
  - 14.2: both release routes use `releasableRows` (entry count and entries)
  - 14.3: `VaultEditor` hides `bucket` rows and opens a new draft from `?new=<type>`
  - 14.5: `GET /api/checkin/verify` returns `displayName`
  - 14.7: `POST /api/demo/create` sets `display_name` to `'Alex'`
  - Add `COPY.errors.bucketFull`
  - _Requirements: 4.1, 4.7, 4.8, 14.1–14.5, 14.7_

- [x] 1.1 Property 4: release filter drops every bucket row
  - `test/properties/releaseFilter.test.ts`; plus a source check that both release routes import `releasableRows`
  - _Requirements: 13.4_

- [x] 2. Calavera templates and component
  - `COPY.calavera`: credit, fallback name, copy labels, AI disclosure, at least 12 templates (≥ 6 `none`,
    ≥ 4 `item`, ≥ 2 `count`)
  - `src/client/lib/calavera.ts`: `sanitizeName`, `renderCalavera` (single-pass substitution), `pickTemplate`
    (no repeat of the last ID), `templatesFor`
  - `components/Calavera.tsx`: lines as text nodes, credit, Copy button with inline confirmation, last ID in
    `localStorage`
  - Show it after "Check in now" in `CheckInBanner` (with the AI disclosure line) and on `CheckinVerify` (locked,
    `none` templates only)
  - _Requirements: 1.1–1.7, 2.1–2.6_

- [x] 2.1 Property 3: every template renders for any name
  - `test/properties/calavera.test.ts`
  - _Requirements: 13.3_

- [x] 3. "Before I die I want to…" list
  - `COPY.bucket` (heading, empty state, placeholder, ticks, AI notice incl. display name, days-since, full)
  - `components/BucketList.tsx`: add, edit, delete, done tick, "AI may use this" tick, days since written, 140-char
    limit, `InputWarning`; encrypted `{ text, done }` through spec 1 vault routes
  - Mount in `VaultPage`; Calavera item and count templates read the unlocked list
  - _Requirements: 2.2, 2.3, 4.1–4.6_

- [x] 4. Rule_Drill and Death Drill screen (no AI yet)
  - `COPY.drill` (button, headings, gap texts, rule stories per lead gap, flag note, closing lines)
  - `src/client/lib/ruleDrill.ts` and `src/client/lib/drill.ts` (`mergeGaps`, `closingLine`, `gapHref`)
  - `components/DeathDrill.tsx` (`id="drill"`): Day 1/3/7/30, gap links built from `entryType` only, closing line
    from all unfinished items; mount in `VaultPage`
  - _Requirements: 5.1, 5.3–5.8, 6.1–6.6_

- [x] 4.1 Property 2: Rule_Drill is deterministic and complete
  - `test/properties/ruleDrill.test.ts`
  - _Requirements: 13.2_

- [x] 5. AI provider, quota and routes
  - `src/shared/aiTypes.ts`, `src/shared/aiValidate.ts`
  - `migrations/0003_ai_usage.sql`; `src/worker/lib/aiQuota.ts`
  - `src/worker/lib/aiProvider.ts` (Groq default, Workers AI by `AI_PROVIDER`, 8 s timeout, `null` when
    unconfigured), `aiPrompts.ts`, `aiLog.ts`; `env.ts` fields; `[ai]` binding in `wrangler.toml` (check that
    `wrangler dev` still starts)
  - `src/worker/routes/ai.ts`: size check, quota, ID check, display name from D1, provider, validation
  - `src/client/lib/aiRequest.ts` (`buildAiRequest`, `decryptFlagged`, `postAi` with 10 s timeout)
  - Wire the AI Calavera into `Calavera.tsx` and the AI drill into `DeathDrill.tsx`, with `COPY.ai.fallback`
    messages
  - _Requirements: 3.1–3.3, 5.2, 7.1–7.6, 8.1–8.4, 9.1–9.4, 10.1–10.5, 11.1–11.2_

- [x] 5.1 Property 1: AI request contains only flagged rows
  - `test/properties/aiRequest.test.ts`, plus the `decryptFlagged` example test
  - _Requirements: 13.1_

- [x] 5.2 Validator unit tests
  - `test/aiValidate.test.ts`: boundary lengths, 3 and 7 lines, a ninth gap, an unknown `entryType`, missing Day
    section, non-object input, extra keys; plus `mergeGaps`, `closingLine`, `selectProvider` without a key
  - _Requirements: 8.2, 8.3_

- [ ]* 5.3 Route tests for the AI routes and bucket cap (local, no provider)
  - _Requirements: 7.4, 7.6, 9.3, 10.4, 14.1_

- [ ]* 5.4 `consumeQuota` window-reset test against D1
  - _Requirements: 10.1–10.3_

- [x] 6. Judge demo seed and judge guide
  - Rewrite `DEMO_CONTENT` around the parents-abroad story with per-type AI flags; two bucket items with past
    `createdAt`; update `seedDemo.ts`
  - `COPY.judgeGuide` and `components/Demo/JudgeGuide.tsx` on `VaultPage` in demo mode; `id="checkin"` on the
    check-in banner
  - _Requirements: 12.1–12.6, 14.6_

- [x] 7. Deploy and live check
  - Apply migration 0003 to the remote D1, build, `wrangler deploy`
  - Live: Try the demo → check in → AI calavera appears; Rehearse my death → bank and insurer gaps appear;
    `wrangler tail` shows only `logAiError` lines from AI code
  - _Requirements: 9.2, 9.3_

- [ ]* 8. Optional: executor on the Release portal
  - `POST /api/release/executor` (release link + RELEASED, ID checks, quota, calm prompt, validation) and a "Help me
    with the next steps" panel on the release portal with a rule-based fallback checklist
  - _Requirements: 15.1–15.3_

- [x] 9. Demo clock waits for the judge
  - `AdvanceClock` paused on mount; "Start the clock" / "Pause the clock" toggle; manual "Advance clock" kept
  - Update `COPY.demo.advanceExplain` and judge guide step 3
  - RELEASED demo vault: "Start a fresh demo" on the check-in card
  - Demo mode: passphrase field pre-filled
  - Change 14.8; correct spec 1 Requirement 13.5 and the spec 1 `AdvanceClock` design row
  - _Requirements: 12.6, 14.8, 16.1–16.5_

- [ ] 10. AI reject reasons and one retry
  - Validators return a reason code; `logAiError` class becomes `invalid_output:<reason>`
  - Deploy; measure 10 drills and 10 calaveras on fresh live demo accounts; count classes in `wrangler tail`
  - Then: lower prompt targets, one in-request retry inside a 9 s budget (quota counted once), lower drill
    `maxTokens` if 429s appear; re-measure; target ≥ 9/10 each; before and after counts in the journal
  - _Requirements: 8.6, 9.4–9.6_

- [ ] 11. Filter device-access gaps
  - Extend `CREDENTIAL_ASK` to unlocking, accessing or getting into a phone, app or device; matching prompt rule;
    validator test; deploy; judge flow in a browser with a 30-second pause on the disclaimer, then check in and
    confirm a calavera appears
  - _Requirements: 8.5_
