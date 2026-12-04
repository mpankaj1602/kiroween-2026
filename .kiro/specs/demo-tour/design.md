# Design Document: demo-tour (spec 5)

## Overview

Part A is three fixes on `main`: a demo-only `restart-clock` route so "Start the clock" stops counting as a check-in, the phone Result_Card closing on route changes, and an outbox that shows the share emails and opens release links in a new tab. Part B, on `tour`, is a spotlight tour for Demo_Accounts: a pure Beat function (`lib/tour.ts`), a pure placement function (`lib/tourPlacement.ts`), one hook in the owner provider (`useTour`), one overlay component in the owner frame (`Tour/TourOverlay.tsx`) and `data-tour` marks on the existing elements. Nothing changes for real accounts or real keepers.

## Decisions on points the brief leaves open

1. **Who gets the tour.** Demo_Accounts only (`me.demoMode && me.email === null`). A real account that turned demo mode on keeps the spec 4 "Try this" card, because a tour that ends with "Make a real account" makes no sense there.
2. **Part A scope.** Part A changes only the Demo_Layer. `restart-clock` checks `owners.demo_mode`, exactly as `advance-clock` does. A real account in demo mode therefore gets the fixed clock and the new outbox too. No real account outside demo mode, and no portal for a real vault, changes.
3. **Restart response.** `restart-clock` returns what `/api/checkin` returns (`ok`, `state`, `lastCheckinAt`, `dueAt`), from the same `recordCheckin` code with counting turned off. Requirement 1 replaces spec 4 Requirement 12.3's "checks in through `POST /api/checkin`".
4. **Result_Card focus on a route change.** It closes without sending focus back to "Check in now": the route change moves focus to the new view's heading (spec 4 Requirement 9.7), and taking it back would break that.
5. **Where share emails sit.** After the server's emails, since they are the oldest (setup). Share i goes with contact i: the demo seed and a demo re-key both post the contacts in the order the key was split, and the server lists them in that order. Any 2 of 3 shares open the vault, so a pairing slip would only change which address a share is shown under.
6. **Share email body.** It sits behind "Read", like every other non-release email. "Copy share" is on the row, so step 4b needs no extra press.
7. **Portal bar text.** Part A makes the Requirement 5 text the bar for every demo vault. In Part B the bar is unchanged at step 4 too, so "shows the Task 3 bar text at step 4" holds with no extra code.
8. **Explicit and fact-driven Beats.** `welcome`, `reward`, `gaps`, `shares` (with its "Next") and `otherTab` advance on a press. Every other Beat advances when a fact shows its action happened. A Beat whose fact is already true is passed at once, which also gives "jump to the first Beat the state still allows".
9. **Prerequisites after a reload.** The vault key and the clock are in memory, so a reload locks the vault and pauses the clock. `rehearse` with the vault locked shows the `unlock` Bubble, and `watch` with the clock paused (and not released) shows the `clock` Bubble. The stored Beat does not move back.
10. **Floors from the state.** RELEASED puts the Tour at least at `released`. OVERDUE, FINAL_REMINDER, GRACE or a running clock put it at least at `watch`: with about 20 seconds to the release, there is no time left for the earlier Beats.
11. **Welcome and done Cards.** Welcome uses "Explore on my own" in the place of "Skip tour", as the brief's advance rule names it. The done Card has no "Skip tour", because the tour is over.
12. **Launcher on a released vault.** "Take the tour" opens a short inline offer: "Start a fresh demo" first, and "Continue the tour" only if the stored Beat is before `done`.
13. **4d has no Hole.** The brief says "none, bubble near the link", so the whole outbox is dimmed and the Bubble sits below the first release link.

## Part A

### Route (`src/worker/routes/demo.ts`, `checkin.ts`)

- `recordCheckin(env, ownerId, { count })` is exported from `checkin.ts`. `count: true` batches the state save with `incrementCheckinCountStatement` (today's behaviour); `count: false` saves the state only.
- `POST /api/demo/restart-clock` (requireAuth): `demo_mode` 0 gives 400 `COPY.errors.badRequest`; RELEASED gives 409 `COPY.errors.alreadyReleased`; no state gives 404; otherwise `{ ok: true, state, lastCheckinAt, dueAt }`.
- `useDemoClock.start()` posts `/api/demo/restart-clock`.
- `test/demoRestartClock.test.ts`: an in-memory D1 stub with sessions, owners and `checkin_state`, driving `demoRoutes` and `checkinRoutes` through `requireAuth` with a session cookie.

### Result_Card (`StatusPanel.tsx`)

`StatusDock` keeps the last pathname in a ref. When it changes and the card is open, it calls `checkIn.setOpen(false)` without the focus restore that Escape uses.

### Outbox (`pages/OutboxPage.tsx`, `lib/outboxRows.ts`, `lib/shareEmails.ts`)

- `releaseLinkParts(body)` in `outboxRows.ts` splits a body into text and link parts. Only a release URL with its host, or a bare `/release?token=[A-Za-z0-9_-]+` path at the start of a word, becomes a link part, with `href` set to the path on this origin (from `releasePathFrom`). Unit tests in `test/outboxRows.test.ts` cover the APP_URL host, a bare path, other URLs left as text and a body with no link. `keeperName` goes with the button it labelled.
- Release_Emails render the body at once, with each link part as `<a href target="_blank" rel="noopener">` whose `onClick` marks `openedLink`. Other emails keep "Read". `COPY.outbox.openLink` and its button are removed.
- `lib/shareEmails.ts` is pure and calls nothing that talks to the server (it imports only `demoSharesKey` and `COPY`):
  - `readDemoShares(ownerId, storage)` returns the stored shares or null;
  - `shareEmails(shares, contacts, ownerName, origin)` returns `{ id, to, subject, body, share }` rows, built with `COPY.contacts.mailSubject` and `mailBody(name, share, origin + '/release')`;
  - `copyShare(share, clipboard)` writes only the share.
- The outbox renders the rows in an `<ol data-tour="shares">` after the server list, each `<li data-testid="outbox-share">`, or the one-line fallback.
- `test/shareEmails.test.ts` replaces `fetch` with a recorder, builds rows from stored shares, opens and copies every row, and checks that no request was made and no recorded body holds a share. A fast-check property checks every row's body holds its share and only `copyShare` text reaches the clipboard.

### Portal bar

`COPY.release.demoBar(k)` gives the Requirement 5 text for k = 2 ("two shares"), or the number otherwise.

## Part B

### Component tree

```
OwnerProvider            + tour: useTour(me, guide, vault, clock, drill, route)
OwnerFrame
 ├─ … (unchanged)
 └─ TourOverlay          only when tour.view is not 'none' or 'launcher'
     ├─ <svg> mask: the dim plus 0 to 2 Holes; an even-odd path takes the clicks
     ├─ ring <div> per Hole (marigold ring, pulse class on waiting Beats)
     ├─ Bubble <div role="dialog" aria-modal="false">
     └─ <p role="status"> the tour live region
HomePage (demo)          DemoGuide for non-Demo_Accounts; nothing while the tour runs; TourLauncher once ended
ShareCollector           reads the Tour_Store; writes "finished" when the vault opens
```

### Storage

| Key | Where | Holds |
|---|---|---|
| `guide-progress:<ownerId>` | `localStorage` (was `sessionStorage`) | guide flags |
| `tour:<ownerId>` | `localStorage` | `{ beat, ended: null \| 'skipped' \| 'finished', closed, copied: string[] }` |

`copied` holds keeper addresses only. Both keys are read once at start-up, written at once on change, and re-read on the `storage` event, which is how the portal tab's "finished" reaches the owner tab.

### `lib/tour.ts` (pure)

- `BEATS`, `Beat`, `chapterOf(beat)` (1 to 4, or null for welcome and done), `TourStore`, `NEW_TOUR`.
- `TourFacts`: `demo`, `state`, `flags`, `unlocked`, `clockRunning`, `hasReport`, `route`.
- `advance(store, facts)`: unchanged when not demo, when ended or at `welcome`. Otherwise it raises the Beat to the state's floor, then passes every Beat whose `done` fact is true, stopping at the first that is not.
- `applyEvent(store, event, facts)`: `start`, `next` (explicit Beats only), `skip`, `finish`, `close`, `resume`, `copied(keeper)`. Each is followed by `advance`. `resume` clears `ended`, except after `done` (finish persists).
- `tourView(store, facts)`: `none` (not demo, no store), `launcher` (skipped, or finished and closed), `welcome`, `done` (finished, not closed), or `beat` with the stored Beat, the Beat to display (prerequisites, decision 9) and the Chapter.
- `finishFromPortal(store)`: the store with `done` and `finished`, unless it is skipped or already finished.

Done facts:

| Beat | Passed when |
|---|---|
| `checkin` | `flags.checkedIn` |
| `reward` | the vault is unlocked, a report exists, `flags.drilled`, or the clock has run |
| `unlock` | the vault is unlocked |
| `rehearse` | a report exists or `flags.drilled` |
| `gaps` | the clock has run (running, or the state is past ACTIVE) |
| `clock` | the clock has run |
| `watch` | RELEASED |
| `released` | the route is `/outbox`, 2 shares copied, or `flags.openedLink` |
| `shares` | 2 shares copied or `flags.openedLink` |
| `keeper` | `flags.openedLink` |

### Beats

| Beat | Route | Targets (`data-tour`) | Focus | Primary |
|---|---|---|---|---|
| welcome | any | none (Card) | primary | Start the tour |
| checkin | any | `checkin` (rail or dock button) | Target | none |
| reward | `/` | `calavera` (Home card on desktop, Result_Card on phones) | primary | Next: rehearse your death |
| unlock | `/vault/drill` | `unlock` (the Unlock bar form) | its submit button | none |
| rehearse | `/vault/drill` | `rehearse` (the button) | Target | none |
| gaps | `/vault/drill` | `gaps` (`drill-gaps`), else `report` | primary | Next: stop checking in |
| clock | any | `clock` (rail clock section or dock clock row) | primary | Start the clock |
| watch | `/` | desktop `line` and `status`; phone `dock` | Bubble | none |
| released | any | `latest` (rail or dock link) | Target | none |
| shares | `/outbox` | `shares` | first "Copy share" | Next |
| keeper | `/outbox` | `keeper-link` (the first release email's link) | Target | none |
| otherTab | `/outbox` | none, Bubble below `keeper-link` | primary | Finish the tour |
| done | any | none (Card) | primary | Done |

Waiting Beats (ring pulse): `checkin`, `unlock`, `rehearse`, `released`, `shares`, `keeper`.

### `lib/tourPlacement.ts` (pure)

`placeBubble({ holes, avoid, bubble, viewport, prefer })` tries the preferred sides in order (`right`, `below`, `above`, `left`), aligning the Bubble with the first Hole and clamping it inside the 16 px gutters. It accepts the first spot that intersects no Hole and no `avoid` rectangle by even 0 px. If no side works, it scans the viewport in 8 px steps for any free spot, and if there is none it returns the spot with the least overlap, flagged `overlaps: true`. fast-check checks that whenever it returns `overlaps: false`, the Bubble is inside the gutters with 0 px of intersection, and that it finds a free spot whenever a fixed free band exists.

Inputs per breakpoint:

- **Desktop:** rail Targets prefer `right`, then `below`. Main Targets prefer `below`, `above`, `right`.
- **Phone and tablet:** dock Targets prefer `above`, with the whole dock in `avoid`. Main Targets prefer `below`, `above`.
- **Cards:** centred, with no Holes.

Scrolling: before placing, a main Target is scrolled so its Hole sits in the visible band (16 px from the top to the dock's top on phones, or the window's bottom on desktop), keeping room for the Bubble below when the Target fits. For the first 1.5 s of a Beat the overlay keeps it there, because the route's own scroll to the top and late content (the outbox loads after the view) can move it. After that the visitor may scroll freely. Dock and rail Targets are sticky and are never scrolled. The overlay re-measures on `resize`, on `scroll` (capture), on route changes, through a ResizeObserver on each Target, and every 250 ms (late Targets, route changes). A Target that is missing right after a route change gets 600 ms, with the Bubble hidden, before the centred Card shows, so the Card does not flash. Holes are clipped to the screen, so the full-width dock's padding never reaches past its edges.

Focus and route changes: spec 4's route focus leaves focus alone when it is already in `main`. It now also leaves it alone when it is in the Bubble, so "Next" can move the visitor to a new view and keep focus on the next Bubble or Target.

### Look

| Element | Value |
|---|---|
| Overlay | `rgba(13, 9, 16, 0.62)`, one fixed SVG, `<mask>` with a white rect and black `rx=14` rects |
| Hit area | the same SVG: an even-odd path (viewport minus the Holes) with `pointer-events: all`; the SVG itself is `pointer-events: none` |
| Hole | Target rect plus 8 px |
| Ring | `border: 2px solid #F2A31B`, `box-shadow: 0 0 0 6px rgba(242,163,27,.18)`, radius 14 |
| Bubble | `#2C2133`, `1px solid rgba(243,233,215,.14)`, radius 16, `16px 18px`, `0 12px 32px rgba(0,0,0,.45)`, max 360 px (desktop) or `100vw - 32px` |
| Bubble content | 28 px ghost; step label 12.5 px uppercase marigold; title Fraunces 19; text 15/1.5 bone; `ui.primary` at the dock's small size (`min-h-11 px-4 text-[15px]`); "Skip tour" in `ui.textButton` bone-muted |
| Layers | overlay z 60, ring z 61, Bubble z 62 |

Motion: the Hole and ring glide with a 200 ms requestAnimationFrame tween between Beats (not on re-measures within a Beat). The ring has `tour-pulse` (1.6 s, box-shadow spread) on waiting Beats. Both are off with reduced motion: the tween jumps, and `.tour-ring--pulse` is in the reduced-motion block.

### Accessibility

- The Bubble is `role="dialog" aria-modal="false" aria-labelledby=<title id> aria-describedby=<text id>`. The step label is part of the title text for screen readers ("Step 1 of 4. Check in").
- Focus after a Beat change follows the table above. It is set after the route focus of spec 4, with `preventScroll`.
- The tour live region (polite) speaks "<step label>. <title>. <text>" once per Beat change. The `watch` text that follows the day is not re-announced; the status region already says "Status: Overdue." and the rest.
- Escape anywhere skips the tour and focuses `main`'s h1.
- The dimmed area blocks the pointer only. Keyboard users can still Tab anywhere, and "Skip tour" is always one Tab from the Bubble.

### Contrast (new pairs, WCAG 2.x formula; dimmed colours composited from `rgba(13,9,16,.62)`)

| Pair | Ratio | Use |
|---|---|---|
| bone `#F3E9D7` on Bubble `#2C2133` | 12.71 | title, text |
| bone-muted `#C7B8A4` on Bubble | 7.88 | "Skip tour", "Explore on my own" |
| marigold `#F2A31B` on Bubble | 7.31 | step label |
| night `#1B1420` on marigold | 8.59 | primary button (existing) |
| jade `#7FD1C7` focus ring on Bubble | 8.63 | focus ring (3:1 needed) |
| marigold ring on dimmed night | 9.15 | Hole ring (3:1 needed) |
| marigold ring on dimmed rail | 8.96 | Hole ring on the rail |
| Bubble on dimmed night | 1.25 | decorative edge; the 1 px border and shadow separate it |
| dimmed bone on dimmed night | 3.01 | content under the overlay |
| dimmed bone-muted on dimmed night | 2.27 | secondary content under the overlay |

The dimmed content is deliberately de-emphasised, as behind a modal backdrop, but it stays reachable by keyboard because the Bubble is non-modal. Its 3.01:1 is below 4.5:1. Skip tour or Escape restores full contrast at once.

### Portal

`ShareCollector` reads `tour:<demoOwnerId>` when it verifies a demo link. After the vault opens, it writes `finishFromPortal(store)` back. The bar text is the Requirement 5 text, as decided above.

### Launcher (`Tour/TourLauncher.tsx`)

One row in the "Try this" place: a 28 px ghost, "Take the tour" (outline) and "Start a fresh demo" (text button). On a released vault, "Take the tour" expands the row into the offer of decision 12.

## Testing

- `test/demoRestartClock.test.ts` (Part A task 1).
- `test/outboxRows.test.ts`: `releaseLinkParts` (task 3).
- `test/shareEmails.test.ts`: no request body holds a share; rows and copy (task 3).
- `test/tour.test.ts`: examples for every Beat's advance rule, the floors, the prerequisites and resume; fast-check properties for monotonic Beats, skip and finish persistence, and no tour for non-demo accounts (task 4).
- `test/tourPlacement.test.ts`: examples per side and a fast-check property for 0 px intersection inside the gutters (task 5).
- Headless Chrome runs outside the repo (tasks 3 and 8), as in spec 4.

## Risks

- **AI time in 2b.** The Death Drill can take 10 to 20 seconds with AI. The Bubble stays on `rehearse` with the button's own "Rehearsing…" status until the report appears.
- **Clipboard in headless Chrome.** The live check grants clipboard permission through the DevTools protocol and reads the copied text back.
- **Tall targets on phones.** The gaps list and the share emails can be tall next to the dock. Placement then puts the Bubble above the Hole or over the dimmed dock, never over a Hole.
