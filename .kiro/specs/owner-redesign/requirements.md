# Requirements Document

## Introduction

Spec 4, `owner-redesign`, restructures and restyles the owner UI of Last Will.exe. It follows concept B, "Status Dock", from `design-ref/ux-concepts.md`: the check-in state lives in the app's frame (a rail on desktop, a dock on phones) instead of on one long page. It uses the route map from concept A and adds concept C's to-scale line to desktop Home, as recommended in §8. The look is "Candlelit night" on owner screens and a calm light register on the release portal, taken from `design-ref/option-b/`.

The redesign is mostly presentational. It keeps the existing logic, cryptography, API contracts and tests. It allows exactly two server changes. (a) The check-in link no longer checks the owner in when opened: only a deliberate press does, through `POST /api/checkin/verify`. (b) A `checkin_count` column, returned by `/api/me`. The only new dependencies are two self-hosted font packages.

The work is done on the `redesign` branch and is not deployed. `design-ref/ux-research-report.md` holds the evidence behind each choice. Requirements 1 to 5 each answer one problem it measured on the current app.

## Glossary

- **Owner**: the person who set up the vault. **Visitor**: someone using a throwaway demo account.
- **Owner_View**: any route an Owner sees while signed in: Home, Vault, Keepers, Settings, Outbox.
- **Owner_Frame**: the parts every Owner_View shares: papel picado strip, Demo_Banner, header, navigation, Status_Panel and the disclaimer line.
- **Status_Panel**: the frame's check-in status. It is the **Status_Rail** at 1024 px wide and above and the **Status_Dock** below 1024 px. Exactly one of them is rendered at a time.
- **Phone**: viewport under 768 px. **Tablet**: 768 to 1023 px. **Desktop**: 1024 px and up.
- **Check_In_State**: `me.checkin.state`: ACTIVE, OVERDUE, FINAL_REMINDER, GRACE or RELEASED. Its user-facing names are the existing `COPY.checkin.stateLabels`: "All is well", "Overdue", "Final reminder sent", "Grace period", "Released".
- **Schedule**: the four boundary times the client derives from `/api/me`: due (the move to Overdue), final reminder (2 days later), grace (2 days after that) and release (one interval after grace starts). Times already recorded by the server replace the derived ones.
- **Next_Event**: the first Schedule boundary still in the future, with its date and time and who it affects.
- **Calavera**: the existing mock-epitaph shown after a check-in. **Calavera_Slot**: the place in the Status_Panel that answers a check-in: on Desktop one compact row in the Status_Rail, on Phone and Tablet the Status_Dock's result card. **Calavera_Card**: the "Your calavera" card on desktop Home, which holds the full Calavera.
- **Marigold_Marks**: one small marigold drawn per past check-in, from `checkin_count`.
- **To_Scale_Line**: the horizontal "What happens next" timeline on desktop Home, drawn one notch per day.
- **Keeper_Candles**: unlit candles drawn at the end of the To_Scale_Line, one per keeper. They match the Memorial_Candles on the release portal.
- **Memorial_Candle**: an existing release portal candle, lit when a share field is filled.
- **Demo_Layer**: everything shown only when `me.demoMode` is true: Demo_Banner, Demo_Guide, Demo_Clock, Outbox and the latest-message line.
- **Demo_Banner**: the one-line, non-dismissible demo notice at the top of every Owner_View.
- **Demo_Clock**: the Start/Pause the clock and Advance clock controls with the "Day N of T" readout.
- **Demo_Guide**: the three-step "Try this" guide on Home in demo mode.
- **Outbox**: the simulated email list from `/api/demo/outbox`.
- **Setup_Checklist**: the first-run list on Home that replaces the ghost's setup card.
- **Unlock_Bar**: the inline passphrase bar at the top of views that need the vault key.
- **Check_In_Link_Page**: `/checkin/verify`, opened from a reminder email.
- **Release_Portal**: `/release`, used by keepers.
- **Reduced_Motion**: the user's `prefers-reduced-motion: reduce` setting.
- **Primary_Button**: the filled marigold button style (filled moss on the Release_Portal).

## Requirements

### Requirement 1: Page height

**Measured problem:** the signed-in app is one page 3,870 px tall on desktop and 5,920 px on a phone, about seven phone screens.

**User Story:** As an Owner, I want each screen to hold one job, so that I can see everything about that job without a long scroll.

#### Acceptance Criteria

1. THE App SHALL split the current single vault page into the Owner_Views Home, Vault, Keepers, Settings and Outbox, each on its own route.
2. WHEN Home is shown at 1280×900, THE page's scroll height SHALL be at most 900 px for a returning Owner in every Check_In_State and for a Visitor.
3. WHEN Home is shown at 390×844, THE page's scroll height SHALL be at most 1,688 px (two screens) in every Check_In_State and in demo mode.
4. THE content of one Owner_View SHALL NOT be repeated on another, except the Owner_Frame and the short Outbox preview on demo Home.

### Requirement 2: Status on the first phone screen

**Measured problem:** on a phone, the check-in status starts 899 px down the page, below the fold, under the guide.

**User Story:** As an Owner on a phone, I want to see where I stand and check in without scrolling, so that a check-in takes seconds.

#### Acceptance Criteria

1. WHEN any Owner_View loads at 390×844 or 375×667, THE state name, the Next_Event and "Check in now" SHALL be visible without scrolling.
2. WHILE the viewport is a Phone or Tablet, THE Status_Dock SHALL stay fixed above the bottom tab bar on every Owner_View, so "Check in now" sits in the lower half of the screen.
3. WHEN a text field has focus on a Phone, THE Status_Dock and the tab bar SHALL hide, so the on-screen keyboard does not cover the field.
4. WHILE the viewport is under 480 px tall, THE Status_Dock SHALL collapse to one row and scroll with the page instead of staying fixed, so fixed content never covers more than a quarter of the screen.

### Requirement 3: The demo steps in one place

**Measured problem:** the demo's three steps are scattered. Its status (at 899 px) and its outbox (at 4,815 px) are almost 3,900 px apart.

**User Story:** As a Visitor, I want to press a control and see its effect in the same view, so that I understand the release in under three minutes.

#### Acceptance Criteria

1. WHEN a Visitor follows the Demo_Guide at 1280×900, EACH of the three steps SHALL be done, and its result seen, with 0 scrolls.
2. WHEN a Visitor follows the Demo_Guide at 390×844, EACH step SHALL need at most 1 scroll.
3. WHILE the Demo_Clock runs, THE Status_Panel SHALL show the live state, the day readout and the latest Outbox message on every Owner_View.
4. THE Demo_Guide SHALL show its progress as "Step N of 3" with a tick for each finished step.

### Requirement 4: One primary action

**Measured problem:** every section is a card of equal weight, so nothing reads as the main action.

**User Story:** As an Owner, I want one obvious thing to press, so that I never hunt for the check-in.

#### Acceptance Criteria

1. THE Status_Panel SHALL contain exactly one Primary_Button, "Check in now", while check-ins are possible.
2. THE workspace of an Owner_View SHALL show at most one Primary_Button at a time: the submit button of the form that is open, or the current setup step's action. Every other action SHALL use the outline or text-link style.
3. WHILE the Check_In_State is OVERDUE, FINAL_REMINDER or GRACE, "Check in now" SHALL be the largest button on the screen.
4. THE state name SHALL be the largest text in the Status_Panel, and on Phone Home it SHALL be the page heading.
5. Home SHALL use at most three bordered panels.

### Requirement 5: An authored look

**Measured problem:** the slate-900 and violet-500 look with emoji ghosts matches the stock "AI default" style found on 22% of 1,590 sites in an April 2026 scan. Violet-500 on slate-900 is only 4.22:1.

**User Story:** As a Visitor, I want the app to look made for its subject, so that I trust that it was built with care.

#### Acceptance Criteria

1. THE client SHALL use only colours defined as design tokens. A test SHALL fail if any file in `src/client` uses a Tailwind default palette class (`slate`, `violet`, `stone`, `amber` and the other built-in palettes).
2. THE client SHALL use Fraunces (variable) for display text and Atkinson Hyperlegible for body text, both served from the app's own origin. A test SHALL fail if `src/client` or `index.html` mention `fonts.googleapis.com` or `fonts.gstatic.com`.
3. THE Owner_Frame SHALL use visuals from the product's own world: the papel picado strip, the candle, the Marigold_Marks, the arched calavera card and the Keeper_Candles. Each SHALL either encode real state or decorate the frame. None SHALL sit behind long text.
4. THE Owner_Views SHALL use the warm plum-black "Candlelit night" tokens, and the Release_Portal SHALL use the linen and ink tokens.

### Requirement 6: Design tokens and base styles

**User Story:** As the maintainer, I want every colour, font, radius and shadow defined once, so that the look stays consistent.

#### Acceptance Criteria

1. THE App SHALL define colours, fonts, radii and shadows in a Tailwind v4 `@theme` block in `src/client/index.css`, with the values from `design-ref/option-b/*.dc.html`.
2. THE `@theme` block SHALL remove Tailwind's default colour palette, so a default colour class produces no CSS.
3. THE App SHALL load Fraunces (roman and italic, with the `opsz`, `wght` and `SOFT` axes) and Atkinson Hyperlegible (400, 700 and 400 italic) from `@fontsource` packages bundled by Vite.
4. THE focus ring SHALL be 3 px with a 2 px offset: jade (`#7FD1C7`) on owner screens and ink (`#2B2A28`) on the Release_Portal.
5. ALL interactive targets SHALL be at least 44×44 px.

### Requirement 7: Papel picado strip

**User Story:** As a Visitor, I want a festive frame that sets the Día de Muertos tone, so that the app has its own face.

#### Acceptance Criteria

1. THE Owner_Frame, the sign-in page and the Check_In_Link_Page SHALL show a papel picado strip at the top, drawn in inline SVG.
2. THE strip SHALL be `aria-hidden`, SHALL NOT move, and SHALL NOT appear on the Release_Portal.

### Requirement 8: Candle and Marigold_Marks

**User Story:** As an Owner, I want the candle to relight when I check in and to see my check-ins pile up, so that checking in feels like growth.

#### Acceptance Criteria

1. THE candle SHALL be redrawn as the design's inline-SVG candle and SHALL keep the existing `candleView` rules for wax height and flame mode, the `data-testid="candle"` and the `data-mode` attribute.
2. WHEN a check-in succeeds, THE wax SHALL refill to full height in 400 to 600 ms and the flame SHALL relight once. WHILE Reduced_Motion is set, both SHALL change instantly.
3. THE Status_Panel SHALL show Marigold_Marks next to the candle: `min(checkin_count, 12)` marigolds, then "+N" for the rest, and a text count such as "10 check-ins".
4. EVERY 10th check-in SHALL be a milestone: its marigold SHALL be drawn larger, and the Calavera shown for it SHALL carry a header such as "10th check-in".
5. THE candle and the Marigold_Marks SHALL be `aria-hidden`. Visible text SHALL carry their meaning.

### Requirement 9: Owner frame, navigation and routes

**User Story:** As an Owner, I want four always-visible destinations and stable links, so that I never lose my place.

#### Acceptance Criteria

1. THE App SHALL serve these routes: `/` Home; `/vault` entries, "Before I die" and the Death Drill entry; `/vault/drill` Death Drill; `/vault/new?type=T` new entry of type T; `/vault/:id` one entry; `/keepers`; `/settings`; `/outbox` (demo only); `/disclaimer`; `/checkin/verify`; `/release`; and `/signin`.
2. ON Desktop and Tablet, THE header SHALL show the mark and the navigation Home, Your vault, Keepers and Settings, plus Outbox with an unread count in demo mode. WHILE the vault is unlocked, the header SHALL show "Vault unlocked" and a "Lock now" button.
3. ON a Phone, THE App SHALL show a bottom tab bar with Home, Your vault, Keepers and Settings, and a 48 to 54 px header with the mark, an (i) link to the disclaimer and the account control.
4. WHEN a signed-out visitor opens an Owner_View, THE App SHALL go to `/signin`, keeping an `error` query parameter.
5. WHEN `/vault?new=T` is opened, THE App SHALL redirect to `/vault/new?type=T`, for T in `letter`, `account`, `wish` and `contact`. WHEN `/demo/outbox` is opened, it SHALL redirect to `/outbox`. WHEN `/demo` is opened, it SHALL redirect to `/`.
6. THE vault key SHALL stay in memory across Owner_Views for the browser tab. It SHALL NOT be written to storage, and "Lock now" SHALL discard it.
7. WHEN the route changes, focus SHALL move to the new view's heading.
8. THE DOM order SHALL be: skip links ("Skip to status", "Skip to content"), Demo_Banner, header and navigation, Status_Panel (an `aside` labelled "Status"), then `main`. The dock and tab bar SHALL be placed at the bottom with CSS only.

### Requirement 10: Status rail and status dock

**User Story:** As an Owner, I want my status and the check-in button on every screen, so that I can check in from wherever I am.

#### Acceptance Criteria

1. THE Status_Panel SHALL show, in this order: the state name; the Next_Event with its date and time (or "Day N" in demo mode); "Check in now" with a one-line helper; and the Calavera_Slot.
2. WHILE the state is ACTIVE, THE Status_Panel SHALL show time left in words ("12 of 30 days left"). On Home it SHALL also show a draining bar. WHILE the state is OVERDUE, FINAL_REMINDER or GRACE, it SHALL replace the bar with the next events in words and SHALL say "Nothing has been sent to your keepers yet."
3. WHILE the state is RELEASED, THE Status_Panel SHALL remove "Check in now" and SHALL state when the vault was released and to how many keepers. In demo mode it SHALL offer "Start a fresh demo".
4. WHILE demo mode is on, THE Status_Panel SHALL also hold the Demo_Clock ("Start the clock" or "Pause the clock", "Advance clock", "Day N of T", "1 day = 1 second") and the latest Outbox message, linking to `/outbox`.
5. THE Status_Rail SHALL be about 340 px wide, sticky, and SHALL scroll inside itself when its content is taller than the screen. It SHALL end with the one-line disclaimer and its link.
6. ON a Phone, Home already shows the full status. WHILE in the ACTIVE state outside demo mode, THE Status_Dock on Home SHALL hold only "Check in now". On other views it SHALL hold the state name, the time left and "Check in now". In other states or in demo mode it SHALL also hold the next event and, in demo mode, a mini to-scale line, the Demo_Clock row and the latest message.
7. WHEN the state area of the Status_Dock is pressed, THE App SHALL go to Home.
8. WHILE demo mode is on, the Demo_Clock is paused and the state is ACTIVE, THE Status_Panel SHALL show a full candle and "The demo clock is paused", as today (`data-testid="clock-paused"`).
9. WHEN shown at 1280×900, THE Status_Rail SHALL never need to scroll in any demo state. The state name, "Check in now" and "Start the clock" (or "Pause the clock") SHALL be inside the viewport after a check-in and while the Demo_Clock runs.

### Requirement 11: Check in now and the calavera

**User Story:** As an Owner, I want instant confirmation and my calavera right where I pressed, so that a check-in feels rewarding.

#### Acceptance Criteria

1. WHEN "Check in now" is pressed, THE button SHALL read "Checking in…" until the existing `POST /api/checkin` returns.
2. WHEN the check-in succeeds, at the same time: the state SHALL become "All is well" with the new due date, the candle SHALL refill, a marigold SHALL be added, and the Calavera_Slot SHALL answer.
3. ON Desktop, THE Status_Rail SHALL show the reward as one compact row in place of the helper under the button, "Welcome back. Your calavera is ready." with a "Read it" link, WHILE the state is ACTIVE. "Read it" SHALL move focus to the Calavera_Card on Home (going to Home from other views). THE Calavera_Card SHALL open by itself after a check-in and show the full Calavera with "Copy". THE Status_Rail SHALL never show the full Calavera. ON Phone and Tablet, the Status_Dock SHALL expand upwards into a non-modal result card headed "Welcome back.", holding the Calavera, "Copy" and "Close".
4. THE Calavera SHALL never close by itself. WHEN it is closed, a one-line link SHALL reopen it for the rest of the tab session: "Your calavera" in the Status_Dock, "Show it again" on the Calavera_Card.
5. WHEN the check-in succeeds, focus SHALL move to the result (the rail's reward row on Desktop, the result heading on Phone and Tablet), and a polite message SHALL say "Checked in. Your next check-in is due <date>. Your calavera is ready." Escape SHALL close the phone result card.
6. IF the check-in fails, THEN THE status SHALL stay unchanged, focus SHALL stay on the button and an inline error SHALL say what happened and what to do next.
7. THE Calavera SHALL keep its current behaviour: a template at once, an AI upgrade only from items marked "AI may use this", the credit line and `data-testid="calavera"`.

### Requirement 12: Demo banner and demo clock

**User Story:** As a Visitor, I want to know this is a demo and to control time, so that I can watch a release safely.

#### Acceptance Criteria

1. WHILE demo mode is on, every Owner_View SHALL show the Demo_Banner. On throwaway accounts it SHALL say "Demo account. It and everything in it are deleted after 2 hours." and offer "Start a fresh demo" and "Make a real account". It SHALL also say "Demo mode: 1 day passes in 1 second". On a real account with demo mode on, it SHALL show only the second line.
2. THE Demo_Clock SHALL keep running while the Visitor moves between Owner_Views.
3. "Start the clock" SHALL keep its current rule: it first checks in through `POST /api/checkin` without a Calavera, waits for the refreshed state, then ticks every 2 seconds. IF that check-in fails, THEN the clock SHALL NOT start and the error SHALL be shown.
4. THE day readout SHALL be "Day N of T", where T is the due day plus 4 plus the interval (18 for the 7-day demo). While the clock is paused, the readout SHALL hold its value.
5. WHEN the state reaches RELEASED, THE Demo_Clock SHALL pause, and "Start the clock" SHALL be replaced by "Start a fresh demo".
6. "Start a fresh demo" SHALL create and seed a new demo account, record the disclaimer acknowledgement (Requirement 24) and load Home.

### Requirement 13: Home

**User Story:** As an Owner, I want Home to answer where I stand, what happens next and what has happened, so that I trust the switch.

#### Acceptance Criteria

1. ON a Phone, Home SHALL open with the status block: the "Status" label, the state name (40 px), the Next_Event with an absolute date and time, the draining bar with "N of M days left", "Every M days · Change" (linking to `/settings#rhythm`) and a mini to-scale line.
2. ON Desktop, Home SHALL show "What happens next" as the To_Scale_Line, from the last check-in to the release. It SHALL have one notch per day, emails drawn above the line at the day they are sent (filled when sent, dashed outline when not), the check-in marigolds left of the start, "You are here" at now, and three unlit Keeper_Candles at the release end (one per keeper). Solid segments SHALL mean "has happened" and dashed segments "happens only if nobody checks in".
3. THE To_Scale_Line SHALL draw each Schedule segment to scale up to 30 days. A longer segment SHALL be drawn 30 days wide with a visible, labelled break (such as "90 days, shortened"). It SHALL never be shortened silently.
4. THE To_Scale_Line SHALL be `aria-hidden` and SHALL have a visually hidden ordered list giving every event, its day or date, and whether it has happened.
5. Home SHALL list "Already happened": the dated past events the client knows (last check-in, reminders sent, grace start, release, last ping), with the Marigold_Marks and the check-in count.
6. "What happens next" SHALL say what happens, when, and to whom, and SHALL include the keeper rule ("Any 2 of 3 can open your vault"). It SHALL use no guilt or loss wording.

### Requirement 14: Demo guide

**User Story:** As a Visitor, I want three short prompts that tell me what to try, so that I find the Death Drill and the release without help.

#### Acceptance Criteria

1. WHILE demo mode is on, Home SHALL show the Demo_Guide at the top of the workspace, with the ghost, "Try this", "Step N of 3", three step chips and "Hide the ghost".
2. EACH step SHALL open with a question prompt that the Visitor answers by acting: "What do you get for checking in?", "What would your family struggle with?", "What happens if nobody checks in?". It SHALL be followed by one plain instruction of 10 to 20 words.
3. STEP 1 SHALL tick after a check-in in this tab session. Step 2 SHALL tick after a Death Drill. Step 3 SHALL tick when a keeper's link has been opened. Step 3 SHALL show sub-ticks for Overdue, Final reminder sent, Grace period, Released and "Open a keeper's link". Ticks SHALL never untick during the session, even when a check-in resets the state.
4. THE steps MAY be done in any order. The current step SHALL be the first one not done. Step 2 SHALL offer a link to `/vault/drill`. Steps 1 and 3 SHALL point in words to the controls in the Status_Panel.
5. WHEN all three steps are done, THE Demo_Guide SHALL say "That's the whole cycle." and offer "Start a fresh demo" and "Make a real account".
6. "Hide the ghost" SHALL leave a small "Show the ghost" button in the same place. The choice SHALL be remembered per device in `localStorage`, with storage errors ignored.
7. THE step list SHALL keep `data-testid="demo-guide"`, and the guide SHALL keep `data-testid="ghost-guide"`.

### Requirement 15: Setup checklist

**User Story:** As a new Owner, I want a short checklist that already shows some progress, so that setup feels quick.

#### Acceptance Criteria

1. WHILE the Owner is outside demo mode and setup is not finished, Home SHALL show the Setup_Checklist in place of the ghost's setup card.
2. THE Setup_Checklist SHALL list two items already ticked ("Account created", "Disclaimer read"), then the four existing steps: passphrase, first entry, keepers, check-in rhythm. It SHALL show progress as words, such as "Getting ready: 1 of 4 done".
3. EACH step SHALL tick itself from real state through the existing `currentSetupStep` rules, and SHALL link to the place it is done: the Unlock_Bar on `/vault`, `/vault/new?type=letter`, `/keepers` and `/settings#rhythm`. Step 4 SHALL keep the "Keep 30 days" button.
4. THE entry count for the checklist SHALL come from the entry metadata list (`GET /api/vault/entries`) without decrypting, so the checklist is right while the vault is locked.
5. WHEN all four steps are done, THE Setup_Checklist SHALL disappear. "Hide the ghost" SHALL hide it, following Requirement 14.6.

### Requirement 16: Vault

**User Story:** As an Owner, I want my entries, my "Before I die" list and the Death Drill side by side, so that I can fix a gap the moment I see it.

#### Acceptance Criteria

1. ON Desktop, `/vault` and its sub-routes SHALL show a list column (about 260 px) and a detail pane. The list column SHALL hold the Death Drill row, the entries grouped by type with counts and a "+" per type, and the "Before I die I want to…" list. ON a Phone, the list and the detail SHALL be two stacked screens, and the detail screen SHALL have a "Your vault" back link.
2. THE detail pane SHALL show the Death Drill report on `/vault/drill`, the editor with type T selected on `/vault/new?type=T`, and the entry on `/vault/:id`. On `/vault` it SHALL show an empty state with the ghost. An unknown T SHALL open the editor with no type chosen.
3. WHILE the vault is locked, THE Vault and Keepers views SHALL show the Unlock_Bar at the top of the workspace. It SHALL hold a label, the passphrase field, "Unlock" and a "Why do I need this?" disclosure. It SHALL never be a modal and never cover "Check in now". WHEN the vault has no key yet, the bar SHALL offer the existing passphrase setup instead.
4. THE Unlock_Bar SHALL name the target when it has one ("Unlock to open a new account instructions entry"), and after unlocking, that target SHALL open. IN demo mode, the passphrase SHALL be pre-filled, shown as dots and labelled "Demo passphrase filled in", so unlocking takes one press.
5. IF the passphrase is wrong, THEN the bar SHALL show the existing inline error and return focus to the field.
6. THE Death Drill report SHALL show "Rehearse again", a note on what the AI read ("3 of 4 entries and 1 of 2 'Before I die' items", counted from the AI flags), "What your family would face" with the day labels, the source line, "Gaps to fix" with a count, and the closing line.
7. EACH gap SHALL offer a button that opens `/vault/new?type=T&from=drill&gap=N`, built from the validated entry type and the gap's index only. WHEN that entry is saved, THE detail pane SHALL return to the report, the gap SHALL read "Added: <title>. Rehearse again to refresh.", and focus SHALL land on it. Each type group in the list column SHALL show its gap count as a badge.
8. THE last Death Drill report SHALL stay in memory for the tab session until it is run again or the vault is locked.
9. THE editor SHALL keep the input warnings, the first-save disclaimer reminder, the "AI may use this" flag and the existing save, edit and delete behaviour.
10. THE views SHALL keep `data-testid` `vault-entry`, `bucket-item`, `drill-result`, `drill-gaps` and `drill-closing`.

### Requirement 17: Keepers

**User Story:** As an Owner, I want to see each keeper and what they get, so that I understand the "any k of n" rule.

#### Acceptance Criteria

1. `/keepers` SHALL explain the threshold in words, with loss tolerance: "Any 2 of your 3 keepers can open your vault together. One can be lost and it still opens. Nobody can open it alone."
2. THE view SHALL show one row per keeper with their delivery state in words and the existing actions: send with my email app, copy, then "I've sent it".
3. THE view SHALL show "What they get, and when": nothing unless the vault is released, at the earliest on the Schedule's release date.
4. THE view SHALL keep the existing contact, share and re-key logic and `data-testid="contact-list"`.

### Requirement 18: Settings

**User Story:** As an Owner, I want settings in one quiet place, so that occasional changes are easy to find.

#### Acceptance Criteria

1. `/settings` SHALL hold, in order: the check-in rhythm (`id="rhythm"`), the demo mode toggle with its current rules, the disclaimer summary and link, an "Advanced" disclosure holding the proof-of-life ping panel, and "Sign out".
2. "Sign out" SHALL call the existing `POST /api/auth/logout`, discard the vault key and go to `/signin`.
3. THE ping panel SHALL keep its behaviour and `data-testid="ping-url"`.

### Requirement 19: Outbox

**User Story:** As a Visitor, I want to read the emails the app would have sent, so that I can see the release happen.

#### Acceptance Criteria

1. WHILE demo mode is on, `/outbox` SHALL list every Outbox message, newest first. Each row SHALL show a day label, the recipient ("To you" or the keeper's address), the subject and a "Read" disclosure for the body.
2. THE day label SHALL be "Setup" for the keeper-notice email and "Day N" (counted from the last check-in) for the others. Messages from before the last check-in SHALL be labelled "Earlier".
3. Rows for release emails SHALL offer "Open <keeper>'s link", which opens the release link found in the body (same origin, `/release?token=` only) in the same tab and records step 3's last sub-tick.
4. A message SHALL carry a "New" tag until the Visitor opens `/outbox` or reads it. The navigation Outbox item SHALL show the count of new messages.
5. THE Outbox SHALL end with "Next, only if nobody checks in:", listing the emails still to come, with their days and recipients, taken from the Schedule.
6. Demo Home SHALL show the newest 3 rows on Desktop and the newest 4 on a Phone, with "All messages (N)".
7. WHILE demo mode is off, `/outbox` SHALL say that demo mode is off and link to Settings.
8. Rows SHALL keep `data-testid="outbox-message"`.

### Requirement 20: Disclaimer page and line

**User Story:** As an Owner, I want the disclaimer one tap away everywhere, so that I always know what not to store.

#### Acceptance Criteria

1. `/disclaimer` SHALL show the full `DISCLAIMER.md` text in the owner look, with a "Back" link, whether or not the visitor is signed in.
2. THE one-line disclaimer and its "Read the full disclaimer" link SHALL appear at the end of the Status_Rail on Desktop. On Phone and Tablet they SHALL appear at the end of the content of every Owner_View, the vault editor included, and through the header's (i) link.
3. WHILE a real (non-demo) Owner has not acknowledged the disclaimer, THE App SHALL show the existing acknowledgement modal before any Owner_View content, restyled.
4. THE first-save reminder SHALL keep its current rule.

### Requirement 21: Check-in link page

**User Story:** As an Owner, I want a reminder link to check me in only when I press a button, so that a mail scanner opening the link cannot check me in.

#### Acceptance Criteria

1. WHEN `/checkin/verify?token=…` is opened, THE page SHALL NOT call any API that checks in or uses up the link.
2. THE page SHALL say what the link does and that nothing has happened yet, and SHALL show one Primary_Button, "Yes, I'm still here".
3. WHEN "Yes, I'm still here" is pressed, THE page SHALL call `POST /api/checkin/verify` with `{ "token": "…" }` in the JSON body.
4. THE server SHALL serve `/api/checkin/verify` for POST only. A GET SHALL return 404 and SHALL NOT read or change any link or check-in state.
5. THE POST SHALL keep today's rules and response: a single-use link that must not be expired, an atomic claim, a refusal once released (409), and `{ ok, message, displayName, state, lastCheckinAt, dueAt }` on success.
6. WHEN the check-in succeeds, THE page SHALL show "Welcome back.", the new due date, the template Calavera (the vault is locked here) and "Back to your vault". That link SHALL go to `/vault`, which goes through sign-in when there is no session. The link SHALL NOT sign the Owner in.
7. IF the link is used, expired or missing, or the vault is released, or the network fails, THEN the page SHALL show the matching existing error text, which says what happened and what to do next.
8. THE page SHALL end with the one-line disclaimer and its link.
9. Route tests SHALL cover: GET does not touch the database; a valid POST claims the link once and records the check-in; a second POST and an expired token are refused.

### Requirement 22: Check-in count

**User Story:** As an Owner, I want my check-ins counted, so that the marigolds show how long I have kept it up.

#### Acceptance Criteria

1. Migration `0004` SHALL add `checkin_count INTEGER NOT NULL DEFAULT 0` to `checkin_state`.
2. WHEN a check-in is recorded (through `POST /api/checkin` or the check-in link), THE server SHALL add 1 to `checkin_count`, in the same batch as the state update. A ping SHALL NOT change it.
3. `/api/me` SHALL return the count as `checkin.checkinCount`.
4. THE `CheckInState` type, the state machine and its property tests SHALL stay unchanged.

### Requirement 23: Release portal

**User Story:** As a keeper, possibly grieving, I want a calm, plain page, so that I can open what was left for me at my own pace.

#### Acceptance Criteria

1. THE Release_Portal SHALL match `B-Phone-Release.png`: linen background, ink text, a small candle mark with "Last Will.exe", the heading "A message left for you", the intro ending "Take your time.", the explanation, one labelled field per share ("Share 1 · yours", "Share 2 · from another trusted person"), "Share entered" under a filled field, and the links "Can't find a share?" and "What is this?".
2. THE portal SHALL have a calm sticky footer holding the Memorial_Candles, "N of k candles lit." (a polite live region), "Each candle stands for one share received." and a full-width moss "Open the vault" button.
3. "Open the vault" SHALL stay enabled. WHEN it is pressed with fewer than k shares, focus SHALL move to the first empty field and the page SHALL say "Enter 1 more share." (or the right number).
4. "Can't find a share?" and "What is this?" SHALL open calm, in-page explanations.
5. THE portal SHALL show no ghost, no jokes, no papel picado, no timers, no owner Demo_Banner and no owner-side errors. It SHALL keep the calm error allowlist.
6. THE portal SHALL show the same data as today, keep the 1-hour reuse window, keep "Fill in the demo shares" for demo vaults, and keep `data-testid` `memorial-candles`, `memorial-candle`, `memorial-label` and `released-entry`.
7. THE reading view SHALL group entries by type in one column at most 36em wide.
8. THE unlit Memorial_Candle SHALL share its outline with the Keeper_Candles on desktop Home, so the owner's unlit candles become the keeper's candles.
9. WHILE the vault belongs to a demo account, THE portal SHALL show a calm bar at the top, "Demo: this is what a keeper would see.", with a "Back to the demo" link to `/`. Real vaults SHALL NOT show it.

### Requirement 24: Demo disclaimer folded into "Try the demo"

**User Story:** As a Visitor, I want to start the demo with one press, so that no disclaimer wall stands between me and the demo.

#### Acceptance Criteria

1. THE sign-in page SHALL show the one-line disclaimer and a "Read the full disclaimer" link directly above "Try the demo".
2. WHEN "Try the demo" or "Start a fresh demo" is pressed and the demo account exists, THE client SHALL call the existing `PUT /api/settings/disclaimer-ack` before showing Home, so a Visitor never sees the acknowledgement modal.
3. Real accounts SHALL keep the acknowledgement modal (Requirement 20.3).

### Requirement 25: Accessibility

**User Story:** As an Owner using a keyboard or screen reader, I want every screen to work for me, so that I can keep my vault without help.

#### Acceptance Criteria

1. EVERY text and UI colour pair SHALL meet WCAG 2.1 AA: 4.5:1 for normal text, 3:1 for large text, control boundaries and focus rings. `design.md` SHALL record each pair's ratio.
2. EVERY action SHALL work with a keyboard alone, in DOM order, with a visible focus ring and no trap. Escape SHALL close the result card and the account menu.
3. EVERY Owner_View SHALL have exactly one `h1`, which can be visually hidden.
4. AT 200% zoom on a 1280 px screen, THE layout SHALL switch to the Tablet layout with the Status_Dock, and nothing SHALL be cut off.
5. Drawings that carry meaning (the To_Scale_Line, the mini line, the time-left bar) SHALL have a text equivalent.

### Requirement 26: Live regions

**User Story:** As a screen-reader user, I want to hear changes that matter and nothing else, so that the demo clock does not flood me.

#### Acceptance Criteria

1. THE Status_Panel SHALL hold the only status live region (polite). It SHALL announce state changes only, such as "Status: Final reminder sent.", and never clock ticks.
2. A second polite region SHALL announce new Outbox messages, batched within 1 second, such as "2 new messages: Time to check in, to you; Final reminder, to you."
3. A third polite region SHALL announce the other results: Calavera ready, Death Drill ready with the gap count, Copied and Saved.
4. Errors after a submit SHALL use `role="alert"`. The day readout SHALL NOT be live.

### Requirement 27: Motion

**User Story:** As an Owner sensitive to motion, I want all animation off when I ask for it, so that the app is comfortable.

#### Acceptance Criteria

1. Swaps SHALL take 150 to 250 ms and the wax refill 400 to 600 ms. The only looping animation SHALL be the flame flicker in OVERDUE and FINAL_REMINDER, which encodes the state, as in spec 3.
2. WHILE Reduced_Motion is set, ALL animations and transitions SHALL be off, including the flicker, the relight and the memorial fade. "New" SHALL be shown as a text tag, and nothing SHALL scroll automatically.
3. THE Release_Portal SHALL have no motion except the existing slow memorial fade, which Reduced_Motion turns off.

### Requirement 28: Copy and tone

**User Story:** As the maintainer, I want all copy in one module and in the agreed voice, so that tone stays consistent.

#### Acceptance Criteria

1. ALL new user-facing strings SHALL live in `src/client/copy.ts` and SHALL pass `test/copyStyle.test.ts` (no em or en dashes, no "judge").
2. Owner copy SHALL follow `ux-tone.md` (playful, with the ghost). Release_Portal copy SHALL be calm and plain. Error messages SHALL say what happened and what to do next.
3. THE copy SHALL use British English and the app's terms: check-in, calavera, vault entries, "Before I die I want to…", Death Drill, keepers, proof-of-life ping, demo, release portal, shares.

### Requirement 29: Constraints

**User Story:** As the maintainer, I want the redesign to leave the working system alone, so that nothing regresses before submission.

#### Acceptance Criteria

1. THE redesign SHALL NOT change logic, cryptography or API contracts, except the two server changes in Requirements 21 and 22.
2. EVERY existing test SHALL pass, and existing `data-testid`s SHALL stay on the elements that survive.
3. THE only new dependencies SHALL be the two `@fontsource` font packages. Visuals SHALL be CSS and inline SVG.
4. THE AI data rules SHALL stay as they are: only entries and items marked "AI may use this" are ever sent.
5. ALL work SHALL be committed on the `redesign` branch, one commit per task, staged by file name, never staging `design-ref/`, `reports/` or `research_notes/`. Nothing SHALL be deployed, and migration `0004` SHALL be applied to the local database only.
