# Implementation Plan: owner-redesign (spec 4)

## Overview

The plan builds the visual system first, then the frame and routes, the status rail and dock, and the views one at a time. The two server changes come next, then the release portal, the demo disclaimer fold and verification. Each task leaves the app working. Existing components are moved into the new routes in task 2 and replaced or restyled in later tasks.

All work is on the `redesign` branch. Commit each task as "Spec 4 task N: <title>" with its journal line in `docs/kiro-journal.md`. Stage files by name. Never stage `design-ref/`, `reports/` or `research_notes/`. Do not deploy. Apply migration `0004` locally only.

## Tasks

- [x] 1. Design tokens and base styles
  - `npm install @fontsource-variable/fraunces @fontsource/atkinson-hyperlegible`. These are the only new dependencies. Check the exact CSS file names for the full axes (`wght`, `opsz`, `SOFT`), roman and italic, then import them and Atkinson 400, 700 and 400 italic in `src/client/main.tsx`.
  - `src/client/index.css`: the `@theme` block from the design (colours, fonts, radii, shadows) next to Tailwind's defaults. Base `body` font and colour, the `soft` utility, the focus ring rule (jade, 3 px, offset 2 px), the keyframes and classes `flicker` (1.6 s), `candle--relight` (500 ms) and `card-in` (200 ms), and one reduced-motion block covering every motion class, old and new.
  - Create `components/Visual/PapelPicado.tsx`, ported from `B-Desktop-Trial.dc.html` (`aria-hidden`, still).
  - Rework `components/Visual/Candle.tsx` into the design SVG. Wax and flame use a `translateY` inside a `clipPath`, with sizes `rail`, `dock` and `card`. It keeps `candleView`, `data-testid="candle"` and `data-mode`, and takes a `relight` prop (a check-in counter) that runs `.candle--relight` once.
  - Create `lib/marigolds.ts` and `components/Visual/Marigolds.tsx`, and `test/marigolds.test.ts` (unit and `fast-check`).
  - Create `components/Visual/candleShapes.ts` (shared outline paths) and restyle `GhostSvg.tsx` to the design ghost.
  - Put the new candle and marigolds in the existing `CheckInBanner` so the change is visible now (count `me.checkin.checkinCount ?? 0`).
  - _Requirements: 5.2, 5.3, 6.1, 6.3, 6.4, 6.5, 7.1, 7.2, 8.1–8.5, 27.1, 27.2_

- [x] 2. App shell and routes
  - `App.tsx`: the route table from the design, `OwnerLayout` with `<Outlet/>`, redirects (`/vault?new=T`, `/demo/outbox`, `/demo`, unknown paths, signed out to `/signin` keeping `error`), and `/signin` for `SignIn`.
  - Create `owner/OwnerProvider.tsx` and the hooks `useBreakpoint`, `useEntryMeta`, `useContacts`, `useDemoClock` (logic from `AdvanceClock`), `useOutbox`, `useAnnouncer`. Lift `useVaultKey` into the provider and add `lock()`.
  - Create `components/Frame/`: `OwnerFrame` (DOM order, the CSS `order` and sticky rules, the hide-while-typing rule, the short-viewport rule, grain and glow background), `SkipLinks`, `Header` (desktop nav with the Outbox count, lock state and "Lock now", the account menu; the phone header with the (i) link), `TabBar`, `DemoBanner` (replaces `Banners.tsx`, with "Start a fresh demo" and "Make a real account"), `DisclaimerLine` and the three live regions.
  - Focus moves to the view's h1 on every route change.
  - For now, place the existing components in the new views: Home gets `GhostGuide` and `CheckInBanner`; `/vault` gets `PassphraseGate`, `VaultEditor`, `BucketList` and `DeathDrill`; `/keepers` gets `ContactSetup`; `/settings` gets `SettingsPanel` and `PingPanel`; `/outbox` gets `Outbox`. The disclaimer modal is restyled in `OwnerLayout`. Remove `VaultPage.tsx` and `DemoPage.tsx`.
  - _Requirements: 1.1, 9.1–9.8, 12.1, 12.2, 20.3, 25.2, 25.3, 26.1–26.4_

- [x] 3. Status rail and status dock
  - Create `lib/schedule.ts` and `lib/clockReadout.ts` with `test/schedule.test.ts` and `test/clockReadout.test.ts`. Add `formatEventDate` to `lib/format.ts`.
  - Moved up because the dock needs them: `lib/lineGeometry.ts` with `test/lineGeometry.test.ts` (from task 4, for the mini line), and the message kinds and day labels of `lib/outboxRows.ts` with `test/outboxRows.test.ts` (from task 6, for the latest-message line).
  - Split `Calavera.tsx` into `useCalavera` (the logic unchanged) and its view. Create the `useCalaveraSlot` state in the provider.
  - Create `components/Status/`: `StatusRail` and `StatusDock` (one rendered, chosen by the breakpoint), `StateHeading` (name, icon, eyebrow, the status live region, `data-testid="checkin-state"`), `NextEvents`, `CheckInButton` ("Checking in…", success effects, focus to the result, polite message, inline error), `CalaveraSlot` (rail card or phone result card, Copy, Close, Escape, the "Your calavera" link, the milestone header), `ClockControls` (Start/Pause, Advance clock, "Day N of T", "1 day = 1 second", pause at RELEASED, `data-testid="clock-paused"` label), `LatestMessage` and `MiniLine`.
  - Follow the dock state table, and send presses on the dock's state area to Home.
  - Remove `CheckInBanner.tsx` and `Demo/AdvanceClock.tsx`, and their places in the views.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.3, 4.1, 4.3, 4.4, 8.2, 10.1–10.8, 11.1–11.7, 12.3–12.6_

- [x] 4. Home
  - Phone status block: h1 state name, next due, the bar with `role="meter"`, "N of M days left", "Every M days · Change", the mini line.
  - Create `lib/lineGeometry.ts` with `test/lineGeometry.test.ts`, and `components/Home/ToScaleLine.tsx` (desktop, geometry and colours from the design, emails above the line, marigolds, "You are here", three dashed Keeper_Candles, labelled breaks, the visually hidden `<ol>`).
  - `WhatHappensNext` (phone text list), `AlreadyHappened` (dated past events, marigolds, count).
  - Create `lib/guideProgress.ts` with `test/guideProgress.test.ts`. Rework `Demo/DemoGuide.tsx` into the design guide (ghost, "Try this", "Step N of 3", chips, question and instruction, step 2 link, step 3 sub-ticks, "That's the whole cycle.", "Hide the ghost" and "Show the ghost" in `localStorage`), keeping `data-testid` `demo-guide` and `ghost-guide`.
  - Create `Home/SetupChecklist.tsx` (two items pre-ticked, four steps from `currentSetupStep` with the entry count from `useEntryMeta`, links, "Keep 30 days", hideable) to replace `GhostGuide.tsx`, which is then removed.
  - Demo Home: `OutboxPreview` (3 rows desktop, 4 phone, "All messages (N)") and `CalaveraCard` ("From step 1", "Show it again").
  - Desktop layouts from the design, with a visually hidden h1 "Home".
  - _Requirements: 1.2, 1.3, 2.1, 3.1, 3.2, 3.4, 4.5, 13.1–13.6, 14.1–14.7, 15.1–15.5, 19.6, 25.5_

- [x] 5. Vault
  - `pages/VaultLayout.tsx`: the desktop list column and detail pane, stacked phone screens with the "Your vault" back link, and the `/vault?new=T` redirect.
  - Create `Vault/UnlockBar.tsx` from `PassphraseGate` (inline, setup mode, intent label, demo pre-fill as dots, "Why do I need this?", inline error with focus back to the field).
  - Split `VaultEditor.tsx` into `Vault/EntryList.tsx` (type groups, counts, "+", gap badges, `vault-entry`) and `Vault/EntryEditor.tsx` (`/vault/new?type=T`, `/vault/:id`, unknown type or id, input warnings, first-save reminder, AI flag, save, edit, delete, "Suggested by the Death Drill" and "Back to the report").
  - Rework `DeathDrill.tsx` into `Vault/DrillReport.tsx` from `B-Phone-Vault`, keeping the logic. The report goes into `useDrillReport` and is cleared on lock. Add the "AI read N of M" note from the metadata. Gaps link with `drillGapHref` (add it to `lib/drill.ts` with `test/drillLinks.test.ts`). After a save from a gap, show "Added: <title>. Rehearse again to refresh." with focus on it.
  - Restyle `BucketList.tsx` for the list column (`bucket-item` kept).
  - On phones, put the disclaimer line at the end of the vault content.
  - _Requirements: 3.1, 3.2, 4.2, 16.1–16.10, 20.2_

- [x] 6. Keepers, Settings, Outbox and the disclaimer page
  - `pages/KeepersPage.tsx`: `ContactSetup` restyled, with the threshold in words, one row per keeper, "What they get, and when" from the Schedule, and the Unlock_Bar (`contact-list` kept).
  - `pages/SettingsPage.tsx`: rhythm (`id="rhythm"`), the demo toggle, the disclaimer, `<details>` Advanced holding `PingPanel` restyled, and Sign out (`POST /api/auth/logout`, `lock()`, `/signin`).
  - Create `lib/outboxRows.ts` with `test/outboxRows.test.ts`. `pages/OutboxPage.tsx` from `Outbox.tsx`: day rings, recipient, subject, "New", "Read" disclosure, "Open <keeper>'s link", the "Next, only if nobody checks in" footer, `markSeen`, the not-demo message, `outbox-message` kept.
  - `pages/DisclaimerPage.tsx`: public, owner look, `DisclaimerText`, Back.
  - _Requirements: 17.1–17.4, 18.1–18.3, 19.1–19.8, 20.1, 20.2_

- [x] 7. Check-in link page, POST verify and `checkin_count`
  - `migrations/0004_checkin_count.sql`, then apply it locally with `npx wrangler d1 migrations apply last-will-exe --local`.
  - `src/worker/lib/db.ts`: `incrementCheckinCountStatement` and `getCheckinStateAndCount`. `routes/checkin.ts`: `recordCheckin` batches the state save and the increment, and verify becomes POST with `{ token }` in the body. `routes/settings.ts`: `/api/me` returns `checkin.checkinCount`. `src/client/api.ts`: add `checkinCount` to `CheckinInfo`.
  - Create `test/checkinVerify.test.ts` with the D1 stub (the cases in the design).
  - Rework `pages/CheckinVerify.tsx`: no API call on load; "Yes, I'm still here" sends the POST; working, success (template calavera, due date, "Back to your vault") and error states; the disclaimer line; the papel picado strip.
  - _Requirements: 21.1–21.9, 22.1–22.4, 29.1_

- [x] 8. Restyle the release portal in the calm register
  - `ReleasePage.tsx` and `ShareCollector.tsx` from `B-Phone-Release.dc.html`: header mark, copy, labelled share fields, "Share entered", help `<details>`, the sticky footer, the enabled "Open the vault" with the missing-share message and focus, the reading view grouped by type, the demo fill kept, the calm allowlist kept.
  - `MemorialCandles.tsx` redrawn on `candleShapes.ts` in the light colours (lit flame and halo, dashed unlit outline, the 600 ms fade kept), with all `memorial-*` test ids kept.
  - `copy.ts`: "Take your time." in `release.intro`, plus the new calm strings.
  - Remove Tailwind's default palette (`--color-*: initial`), check that `transparent` and `current` still work, and replace every leftover default class in `src/client`. Create `test/designTokens.test.ts`.
  - _Requirements: 5.1, 5.4, 6.2, 23.1–23.8, 27.3, 28.2_

- [x] 9. Fold the demo disclaimer into "Try the demo"
  - Restyle `SignIn.tsx` in the owner look, with the papel picado strip and "Try the demo" as an equal second path. Put the one-line disclaimer and a "Read the full disclaimer" link (to `/disclaimer`) directly above "Try the demo".
  - After `createAndSeedDemo()` resolves, from sign-in and from "Start a fresh demo" alike, call `PUT /api/settings/disclaimer-ack`, then load `/`. Real accounts keep the modal.
  - _Requirements: 12.6, 24.1–24.3, 20.3_

- [x] 10. Verify
  - Run `npx vitest run`, `npx tsc --noEmit` and `npm run build`. Check that `dist` makes no request to Google font hosts.
  - Run `npx wrangler dev` with the local database, and drive local Chrome (headless, through the DevTools protocol, with a throwaway script outside the repo):
    - at 1280×900 and 390×844, each with reduced motion off and on: the demo from "Try the demo" through step 1 (calavera), step 2 (unlock and Death Drill, gap link to the editor and back), step 3 (clock to Released, Outbox, "Open keeper-one's link", "Fill in the demo shares", Open the vault), and a check-in link opened (no check-in) then pressed (check-in);
    - one keyboard-only pass through the same flow at 1280×900.
  - Measure and report: Home `scrollHeight` at both sizes; whether the state name and "Check in now" are on the first screen at both sizes (and at 375×667); the scrolls needed per demo step (target 0 on desktop, at most 1 on a phone); that the flicker, relight and fades are absent with reduced motion; that no request goes to a Google host.
  - Write the numbers into the journal line, and list any requirement not met in the report.
  - _Requirements: 1.2, 1.3, 2.1, 3.1, 3.2, 25.1–25.4, 27.2, 29.2, 29.5_
- [x] 11. Compact reward in the status rail
  - Measured problem: at 1280×900 "Check in now" opened the full calavera inside the rail, which pushed the status word and the demo clock below the screen ("Start the clock" at y = 1,113) and scrolled the status word off the top of the rail while the clock ran. Overdue already overflowed the rail by 6 px, or 26 px with the clock paused, with no calavera open.
  - `Status/StatusPanel.tsx`: replace the rail's calavera slot with one row in the helper's place under the button, shown after a check-in while the state is ACTIVE: "Welcome back. Your calavera is ready." and a "Read it" link to `/`. Focus moves to the row after a check-in. The rail never renders the poem. The phone dock's result card stays as it is.
  - `hooks/useCheckIn.ts`: `reveal()`, `revealTick` and `takeReveal()`, so the Home card takes focus once per "Read it" or "Show it again", also after a route change.
  - `Home/CalaveraCard.tsx`: opens by itself after a check-in with the full calavera (`CalaveraView` as an h2, Copy) and Close; closed, it is the small card with "Show it again". Desktop Home for a real account shows it under "Already happened" after a check-in. On demo Home the card's column widens to 380 px while open, and `OutboxPreview` drops to 2 rows and the short note, so Home stays at 900 px.
  - Rail height: render the check-in error wrapper only when there is an error, and drop the clock's sentence under the readout (`status.clockPausedLine`, `demo.clockRunning`), which repeated "Running" and the guide's step 3.
  - `copy.ts`: `status.rewardReady` and `status.readIt`; `status.checkedIn` now ends "Your calavera is ready."
  - Check in headless Chrome (throwaway script outside the repo): at 1280×900, from "Try the demo" through the check-in, the Death Drill and the clock to Released, sample the rail every 200 ms. The rail's `scrollHeight` must not exceed its `clientHeight`, `scrollTop` must stay 0, and the status word, "Check in now" and "Start the clock" or "Pause the clock" must sit inside both the rail and the viewport. Home stays at most 900 px and the poem is never in the rail. Repeat with reduced motion, at 390×844, for a real account and with the keyboard only.
  - _Requirements: 1.2, 3.1, 10.1, 10.9, 11.2–11.5_
- [x] 12. Back to the demo from the portal
  - Problem: a visitor who opened a keeper's link from the demo outbox landed on the release portal with no way back except the browser's Back button.
  - `pages/ReleasePage.tsx`: for a demo vault, a calm bar at the top in the calm register: "Demo: this is what a keeper would see." and a "Back to the demo" link to `/`. No ghost and no jokes. It stays on the reading view.
  - `Release/ShareCollector.tsx`: an `onDemo` callback, called when the verify response has `demoOwnerId`. Only throwaway demo vaults expose it, so real vaults never show the bar. No server change.
  - `copy.ts`: `release.demoBar` and `release.backToDemo`.
  - Check in headless Chrome at 1280×900 and 390×844: after the demo release, a keeper's link from the outbox shows the bar as the page's first element, the bar stays after "Open the vault", and "Back to the demo" lands on the owner's Home.
  - _Requirements: 23.5, 23.9_

## Notes

- No optional sub-tasks.
- `copy.ts` is large and shared. Add new blocks rather than rewriting old ones, and re-read it before each edit.
- `test/aiValidate.test.ts` still checks `gapHref('contact')` returns `/vault?new=contact`. That link keeps working through the redirect, and gap buttons use `drillGapHref`.
- The `spec-task-journal` hook may also append a line. Check for duplicates before each commit.
