# Implementation Plan: demo-tour (spec 5)

## Overview

Part A (tasks 1 to 3) goes on `main` and is deployed before Part B starts, so the fixes go live early. Part B (tasks 4 to 8) goes on the branch `tour`, created from `main` after Part A ships, and is fast-forwarded into `main` at the end.

Commit each task as "Spec 5 task N: <title>" with its journal line in `docs/kiro-journal.md`. Stage files by name. Never stage `design-ref/`, `reports/` or `research_notes/`. Do not push.

## Tasks

### Part A: on `main`, then deploy

- [x] 1. Starting the demo clock is not a check-in
  - `routes/checkin.ts`: export `recordCheckin(env, ownerId, { count })`; `/api/checkin` and the check-in link keep `count: true`.
  - `routes/demo.ts`: `POST /api/demo/restart-clock` (requireAuth; 400 outside demo mode, 409 when released, 404 with no state).
  - `hooks/useDemoClock.ts`: `start()` posts `restart-clock`.
  - `test/demoRestartClock.test.ts`: restart leaves the count unchanged and resets the countdown; a real check-in still adds 1; a non-demo owner gets 400; a released vault gets 409.
  - _Requirements: 1.1–1.4_
- [x] 2. Phone calavera card closes on route change
  - `Status/StatusPanel.tsx`: `StatusDock` closes the Result_Card when the pathname changes, without the Escape focus restore.
  - _Requirements: 2.1_
- [x] 3. Demo outbox: real links and the share emails
  - `lib/outboxRows.ts`: `releaseLinkParts(body)`, with tests in `test/outboxRows.test.ts`; `keeperName` removed with its button.
  - `lib/shareEmails.ts`: `readDemoShares`, `shareEmails`, `copyShare`, with `test/shareEmails.test.ts` (no request body holds a share; a fast-check property for the rows).
  - `pages/OutboxPage.tsx`: release bodies shown at once with real links (`target="_blank" rel="noopener"`, marking `openedLink`); the "Open <keeper>'s link" button removed; Share_Email rows (`outbox-share`, "Setup", the label, "Read", "Copy share" announcing "Share copied.") or the one-line fallback.
  - `copy.ts`: the new outbox strings, `release.demoBar(k)`; remove `outbox.openLink`.
  - `Release/ShareCollector.tsx`, `pages/ReleasePage.tsx`: the new bar text.
  - Ship: tests, `tsc`, build, `npx wrangler deploy` (no migration), and a live smoke test (one check-in plus "Start the clock" reads "1 check-in"; the release link opens a new tab; two shares copied from the outbox open the vault).
  - _Requirements: 3.1–3.4, 4.1–4.5, 5.1, 6.1, 6.2_

### Part B: on branch `tour`

- [x] 4. Tour logic
  - `lib/tour.ts`: Beats, Chapters, `advance`, `applyEvent`, `tourView`, `finishFromPortal`, and the store key.
  - `hooks/useGuideProgress.ts`: flags move from `sessionStorage` to `localStorage`.
  - `hooks/useTour.ts`: reads and writes `tour:<ownerId>`, listens to `storage`, builds the facts, runs `advance` when they change, and exposes the view and the actions. Mounted in `OwnerProvider`.
  - `test/tour.test.ts`: examples and fast-check properties (never backwards without a fresh demo, skip and finish persist, no tour for non-demo accounts).
  - _Requirements: 7.1, 7.2, 8.1–8.3, 9.1–9.3, 10.2_
- [x] 5. Spotlight overlay and bubble component
  - `lib/tourPlacement.ts` with `test/tourPlacement.test.ts` (0 px intersection, 16 px gutters).
  - `components/Tour/TourOverlay.tsx`: masked SVG dim, even-odd hit path, rings, Bubble and Card, target lookup (visible `data-tour` element), scroll into view, re-measure (resize, scroll, ResizeObserver, every 250 ms for route changes and late targets), 200 ms glide, focus rules, Escape, the tour live region.
  - `index.css`: `tour-pulse` and its reduced-motion entry.
  - `copy.ts`: the `tour` block.
  - _Requirements: 7.3, 13.1–13.5, 14.1–14.5, 15.1, 15.2, 16.1–16.3_
- [x] 6. Wire the beats
  - `data-tour` marks on the rail, dock, Home card, Result_Card, to-scale line, Unlock bar, "Rehearse my death", gaps, report top, share emails and the first release link.
  - `OwnerFrame` renders `TourOverlay`. Bubble actions: "Start the tour", "Explore on my own", Next (closing the phone card and opening `/vault/drill`, or opening `/`), "Start the clock" (the demo clock), "Take me there", "Finish the tour", "Done", "Start a fresh demo", "Make a real account". "Copy share" reports to the tour.
  - `pages/HomePage.tsx` and `components/Tour/TourLauncher.tsx`: the "Try this" card hidden while the tour runs, the Launcher after a skip or finish, the fresh-demo offer on a released vault.
  - _Requirements: 8.1–8.6, 10.1, 11.1–11.3_
- [x] 7. Portal hand-off
  - `Release/ShareCollector.tsx`: read the Tour_Store for the demo owner; after the vault opens, write `finishFromPortal`. No overlay, no ghost, the bar as in task 3.
  - _Requirements: 12.1–12.3_
- [ ] 8. Verify, then ship
  - Tests, `tsc` and the build.
  - Local Chrome, the whole tour at 1280×900 and 390×844 with reduced motion off and on, plus one keyboard-only run. At every Beat: the Hole fully visible, the Bubble inside the viewport and covering no Hole, no horizontal scroll; desktop needs 0 manual scrolls. A real account and a real keeper link show no tour. Time the whole tour.
  - Fast-forward `main` to `tour`, `npx wrangler deploy`, and smoke-test the tour live at both sizes. If anything is broken live, `npx wrangler rollback` to the previous version and report it. Do not push.
  - _Requirements: 17.1–17.5_

## Notes

- No optional sub-tasks.
- `copy.ts` is shared. Add new blocks or keys, and re-read it before each edit.
- The `spec-task-journal` hook may also append a line. Check for duplicates before each commit.
