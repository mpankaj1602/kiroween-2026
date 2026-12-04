# Requirements Document: demo-tour (spec 5)

## Introduction

Spec 5 makes the demo easy to follow. Part A ships three small fixes to `main` first: starting the demo clock stops counting as a check-in, the phone result card closes on a route change, and the demo outbox shows where the shares come from and opens release links in a new tab. Part B adds a spotlight tour, on the branch `tour`, that walks a demo visitor through the whole loop one beat at a time and waits for the real action wherever there is one.

Real accounts and real keepers see no change. The tour runs only for throwaway demo accounts (the ones "Try the demo" creates). Part A's fixes live in the demo layer (`me.demoMode`), which only demo visitors and owners who turned demo mode on can reach.

Every existing rule stays: copy in `copy.ts`, the `copyStyle` test, the `ux-tone.md` steering, WCAG 2.1 AA, `prefers-reduced-motion`, and no new dependencies.

## Glossary

- **Demo_Account**: a throwaway account from "Try the demo" or "Start a fresh demo": `me.demoMode` is true and `me.email` is null.
- **Demo_Layer**: everything shown only when `me.demoMode` is true (spec 4).
- **Demo_Clock**: the demo's "Start the clock", "Pause the clock" and "Advance clock" controls (spec 4).
- **Restart**: `POST /api/demo/restart-clock`, the CHECKIN transition without adding to `checkin_count`.
- **Result_Card**: the Status_Dock's calavera result card on phones and tablets (spec 4).
- **Release_Email**: an outbox email whose subject is `COPY.release.releaseEmailSubject`.
- **Share_Email**: the email each keeper got from the owner at setup, built in the browser from the demo shares, the contacts and `COPY.contacts.mailSubject`/`mailBody`. It is never sent to or stored by the server.
- **Demo_Shares**: the plaintext shares in `localStorage` under `demoSharesKey(ownerId)`.
- **Tour**: the spotlight walk-through for Demo_Accounts.
- **Beat**: one position of the Tour. Beats: `welcome`, `checkin` (1a), `reward` (1b), `unlock` (2a), `rehearse` (2b), `gaps` (2c), `clock` (3a), `watch` (3b), `released` (4a), `shares` (4b), `keeper` (4c), `otherTab` (4d), `done`.
- **Chapter**: the "Step N of 4" a Beat belongs to: 1a to 1b are 1, 2a to 2c are 2, 3a to 3b are 3, 4a to 4d are 4.
- **Target**: an element marked `data-tour="<name>"` that a Beat spotlights. **Hole**: the Target's rectangle plus 8 px, cut out of the overlay.
- **Bubble**: the Tour's small dialog next to the Target. **Card**: a centred Bubble with no Hole (welcome, done, off the path).
- **Tour_Store**: the Tour position in `localStorage` under `tour:<ownerId>`: the Beat, whether it ended (skipped or finished), whether the done Card was closed, and which keepers' shares were copied (keeper addresses only, never a share).
- **Launcher**: the one-line row that replaces the "Try this" card after a skip or finish.

## Requirements

### Requirement 1: Starting the demo clock is not a check-in

**Measured problem:** after one real check-in, pressing "Start the clock" makes the rail say "2 check-ins in this demo", because `useDemoClock.start()` posts `/api/checkin`.

#### Acceptance Criteria

1. THE Worker SHALL offer `POST /api/demo/restart-clock` for signed-in owners. IF the owner is not in demo mode, THEN it SHALL return 400, as `advance-clock` does. IF the vault is released, THEN it SHALL return 409.
2. WHEN `restart-clock` succeeds, THE Worker SHALL apply the same CHECKIN transition as a check-in and SHALL leave `checkin_count` unchanged.
3. "Start the clock" SHALL call `restart-clock`, not `/api/checkin`.
4. Route tests SHALL show that a restart leaves the count unchanged, that a real check-in still adds 1, and that a non-demo owner gets 400.

### Requirement 2: The phone result card closes on a route change

**Measured problem:** on phones the Result_Card stays open after a route change, so after "Open the Death Drill" it covers half the page.

#### Acceptance Criteria

1. WHEN the route changes while the Result_Card is open, THE Status_Dock SHALL close it, as Escape does. Focus SHALL follow the route change to the new view's heading (spec 4 Requirement 9.7).

### Requirement 3: Release links in the demo outbox

**Measured problem:** visitors think the token in the release link is the share they must paste. The demo never shows where shares come from, and "Open keeper's link" replaces the outbox in the same tab, so the other keepers' details are gone.

#### Acceptance Criteria

1. THE outbox SHALL show the body of every Release_Email without a press on "Read".
2. Inside that body, every `/release?token=…` URL SHALL be a link (`<a>`) to this origin's `/release?token=…`, whatever host the email text names, with `target="_blank"` and `rel="noopener"`. All other body text SHALL stay plain text.
3. THE separate "Open <keeper>'s link" button SHALL be removed.
4. WHEN a release link is clicked, THE App SHALL mark the guide flag `openedLink`.

### Requirement 4: Share emails in the demo outbox

#### Acceptance Criteria

1. WHILE this browser holds Demo_Shares for the owner, THE outbox SHALL show one Share_Email per keeper after the server's emails, with the day chip "Setup", the subject "A piece of Alex's key, for safekeeping" (from `COPY.contacts.mailSubject`), the label "Sent from your own email app at setup, not by Last Will.exe", the body from `COPY.contacts.mailBody` behind "Read", and a "Copy share" button.
2. "Copy share" SHALL copy only the share text and SHALL announce "Share copied." in the polite results region. IF copying fails, THEN the row SHALL say what happened and what to do.
3. Share_Email rows SHALL be built in the browser only. A test SHALL show that no request body contains a share.
4. IF this browser holds no Demo_Shares for the owner, THEN THE outbox SHALL show one line instead: the shares stay in the browser that started the demo, and the keeper page has "Fill in the demo shares".
5. Share_Email rows SHALL have `data-testid="outbox-share"`. Server emails SHALL keep `data-testid="outbox-message"`.

### Requirement 5: The portal's demo bar

#### Acceptance Criteria

1. WHEN the release portal opens a demo vault, its calm bar SHALL read "Demo: this is what a keeper would see. Paste two shares from the outbox, or press Fill in the demo shares." and SHALL keep "Back to the demo".

### Requirement 6: Shipping Part A

#### Acceptance Criteria

1. Part A SHALL be committed on `main`, pass the tests, `tsc` and the build, and be deployed with no migration.
2. A live smoke test SHALL show that one check-in plus "Start the clock" reads "1 check-in", that the release link opens a new tab, and that two shares copied from the outbox open the vault.

### Requirement 7: Tour scope, start and stop

#### Acceptance Criteria

1. THE Tour SHALL run only for Demo_Accounts. For any other account it SHALL render nothing and change nothing.
2. WHEN a Demo_Account loads Home for the first time, THE Tour SHALL start at the welcome Card. "Start a fresh demo" makes a new account, so the Tour SHALL start again at the welcome Card.
3. EVERY Bubble SHALL have "Skip tour". WHEN Escape is pressed while the Tour shows, THE Tour SHALL skip and focus SHALL return to `main`.

### Requirement 8: Beats

#### Acceptance Criteria

1. THE Tour SHALL show the Beats of the spec 5 brief, in order, with their Targets, titles, texts and advance rules (design.md, "Beats").
2. THE step label SHALL read "Step N of 4" from the Beat's Chapter. The welcome and done Cards SHALL have no step label.
3. WHERE a Beat waits for a real action, THE Bubble SHALL show no "Next". "Next" SHALL appear only where there is nothing to press: `reward`, `gaps` and `shares` (which also advances on the second "Copy share").
4. WHILE the Beat is `watch`, THE Bubble text SHALL follow the day: "Day N. Nothing happens until Day 7." before the due day, then "Day 7. Overdue: a reminder goes to you.", "Day 9. Final reminder." and "Day 11. Grace period: the last chance to check in.", using the schedule's days.
5. THE `clock` Bubble's "Start the clock" SHALL start the Demo_Clock. The rail's or dock's own "Start the clock" SHALL also advance the Beat.
6. WHEN the vault opens in the portal tab, or "Finish the tour" is pressed, THE owner tab SHALL show the done Card: "That is the whole loop", with "Done", "Start a fresh demo" and "Make a real account".

### Requirement 9: Progress

#### Acceptance Criteria

1. THE Tour_Store and the guide flags SHALL live in `localStorage`, keyed by the owner id, so the portal tab can read and write them. The guide flags SHALL move there from `sessionStorage`.
2. WHEN the page reloads, THE Tour SHALL resume at the stored Beat.
3. THE Beat logic SHALL be a pure function in `src/client/lib/tour.ts` of the guide flags, the check-in state, the route and the Tour_Store. fast-check properties SHALL show that the Beat never moves backwards without a fresh demo, that skip and finish persist, and that a non-demo account always gets no Tour.

### Requirement 10: Off the path

#### Acceptance Criteria

1. IF the current Target is not on the page and the route is not the Beat's route, THEN THE Bubble SHALL show centred with "Take me there", which opens the Beat's route, and "Skip tour".
2. IF the check-in state has already passed a Beat (the clock ran out during a reload, say), THEN THE Tour SHALL jump to the first Beat the state still allows.

### Requirement 11: The "Try this" card and the Launcher

#### Acceptance Criteria

1. WHILE the Tour runs, THE "Try this" card SHALL be hidden.
2. AFTER a skip or a finish, THE Launcher SHALL take its place: the ghost, "Take the tour" and "Start a fresh demo".
3. WHEN "Take the tour" is pressed, THE Tour SHALL resume at the first Beat the current state allows. IF the vault is already released, THEN it SHALL offer a fresh demo first.

### Requirement 12: The portal hand-off

#### Acceptance Criteria

1. THE release portal SHALL show no overlay and no ghost. Its calm register SHALL stay as it is.
2. WHILE the Tour is in Chapter 4, THE portal's demo bar SHALL show the Requirement 5 text.
3. WHEN the vault opens in the portal, THE portal SHALL write "finished" to that owner's Tour_Store, so the owner tab moves to the done Card on its own.

### Requirement 13: Look

#### Acceptance Criteria

1. THE overlay SHALL be one fixed SVG with a mask, `rgba(13, 9, 16, 0.62)` over everything, with one or two Holes of 14 px radius.
2. EVERY Hole SHALL have a 2 px marigold ring plus `0 0 0 6px rgba(242,163,27,0.18)`.
3. THE dimmed area SHALL take no clicks. Holes and the Bubble SHALL.
4. THE Bubble SHALL use surface `#2C2133`, a 1 px `rgba(243,233,215,0.14)` border, 16 px radius, 16 px by 18 px padding and shadow `0 12px 32px rgba(0,0,0,.45)`. It SHALL be at most 360 px wide on desktop and the screen width minus 32 px on phones, with a 28 px ghost on the left, a 12.5 px uppercase marigold step label, a Fraunces 19 px title, Atkinson 15/1.5 cream text, the existing small primary button and a muted "Skip tour" text button.
5. EVERY new colour pair SHALL have its contrast recorded in design.md.

### Requirement 14: Placement

#### Acceptance Criteria

1. THE Bubble SHALL never cover a Hole: a test SHALL show 0 px of intersection.
2. THE Bubble SHALL stay inside the viewport with 16 px gutters.
3. ON Desktop, THE Bubble SHALL sit to the right of rail Targets and below main-column Targets. ON a Phone, it SHALL sit above the dock when the Target is in the dock, otherwise below the Target.
4. BEFORE placing the Bubble, THE Tour SHALL scroll the Target into view. It SHALL re-measure on resize, scroll, route change and through a ResizeObserver on the Target.
5. Targets SHALL be marked `data-tour="<name>"`. THE Tour SHALL pick the visible one, so the same Beat works on the rail and on the dock.

### Requirement 15: Motion

#### Acceptance Criteria

1. THE Hole SHALL glide for 200 ms between Beats, and a soft ring pulse SHALL play on Beats that wait for a press.
2. WITH `prefers-reduced-motion: reduce`, both SHALL be off.

### Requirement 16: Accessibility

#### Acceptance Criteria

1. THE Bubble SHALL be `role="dialog"` with `aria-modal="false"`, `aria-labelledby` (its title) and `aria-describedby` (its text).
2. ON a Beat that waits for a press, focus SHALL go to the Target, so Enter does it. On other Beats focus SHALL go to the Bubble's primary button.
3. ONE polite live region SHALL speak the Bubble text when the Beat changes. The status live region SHALL keep speaking state changes, and nothing SHALL be announced twice.

### Requirement 17: Verify and ship Part B

#### Acceptance Criteria

1. THE tests, `tsc` and the build SHALL pass.
2. In local Chrome, the whole Tour SHALL run at 1280×900 and 390×844 with reduced motion on and off, plus one keyboard-only run. At every Beat the Hole SHALL be fully visible, the Bubble SHALL be inside the viewport and cover no Hole, and there SHALL be no horizontal scroll. Desktop SHALL need 0 manual scrolls for the whole Tour.
3. A real account and a real keeper link SHALL show no Tour.
4. THE report SHALL give the time for the whole Tour.
5. `tour` SHALL be fast-forwarded into `main`, deployed and smoke-tested live at both sizes. IF anything is broken live, THEN `npx wrangler rollback` SHALL restore the previous version. Nothing SHALL be pushed.
