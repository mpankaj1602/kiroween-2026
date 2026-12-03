# Implementation Plan: Haunted UI (spec 3)

## Overview

Client-only visual polish: shared styles first, then the candle and the demo clock change, then the ghost guide, the memorial candles, the error rewrite, and a deploy with browser checks. Each task leaves the app working. No task adds a package, route, migration or network request, and none creates, reads or requires `.dev.vars`.

Commit each task as "Spec 3 task N: <title>" with its journal line in `docs/kiro-journal.md`. Stage files by name.

## Tasks

- [x] 1. Shared styles: motion, reduced motion and focus
  - `src/client/index.css`: keyframes `ghost-float` (4 s), `flicker` (about 0.9 s, uneven steps), `memorial-light` (600 ms fade); classes `.ghost-float`, `.flame--unsteady`, `.memorial-flame`, `.wax` (height transition 1 s linear); one `@media (prefers-reduced-motion: reduce)` block that sets `animation: none; transition: none` on all of them
  - `src/client/components/Shell.tsx`: `inputClass`, `buttonClass` and `ghostButtonClass` use `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400` (inputs drop `focus:outline-none`)
  - _Requirements: 4.1, 5.1, 6.1, 6.3, 6.4_

- [x] 2. Candle functions and tests
  - Create `src/client/lib/candle.ts`: `candleFraction`, `candleMode`, `candleView` (paused rule: demo mode, clock not running, state ACTIVE gives full candle)
  - Create `test/candle.test.ts`: unit cases (range, zero span, past due, mode per state, 7-day demo interval burns in about 7 s, paused view) and a `fast-check` property (fraction is within 0 and 1 and never rises as `now` increases)
  - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.10, 2.12, 8.8_

- [ ] 3. Candle in the check-in banner and the shared demo clock state
  - Create `src/client/components/Visual/Candle.tsx` (wax div plus inline SVG flame; `aria-hidden`; steady, unsteady and out flames; the unsteady flame has a jagged outline and rose colour so it differs without motion)
  - `CheckInBanner`: render the candle from `candleView`; when paused show `COPY.candle.pausedLabel` instead of the countdown; move the AI disclosure line to `text-slate-400`; new optional prop `clockRunning`
  - `AdvanceClock`: controlled by `running` and `onRunningChange` props; "Start the clock" first calls `POST /api/checkin` (no calavera), awaits the refresh, then sets running; on failure stay paused and show the error
  - `VaultPage` holds `clockRunning` and passes it to both; `onChanged` returns the refresh promise; `DemoPage` holds its own state
  - `copy.ts`: `candle.pausedLabel`
  - _Requirements: 2.1, 2.6, 2.7, 2.9, 2.10, 2.12, 2.13, 2.14, 4.1, 5.3_

- [ ] 4. Ghost guide: setup mode
  - Create `src/client/lib/setupSteps.ts` and `test/setupSteps.test.ts`
  - Create `src/client/components/Visual/GhostSvg.tsx` and `GhostGuide.tsx` (step label "Step N of 4", polite live region, dismiss in `sessionStorage`, "Show me" scrolls to the target, step 4 "Keep 30 days" writes the `localStorage` key)
  - `VaultEditor`: optional `onCount` prop, called after load, save and delete; `VaultPage` holds `entryCount` and renders `GhostGuide` in place of the `JudgeGuide` line
  - Add ids to the passphrase card, contact card and `SettingsPanel` card
  - `copy.ts`: `ghost` block (setup lines, labels)
  - _Requirements: 1.1–1.8, 5.1–5.5, 6.1_

- [ ] 5. Ghost guide: demo mode
  - `JudgeGuide`: new `embedded` prop (no own Card, no heading emoji); `data-testid` and "Show me" buttons unchanged
  - `GhostGuide` in demo mode: ghost, `ghost.demo.intro`, "Step N of 3" labels from `COPY.judgeGuide.steps`, dismiss hides the hosted card
  - `copy.ts`: `ghost.demo`
  - _Requirements: 1.9, 1.10, 1.11_

- [ ] 6. Memorial candles on the release portal
  - Create `src/client/components/Release/MemorialCandles.tsx` (k candles, lit by count, polite live region "N of k candles lit", no flicker, calm colours from the contrast table)
  - `ShareCollector`: render it from the existing `need` and `have`; portal buttons and textarea use the calm focus ring
  - `copy.ts`: `memorial` block
  - _Requirements: 3.1–3.7, 4.4, 5.1, 5.4_

- [ ] 7. Mischievous owner errors and calm release errors
  - `copy.ts`: rewrite the owner `COPY.errors` values per the design table (`alreadyReleased`, `shareInvalid`, `vaultNotReleased`, `releaseLinkInvalid` unchanged); add `releaseErrors`
  - `ShareCollector`: use `releaseErrors` for status 0, status 500 and above, and decrypt failures
  - Create `test/copyErrors.test.ts` (exhaustive key classification, no joke words on the release side, at least two sentences per owner string)
  - _Requirements: 7.1–7.8_

- [ ] 8. Deploy and verify
  - `npx vitest run`, `tsc --noEmit`, `npm run build`, `npx wrangler deploy`
  - On the live URL in a browser, run the judge flow with reduced motion off and on, and one keyboard-only pass; confirm the demo candle (full while paused, about 7 s after Start the clock, flicker, out at Released), the demo ghost, the portal candles and a calm portal error
  - _Requirements: 2.9, 2.10, 2.13, 5.1, 6.1, 8.3_

## Notes

- No optional sub-tasks.
- `copy.ts` is also edited by other work. Edit it in new blocks and re-read it before each edit.
- Requirement 8.7 asked for the maintainer's go-ahead before running tasks. It was given when the design was approved.
