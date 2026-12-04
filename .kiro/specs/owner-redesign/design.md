# Design Document: owner-redesign (spec 4)

## Overview

The current owner UI is one long page (`VaultPage`) that stacks the check-in banner, guide, vault, clock, ping, outbox and settings as equal cards. This spec replaces it with concept B, "Status Dock". The check-in status lives in the frame: a sticky rail on desktop and a dock above the tab bar on phones. Four destinations hold everything else. Desktop Home adds concept C's to-scale line, which ends in three unlit keeper candles. The keeper lights those same candles on the release portal, and that hand-off is the signature moment.

Sources, in order of authority: `design-ref/KIRO-PROMPT.md` (with its answers to the §9 open questions), `design-ref/ux-concepts.md` §3, §5 and §8, `design-ref/option-b/*.dc.html` (colours, type, spacing and SVG) and the PNGs, then `design-ref/ux-research-report.md` for anything still open.

Unchanged: crypto (`src/client/crypto/*`), the state machine, AI request building and validation, release filtering, every API route and response except the two allowed changes, and every existing test.

## Decisions on points the sources leave open

| # | Question | Decision | Why |
|---|---|---|---|
| D1 | The design files loop the flame and halo in every state, but §3.10 says "nothing loops" | The flame flickers only in OVERDUE and FINAL_REMINDER, as in spec 3 (`candleMode` "unsteady"). The halo is static. | Research principle 26: every decorative effect encodes real state. It also keeps the spec 3 candle tests and behaviour. |
| D2 | §3.5 asks for question prompts, and `ux-tone.md` bans rhetorical questions | Each guide step opens with a real question that the visitor answers by acting, followed at once by a plain instruction | A prompt the reader acts on is not rhetorical. The questions are the three prompts the user asked for. |
| D3 | A rail ladder (B) or the design's "Next events" list | The rail shows the design's list of the next dated events. The to-scale line lives on Home only. | It matches the design, and it is cut 5 in B7. It also avoids drawing the timeline twice on desktop Home. |
| D4 | The dock's expand sheet | Cut (B7 cut 1). Pressing the dock's state area opens Home. | Home already shows the full status. |
| D5 | The setup action in the dock | Cut (B7 cut 4). The checklist's own links are used. | Fewer dock states. |
| D6 | "10 check-ins since March" | Shows "10 check-ins". No start date is stored, and adding one would be a third server change. | Prompt constraint. |
| D7 | Masked email on the check-in link page (§3.9) | Not shown. The page cannot look up a token without using it up unless the server changes again. | Prompt constraint. |
| D8 | Where the magic link lands | Unchanged: the server redirects to `/vault`. For a new owner, that view opens with the passphrase step, which is setup step 1. | No server change. |
| D9 | Rendering both rail and dock | Only one is rendered, chosen by a `useBreakpoint()` hook (`matchMedia`). | One status live region, one "Check in now" in the DOM. |
| D10 | Phone layout mechanics | The page scrolls normally. The dock and tab bar use `position: sticky; bottom` and CSS `order`, so the DOM order stays nav, aside, main. | The browser chrome still collapses on scroll, and the DOM order follows B6. |
| D11 | The entry count while locked | Read from `GET /api/vault/entries` metadata (types and AI flags only, no decryption). | The setup checklist and the "AI read 3 of 4 entries" note are then right while the vault is locked. It uses an existing endpoint. |
| D12 | Intervals over 30 days on the line | A segment longer than 30 days is drawn 30 days wide with a zigzag break and the label "N days, shortened". | §1 T3: never a silent break. |
| D13 | "Day N" while the demo clock is paused | The readout holds the value it had when paused. After a state change (Advance clock, Check in now), it shows the new phase's start day. | The server only moves on ticks, so a live count would run ahead of the state. |
| D14 | The old `/demo` route | Redirects to `/` (Home holds the guide and the outbox). | It keeps old links working. |
| D15 | Release links in the outbox | The client takes `/release?token=…` out of the email body and opens it on the current origin. The host is ignored. | `APP_URL` points at the live site, even in local dev. |
| D16 | The portal's "Open the vault" | Stays enabled. With too few shares it moves focus to the first empty field and says how many are missing. | §3.8. A silently disabled button confuses people. |
| D17 | The demo bar on the portal (§3.8) | Not added. The portal matches the PNG. "Fill in the demo shares" stays. | The prompt says "exactly as in" the PNG. |
| D18 | Removing Tailwind's default palette | Done in task 8, once every component uses tokens. Tokens are added next to the defaults in task 1. | Each task leaves the app working and styled. |
| D19 | `gapHref` | Kept as is, because `test/aiValidate.test.ts` checks it. A new `drillGapHref(type, index)` builds `/vault/new?type=T&from=drill&gap=N`. | Every existing test stays green, and the old format still redirects. |

## Architecture

### Component tree

```
App (BrowserRouter)
├─ /signin                SignInPage (owner look, papel picado, disclaimer line above "Try the demo")
├─ /disclaimer            DisclaimerPage (public, owner look)
├─ /checkin/verify        CheckinLinkPage (public, deliberate press)
├─ /release               ReleasePage → ShareCollector (calm register)
├─ /demo, /demo/outbox    <Navigate> to / and /outbox
└─ OwnerLayout (route element, <Outlet/>)
   ├─ OwnerProvider       me, vault key, entry metadata, contacts, demo clock, outbox, calavera, drill report,
   │                      guide progress, announcer
   ├─ DisclaimerModal     real accounts that have not acknowledged it
   └─ OwnerFrame
      ├─ SkipLinks · PapelPicado · DemoBanner · Header (mark, nav or tab bar, lock state, account menu)
      ├─ <aside id="status" aria-label="Status">  StatusRail | StatusDock
      └─ <main id="main">
         ├─ /                HomePage
         ├─ /vault/*         VaultLayout → EntryList + (EmptyDetail | DrillReport | EntryEditor)
         ├─ /keepers         KeepersPage
         ├─ /settings        SettingsPage
         └─ /outbox          OutboxPage
```

### Shared state (`OwnerProvider`)

One context, built from small hooks. Everything is in memory for the tab, unless stated.

| Hook | Holds | Source | Notes |
|---|---|---|---|
| `useMe(3000)` | `me` | `/api/me` (existing hook, unchanged) | 401 sends the visitor to `/signin` |
| `useVaultKey()` | key, status, unlock, setup, `lock()` | existing hook, lifted from `VaultPage` | `lock()` (new) clears the key and sets `locked`. Never stored. |
| `useEntryMeta()` | `{ id, entryType, aiFlag }[]` | `GET /api/vault/entries` | no decryption. Reloaded after save, delete and re-key. |
| `useContacts()` | keeper list and `thresholdK` | existing `GET /api/contacts` | used for the "3 keepers" wording |
| `useDemoClock()` | `running`, `start`, `pause`, `advance`, `heldDay` | logic moved from `AdvanceClock` | keeps ticking across routes. Pauses at RELEASED. |
| `useOutbox()` | messages, new count, `markSeen()` | `/api/demo/outbox` every 2 s, demo only | arrivals feed live region B |
| `useCalaveraSlot()` | open or closed, lines, source, the check-in it belongs to | lines from `useCalavera` | the slot survives route changes |
| `useDrillReport()` | last report, added gaps | `DeathDrill` logic | cleared on `lock()` |
| `useGuideProgress()` | steps 1 to 3 and step 3's sub-ticks | observed state, `sessionStorage` per owner | monotone, never unticks |
| `useAnnouncer()` | `announce(region, text)` | | three polite regions (see Live regions) |

`Calavera.tsx` is split into `useCalavera(displayName, vaultKey, trigger)` (the existing fetch, template, AI and fallback logic, moved without changes) and a view. The slot then keeps its lines when it closes and reopens.

### Pure modules (new, unit and property tested)

| Module | Exports | Rules |
|---|---|---|
| `lib/schedule.ts` | `schedule(c, msPerDay)`, `nextEvent`, `pastEvents`, `daysLeft`, `phaseDay`, `totalDays` | due = `overdueAt ?? dueAt`. Final = `finalReminderAt ?? due + 2d`. Grace = `graceStartAt ?? final + 2d`. Release = `releasedAt ?? grace + interval`. `REMINDER_GAP_DAYS` is imported from `shared/stateMachine.ts`. Total days = due day + 4 + interval (18 for the demo). |
| `lib/clockReadout.ts` | `clockReadout({ c, now, msPerDay, running, held })` | Day = phase start + whole days since the phase anchor, clamped to the phase window. While paused it holds the value (D13). |
| `lib/lineGeometry.ts` | `lineGeometry(sched, lastCheckinAt, now, { width, maxDays: 30 })` | x is monotone in time and stays within [0, width]. Segments of 30 days or less get equal px per day. Longer ones are capped at 30 day-widths and return a `break`. |
| `lib/outboxRows.ts` | `outboxRows(messages, c, msPerDay)`, `releasePathFrom(body)`, `upcoming(sched, keepers)` | Kinds come from the `COPY.email` and `COPY.release` subjects. The keeper notice is "Setup", messages from before the last check-in are "Earlier", others are "Day N". The release path regex is `/\/release\?token=[A-Za-z0-9_-]+/`. |
| `lib/guideProgress.ts` | `observe(prev, me, flags)`, `currentStep(p)` | A union of ticks over time. The current step is the first one not done. |
| `lib/marigolds.ts` | `marigoldMarks(count)` | `min(count, 12)` marks, then `extra = count − 12`. A mark is a milestone when its ordinal is a multiple of 10. |
| `lib/drill.ts` | add `drillGapHref(type, index)` | built from a validated `EstateType` and an integer only, never from AI text |

## Routes and redirects

| Route | Element | Locked parts |
|---|---|---|
| `/` | HomePage | none |
| `/vault` | VaultLayout with the empty detail | list titles, editor |
| `/vault/drill` | DrillReport in the detail pane | Rehearse needs the key for the closing line and AI |
| `/vault/new?type=T` | EntryEditor (T pre-selected, focus in Title) | yes |
| `/vault/:id` | EntryEditor for that entry. An unknown id shows "That entry is not in your vault. Pick one from the list." | yes |
| `/keepers` | KeepersPage | share actions |
| `/settings` | SettingsPage | none |
| `/outbox` | OutboxPage (demo only) | none |
| `/disclaimer` | DisclaimerPage (public) | none |
| `/checkin/verify` | CheckinLinkPage (public) | none |
| `/release` | ReleasePage (public, calm) | none |
| `/signin` | SignInPage | none |

Redirects, all client-side with `<Navigate replace>`:

- `/vault?new=T` becomes `/vault/new?type=T` (inside VaultLayout, before anything renders);
- `/demo/outbox` becomes `/outbox`, and `/demo` becomes `/`;
- an unknown path becomes `/`;
- an Owner_View without a session becomes `/signin`, keeping `?error=`.

The server's `/?error=link` therefore lands on `/signin?error=link`.

## Layout

### Breakpoints

| Width | Top | Status | Bottom |
|---|---|---|---|
| under 768 px (Phone) | papel picado, demo banner (1 line), 54 px header | Status_Dock, sticky above the tab bar | 58 px tab bar plus the safe area |
| 768 to 1023 px (Tablet) | papel picado, demo banner, 62 px header with nav | Status_Dock, sticky at the bottom | none |
| 1024 px and up (Desktop) | papel picado, demo banner, 62 px header with nav | Status_Rail: 320 px (1024 to 1279), 340 px (1280 and up), sticky `top: 8px`, `max-height: calc(100dvh - 16px)`, scrolls inside | none |

- **Desktop grid.** `max-width: 1280px`, padding `8px 24px 14px`, columns `rail minmax(0,1fr)`, gap 24.
- **Vault on desktop.** The workspace splits into a 240 to 260 px list and a detail pane (at least 360 px).
- **Phone order.** `.owner-frame` is `flex-direction: column; min-height: 100dvh`. `main` has `order: 1; flex: 1`, the dock `order: 2; position: sticky; bottom: calc(58px + env(safe-area-inset-bottom))` and the tab bar `order: 3; position: sticky; bottom: 0`.
- **Keyboard open.** `.owner-frame:has(:is(input:not([type=checkbox],[type=radio]), textarea, select):focus)` hides the dock and tab bar below 768 px.
- **Short viewports.** At `max-height: 479px`, the dock and tab bar become `position: static`, and the dock shows one row.
- **Zoom.** At 200% zoom, a 1280 px screen is 640 CSS px, so the Phone layout is used.

### Dock state table (Phone and Tablet)

| Situation | Row 1 | Row 2 | Row 3 | Row 4 | About |
|---|---|---|---|---|---|
| ACTIVE, Home, not demo | "Check in now", full width | | | | 72 px |
| ACTIVE, other view, not demo | small candle, "All is well", "12 of 30 days left", marigolds | "Check in now" (right) | | | 76 px |
| OVERDUE to GRACE, not demo | eyebrow and state, next event line | "Check in now", wide | | | 120 px |
| RELEASED, not demo | "Released on <date>", links to Home | | | | 52 px |
| Demo, any state | candle, "Status · Day N", state, next event, "Check in now" | mini to-scale line | Start/Pause, Advance clock, "Day N", "1 day = 1 s" | latest message link | 210 px |
| Result card open | candle, "Welcome back.", line, marigolds, Close | calavera card (arched), credit, Copy | | | about 45% of the screen |

### Rail contents (Desktop), top to bottom

1. Eyebrow "Status" (plus "· Day N" in demo), then the state name (h2, Fraunces 28 px, coloured by state, with an icon).
2. Candle (42×106) with the one-line state description, the Marigold_Marks and the count, over a 2 px bottom rule.
3. The next events as a list: a 58 px date column and the text.
4. "Nothing has been sent to your keepers yet." (OVERDUE to GRACE).
5. "Check in now" (full width, 56 px) and the helper "One press resets the clock to N days."
6. The Calavera_Slot: after a check-in, while the state is ACTIVE, the helper's line becomes one compact row, "Welcome back." (jade, bold) "Your calavera is ready." and a "Read it" link to Home that focuses the Calavera_Card. Same 13 px line, so the rail does not grow. The poem is never in the rail.
7. Demo: the clock section (heading and rate, "Day N of T" with Running or Paused, then the buttons), then the latest message.
8. The one-line disclaimer and its link.

Height budget at 1280×900: the rail may be 726 px tall (900 minus the 152 px header and 22 px). The tallest demo state, Overdue, measures 705 px. To get there the rail lost its spare error gap (6 px, now only rendered with an error) and the clock's sentence under the readout (20 to 40 px), which repeated "Running" and the guide's step 3.

### Home

- **Phone, not demo.** The status block, with the h1 state name in Fraunces 40 px: next due date in bold, time-left bar (10 px, jade on raised), "N of M days left", "Every M days · Change" and the mini line. Then "What happens next" (text list), "Already happened" and the Setup_Checklist or the "Next steps" ghost suggestion.
- **Phone, demo.** The Demo_Guide, then the outbox preview (4 rows). The status lives in the dock (see the PNG).
- **Desktop, not demo.** A visually hidden h1 "Home". Then "What happens next" with the To_Scale_Line (viewBox 828×170), then two columns: "Already happened" with the marigolds (and the Calavera_Card under it once there has been a check-in in this tab), and the Setup_Checklist or "Next steps".
- **Desktop, demo.** The guide (dashed 1 px `line` border, radius 20, a 52 px ghost column), then the To_Scale_Line, then a grid `1fr 250px`: the outbox preview (3 rows, `rail` panel, radius 18) and the Calavera_Card (`raised`, arched radius `126px 126px 16px 16px / 70px 70px 16px 16px`).
- **Calavera_Card open.** After a check-in, or from "Read it" or "Show it again", the card becomes the full calavera (`CalaveraView`, wide arch, h2, Copy) with a Close button. In the demo the grid widens to `1fr 380px` so poem lines do not wrap, and the outbox preview drops to 2 rows and the short note, so Home stays 900 px through the release. Close folds it back to the small card and focus goes to "Show it again".

### To_Scale_Line geometry (from `B-Desktop-Trial.dc.html`)

- The start is at x = 112 and the release at x = 604 (for the 18-day demo, 27.33 px per day). The line is at y = 104. Notches are `line` coloured, 3 px tall, one per day.
- Segments: jade solid from the check-in to due, marigold solid from Overdue to Final reminder, coral solid from Final reminder to now. Coral dashed `5 4` runs from now to grace, and coral dashed at 75% opacity from grace to release. Past is solid, future dashed.
- Boundary ticks are bone at 80% opacity, 14 px tall, with day or date labels below in 12.5 px bold. Phase labels sit under them: "All is well" in jade, "Overdue" in marigold, "Final reminder sent" and "Grace period" in coral.
- Emails sit above the boundaries. A sent email is a filled marigold envelope with its subject, and the newest carries a "New" pill. A pending one is a dashed muted outline labelled "not sent yet". A dotted connector runs to the line.
- Now: a jade dashed vertical from y = 24, a 9 px circle with the flame, and "You are here · Day N" in jade at the top.
- Release: an outlined diamond, a dotted marigold connector, then one dashed bone candle per keeper (12×24, wick). Beside them: "Day 18 · Released", "3 keepers each get a link." and "Any 2 of 3 can open the vault."
- Check-ins: two marigolds left of the start with "N check-ins" and "today" or the date.
- The SVG is `aria-hidden`. A visually hidden `<ol>` gives every event in words, as in the design file.

## Visual system

### Tokens (`src/client/index.css`)

```css
@theme {
  /* Candlelit night (owner) */
  --color-night: #1B1420;        /* page */
  --color-night-deep: #150F19;   /* tab bar */
  --color-rail: #241A2A;         /* rail, outbox panel, dock */
  --color-band: #2B2031;         /* demo banner */
  --color-raised: #33263A;       /* calavera card, bar track */
  --color-hairline: #3A2C42;     /* decorative borders */
  --color-line: #4A3A52;         /* decorative rules, notches, "not yet" pill border */
  --color-bone: #F3E9D7;         /* text */
  --color-bone-muted: #C7B8A4;   /* secondary text, outline button borders */
  --color-dusk: #8E7C96;         /* dashed day rings (decorative) */
  --color-dock: #261C2C;         /* phone and tablet status dock */
  --color-marigold: #F2A31B;     /* primary, links, active nav */
  --color-marigold-deep: #E0870C;
  --color-marigold-shade: #C47F0A;
  --color-marigold-core: #9C4F08;
  --color-jade: #7FD1C7;         /* "All is well", done ticks, focus ring */
  --color-coral: #FF9A7A;        /* Overdue to Grace states, owner errors */
  --color-picado-pink: #E4007C;  /* papel picado only */
  /* Calm light (release portal) */
  --color-linen: #F7F3EC;
  --color-paper: #FFFDF8;
  --color-ink: #2B2A28;
  --color-ink-muted: #5E5A54;
  --color-moss: #3D6B5A;
  --color-linen-line: #E2D9C9;
  --color-alert-ink: #991B1B;
  --font-display: 'Fraunces Variable', Georgia, 'Times New Roman', serif;
  --font-body: 'Atkinson Hyperlegible', 'Segoe UI', system-ui, sans-serif;
  --font-mono: ui-monospace, Menlo, Consolas, monospace;
  --radius-nav: 8px;
  --radius-control: 10px;
  --radius-primary: 12px;
  --radius-panel: 18px;
  --radius-guide: 20px;
  --radius-rail: 22px;
  --shadow-primary: inset 0 -3px 0 #C47F0A, 0 8px 22px rgba(242, 163, 27, 0.22);
  --shadow-nav-active: inset 0 -3px 0 #F2A31B;
  --shadow-calm-footer: 0 -10px 24px rgba(43, 42, 40, 0.05);
}
```

- **Task 8 (D18).** Adds `--color-*: initial;` above these tokens and checks that `transparent` and `current` still work.
- **Candle and flame art.** Its colours (`#A9502C`, `#CD7044`, `#E2D2B8`, `#FFC85A`, `#FFF3D2`, and the light-register `#FBF1DC`, `#D8BFA6`, `#E9D8C4`, `#F4EFE7`, `#F6D38A`, `#E08A12`, `#F7C35C`, `#FFF1CC`) stay as SVG attributes inside `components/Visual/*`. They are artwork, not UI colours.
- **Page background.** Night, plus a faint radial marigold glow behind the rail and a 6% SVG grain overlay (`feTurbulence`, `pointer-events: none`).

### Fonts

`npm install @fontsource-variable/fraunces @fontsource/atkinson-hyperlegible`. `main.tsx` imports the Fraunces full-axis roman and italic CSS (`wght`, `opsz`, `SOFT`), and Atkinson's `400.css`, `700.css` and `400-italic.css`. The exact file names are checked at install. Vite emits the `woff2` files into `dist/assets`, so no request leaves the origin. Display headings use `font-variation-settings: 'SOFT' 100` through a `soft` utility.

### Type roles

| Role | Font | Size and weight | Used for |
|---|---|---|---|
| State XL | Fraunces SOFT | 40/1.05, 620 | phone Home state (h1) |
| Page | Fraunces | 30 to 32, 480 to 600 | release h1 (32/480), Death Drill h1 (30), demo day readout (32/600) |
| State | Fraunces SOFT | 28/1.05, 620 | rail state (h2) |
| Section | Fraunces | 21 desktop, 18.5 phone, 600 | "Try this", "What happens next", "Demo outbox", "Welcome back." (23) |
| Prompt | Fraunces italic | 18.5 | guide question |
| Calavera | Fraunces italic | 15 to 15.5, hanging indent | calavera lines |
| Body | Atkinson | 14 to 16.5 | text |
| Small | Atkinson | 12.5 to 13.5 | helpers, captions |
| Eyebrow | Atkinson | 12/700, uppercase, `.09em` | "Status", "Demo clock", "Latest message" |
| Pill | Atkinson | 11.5/700, `.04em` | "New", "1 new" |

### Components

- **Buttons.** Primary: marigold, night text, 700, radius 12, `shadow-primary`, 52 to 56 px tall. Outline: transparent, a 1.5 px `bone-muted` border, bone text, radius 10, 44 px. Text links: marigold 700, underline offset 3. On the portal: moss primary, 52 px, paper text, radius 12.
- **Papel picado.** An inline SVG strip 36 px tall: a sagging string (`bone-muted`, 55% opacity) and 34×26 flags cut with `evenodd` patterns, cycling pink, marigold, jade and bone at 84% opacity. `preserveAspectRatio="xMinYMin slice"`, `aria-hidden`, still.
- **Candle.** The design SVG has a holder (`#A9502C` and `#CD7044`), a bone wax body with a highlight and drips, a wick and a three-layer flame. The wax and flame sink by a CSS `transform: translateY()` inside a `clipPath` that ends at the holder's rim, so the transition works in every browser. The height comes from `candleView`. Mode `out` hides the flame. `unsteady` adds `.flame--unsteady` (flicker). On check-in, `.candle--relight` runs once: the wax transition becomes 500 ms ease-out, and the flame scales from 0.2 to 1 over 500 ms. It keeps `data-testid="candle"` and `data-mode`. Sizes: rail 42×106, dock 30×72, result card 44×110.
- **Marigolds.** The design flower: 11 outer petals, 8 inner, a core. 17 px each, overlapping by 6 px. A milestone is 22 px. "+N" is 12.5 px muted.
- **Ghost.** The design's bone ghost, 52 px in guides, 72 px at most in empty states, and in the calavera card header. Owner side only, never in the Status_Panel itself, apart from the calavera card.
- **Keeper and memorial candles.** One shared shape module (`Visual/candleShapes.ts`). Keeper_Candles draw it dashed in bone on night. The unlit Memorial_Candle draws it dashed in `ink-muted` on `#F4EFE7`, and lit ones add the flame and halo.

## Page designs

### Status copy per state

| State | Name (colour) | Next event line | Helper or extra |
|---|---|---|---|
| ACTIVE | All is well (jade) | "Your next check-in is due Sun 3 Jan, 08:12." | "12 of 30 days left" and "One press resets the clock to 30 days." |
| OVERDUE | Overdue (marigold) | "A reminder went to you on <date>. The final reminder goes out <date>." | "Nothing has been sent to your keepers yet." |
| FINAL_REMINDER | Final reminder sent (coral) | the existing warning, then the list: "<date> Grace period starts, in N days." and "<date> Your vault will be released in N days unless you check in." | the same |
| GRACE | Grace period (coral) | "Keepers get the vault on <date> unless you check in." | the same |
| RELEASED | Released (bone-muted) | "Released on <date>. Your N keepers were each sent a link." | no button. Demo: "Start a fresh demo". |

In demo mode, dates read "Day N". Elsewhere they use `formatEventDate` (`weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'`), which gives "Sun 3 Jan, 08:12".

### Demo guide

| Step | Chip label | Question | Instruction (Desktop / Phone) | Action |
|---|---|---|---|---|
| 1 | Get your calavera | What do you get for checking in? | "Press Check in now on the left. The ghost writes a calavera about you." / "...below..." | none (points at the panel) |
| 2 | Rehearse your death | What would your family struggle with? | "Unlock the vault and rehearse your death. The Death Drill lists the gaps you left." | link "Open the Death Drill" |
| 3 | See the release | What happens if nobody checks in? | "Start the clock and stop checking in. In about 20 seconds the vault is released to your keepers." / "Start the clock below and watch the status, the clock and the newest email change together." | none, with sub-ticks |

Done chips are 24 px jade circles with a night tick and a hidden "Done:" prefix. The current chip is outlined in marigold with its number and `aria-current="step"`.

### Vault, keepers, settings, outbox

- **Vault list column.** The Death Drill row ("Rehearsed just now" or "Not rehearsed yet", then ›). Then four type groups (Letters, Account instructions, Wishes, Contact notes), each with a count, a "+" link to `/vault/new?type=T`, a gap badge and its entry rows (`vault-entry`). Then the "Before I die I want to…" block (the existing BucketList, restyled). When the list is empty, the ghost says the existing `COPY.vault.empty`.
- **Unlock_Bar.** A `rail` panel at the top of the workspace. In setup mode it shows the setup heading and hint. Otherwise a label (or the intent: "Unlock to open a new account instructions entry"), the passphrase field, the "Unlock" primary and a `<details>` "Why do I need this?" with "Your vault is encrypted in this browser. The passphrase unlocks it for this tab only." Demo: pre-filled, and labelled "Demo passphrase filled in".
- **Death Drill report.** Follows `B-Phone-Vault.png`: the h1, "Rehearse again" (outline), the note, the eyebrow "What your family would face", a vertical rule with marigold diamond markers, Day labels in Fraunces marigold, the source line in italics, "Gaps to fix" with "N found", rows of text plus a 128 px outline marigold link button "+ Add …", and the closing line.
- **Keepers.** The threshold sentence with the existing stepper, one row per keeper (email, state in words, the existing actions), and "What they get, and when".
- **Settings.** The rhythm (select with `id="rhythm"`), the demo mode switch (the existing checkbox, restyled), the disclaimer, `<details>` Advanced with PingPanel, and Sign out.
- **Outbox.** Rows follow the design: a dashed `dusk` day ring, a "New" pill, the recipient, the subject in 15 px, and an outline "Read" with `aria-expanded` that shows the body in a `pre-wrap` block. Release rows also get "Open keeper-one's link". The "Next, only if nobody checks in" footer ends the list.

### Check-in link page

The mark header, then the papel picado strip, then the h1 "Still with us?" and the text "You opened a check-in link from your email. Nothing has happened yet. Press the button to check in." A bottom strip in the dock's anatomy holds "Yes, I'm still here" (primary, full width). While working, the button reads "Checking in…". On success: "Welcome back.", "Your next check-in is due <date>.", the template calavera and "Back to your vault". On failure: the error in `role="alert"` and the link to sign in. The disclaimer line comes last.

### Release portal

Built exactly from `B-Phone-Release.dc.html`, column at most 36em wide:

- header: the candle mark and "Last Will.exe" in Fraunces 16/500 `ink-muted`;
- h1 in 32/480, intro in 18.5/1.55 ink, explanation in 16.5 `ink-muted`;
- labels in 16.5/700 with the 400 `ink-muted` suffix;
- textareas: 1.5 px `ink-muted` border, radius 10, paper background, mono 14/1.45, two rows;
- "Share entered" in 14/700 moss with a tick;
- the two help links (44 px tall), which open `<details>` blocks;
- sticky footer: paper, a `linen-line` top border and `shadow-calm-footer`. It holds the candles (30×72), "N of k candles lit." (Fraunces 19/550, polite region), the explanation (14 `ink-muted`) and the "Open the vault" moss button.

The reading view uses the same column: type eyebrow, title in Fraunces 21, body in 16.5/1.6.

Demo vaults only (the verify response carries `demoOwnerId`, which real vaults never get): a bar above the header in the same 36em column, `paper` with a `linen-line` bottom rule, "Demo: this is what a keeper would see." in 15 px ink and "Back to the demo" as a 44 px moss link to `/`. It stays on the reading view. Ink on paper is 14.11:1 and moss on paper 5.99:1, both already in the table below. No server change.

## Server changes

### Migration `migrations/0004_checkin_count.sql`

```sql
-- Spec 4: how many times the owner has checked in (POST /api/checkin or a check-in link). Pings do not count.
ALTER TABLE checkin_state ADD COLUMN checkin_count INTEGER NOT NULL DEFAULT 0;
```

Applied with `npx wrangler d1 migrations apply last-will-exe --local` only.

### `src/worker/lib/db.ts`

- `incrementCheckinCountStatement(env, ownerId)` runs `UPDATE checkin_state SET checkin_count = checkin_count + 1 WHERE owner_id = ?`.
- `getCheckinStateAndCount(env, ownerId)` runs the same `SELECT *` as `getCheckinState` and returns `{ state: rowToState(row), checkinCount: row.checkin_count ?? 0 }`. `CheckInState`, `rowToState` and `saveStateStatement` do not change.

### `src/worker/routes/checkin.ts`

- `recordCheckin` saves with `env.DB.batch([saveStateStatement(env, next), incrementCheckinCountStatement(env, ownerId)])`.
- `checkinRoutes.get('/api/checkin/verify', …)` becomes `checkinRoutes.post('/api/checkin/verify', …)`. It reads `token` from the JSON body (`c.req.json().catch(() => ({}))`), and a token that is missing or not a string goes down the existing expired path. The claim, the check-in and the response body do not change. GET then falls through to the app's `/api/*` 404.

### `src/worker/routes/settings.ts`

`/api/me` uses `getCheckinStateAndCount` and adds `checkinCount` to the `checkin` object. `src/client/api.ts` adds `checkinCount: number` to `CheckinInfo`. Until task 7, the client reads it as `?? 0`.

### Route test (`test/checkinVerify.test.ts`)

A small in-memory D1 stub implements `prepare(sql).bind(...).first/run/all` and `batch` for the statements involved, and records every call. The tests call `checkinRoutes.request()` with a fake `env`:

1. GET `/api/checkin/verify?token=t` returns 404 and records no database call.
2. POST with a valid token returns 200 with `ok`, `message`, `displayName` and `dueAt`. It sets `used_at`, saves the state as ACTIVE with a new `lastCheckinAt` and increments `checkin_count` by 1.
3. A second POST with the same token returns 400 with `COPY.errors.checkinLinkExpired`.
4. An expired token, a missing body and a non-string token each return 400 without claiming anything.
5. A released owner gets 409 with `COPY.errors.alreadyReleased`.

## Accessibility

### Contrast (WCAG 2.x formula, computed from the hex values)

Owner register (text and UI on each surface):

| Foreground | on night `#1B1420` | on night-deep `#150F19` | on rail `#241A2A` | on dock `#261C2C` | on band `#2B2031` | on raised `#33263A` | Use |
|---|---|---|---|---|---|---|---|
| bone `#F3E9D7` | 14.94 | 15.66 | 13.89 | 13.58 | 12.89 | 11.80 | text |
| bone-muted `#C7B8A4` | 9.27 | 9.71 | 8.61 | 8.42 | 7.99 | 7.32 | secondary text, outline button borders (needs 3:1) |
| marigold `#F2A31B` | 8.59 | 9.00 | 7.98 | 7.81 | 7.41 | 6.78 | links, active nav, line segment |
| jade `#7FD1C7` | 10.15 | 10.63 | 9.43 | 9.22 | 8.75 | 8.01 | "All is well", focus ring, bar fill on raised |
| coral `#FF9A7A` | 8.70 | 9.11 | 8.08 | 7.90 | 7.50 | 6.87 | Overdue to Grace states, errors |
| dusk `#8E7C96` | 4.69 | 4.91 | 4.36 | 4.26 | 4.04 | 3.70 | dashed day rings (decorative, the text inside is bone) |
| line `#4A3A52` | 1.73 | 1.81 | 1.61 | 1.57 | 1.49 | 1.36 | decorative only: rules, notches, "not yet" pill outline (the text says the state) |
| hairline `#3A2C42` | 1.39 | 1.45 | 1.29 | 1.26 | 1.20 | 1.09 | decorative panel borders only |

| Pair | Ratio | Use |
|---|---|---|
| night `#1B1420` on marigold `#F2A31B` | 8.59 | primary button text, "New" pills |
| night on jade `#7FD1C7` | 10.15 | done tick in its circle |
| bone hover on night | 14.94 | link hover |

Calm register:

| Foreground | on linen `#F7F3EC` | on paper `#FFFDF8` | Use |
|---|---|---|---|
| ink `#2B2A28` | 12.96 | 14.11 | text, focus ring |
| ink-muted `#5E5A54` | 6.19 | 6.74 | secondary text, textarea border, unlit candle outline |
| moss `#3D6B5A` | 5.50 | 5.99 | links, "Share entered" |
| alert-ink `#991B1B` | 7.51 | 8.17 | portal errors |
| linen-line `#E2D9C9` | 1.27 | 1.38 | decorative footer rule only |

| Pair | Ratio | Use |
|---|---|---|
| paper `#FFFDF8` on moss `#3D6B5A` | 5.99 | "Open the vault" |

Focus rings sit 2 px outside the control, so they are measured against the surrounding surface: jade is 8.01 to 10.63 on owner surfaces, and ink is 12.96 to 14.11 on the portal. No text uses `line`, `hairline`, `dusk` or `linen-line`.

### Keyboard and focus

- **Skip links.** "Skip to status" and "Skip to content", visible on focus.
- **Tab order.** Banner, then nav, then the Status_Panel (state, Check in now, Calavera_Slot, clock, latest), then `main`. On Desktop a check-in puts focus on the reward row; the next Tab stop is "Read it", which moves focus to the Calavera_Card heading on Home.
- **Route changes.** Focus moves to the view's h1 (`tabindex="-1"`, no smooth scroll).
- **After a check-in.** Focus moves to the result heading. Escape closes the phone result card and returns focus to "Check in now".
- **Account menu.** A disclosure button with `aria-expanded`, Escape and links.
- **Read toggles.** Outbox "Read" buttons use `aria-expanded` and `aria-controls`.
- **Release help.** The portal's help links toggle `<details>`.
- **Editor.** The detail-pane editor is not modal. "Back to the report" returns focus to the gap.
- **No traps.** Only the real-account disclaimer modal traps focus, as today.

### Live regions

| Region | Where | Speaks | Never |
|---|---|---|---|
| A, status (polite) | visually hidden, inside the Status_Panel | "Status: Grace period." on a state change | clock ticks, day changes, first render |
| B, outbox (polite) | visually hidden, in the frame | "2 new messages: Time to check in, to you; Final reminder: please check in, to you.", batched for 1 s | messages already present at load |
| C, results (polite) | visually hidden, in the frame | "Checked in. Your next check-in is due …", "Your calavera is ready.", "Death Drill ready: 4 gaps found.", "Copied.", "Saved." | errors |
| Errors | inline | `role="alert"` on submit failures | |
| Portal | the footer label | "N of k candles lit." (existing) | |

### Motion

| Effect | Duration | Reduced motion |
|---|---|---|
| State name swap | 200 ms opacity | instant |
| Wax refill and relight on check-in | 500 ms ease-out, once | instant |
| Wax burn between ticks | 1 s linear (spec 3) | stepped |
| Flicker (OVERDUE, FINAL_REMINDER) | 1.6 s loop, uneven | off, and the flame shape still differs |
| Result card open | 200 ms translate | instant |
| "New" highlight | none: a text pill | the same |
| Memorial flame | 600 ms fade once (spec 3) | off |

One `@media (prefers-reduced-motion: reduce)` block in `index.css` turns off every animation and transition class. `scrollToId` already skips smooth scrolling, and no code scrolls by itself.

## Copy

New blocks go in `copy.ts`: `frame`, `status`, `home`, `guide`, `setup`, `vaultView`, `unlock`, `keepers`, `settingsView`, `outbox`, `checkinLink`, plus additions to `release` and `disclaimer`. Existing strings are reused where they fit (`stateLabels`, `checkin.warning`, `errors.*`, `demo.*`, `calavera.*`). `release.intro` gains "Take your time." No new `COPY.errors` key is planned. If one is needed, it gets classified in `test/copyErrors.test.ts`. The release portal adds only calm strings, and its error allowlist is unchanged.

## Testing

| Test | Kind | Covers |
|---|---|---|
| `test/schedule.test.ts` | unit and `fast-check` | the boundaries strictly increase. Release minus grace equals the interval. Recorded times override derived ones. The demo total is 18. The next event is the first future boundary. |
| `test/clockReadout.test.ts` | unit | clamped to the phase window, held while paused, resets after a state change |
| `test/lineGeometry.test.ts` | `fast-check` | x is monotone and within bounds. Equal px per day for segments of 30 days or less. Labelled breaks above 30. |
| `test/outboxRows.test.ts` | unit | Setup, Day N and Earlier labels, newest first. The release path is taken only from `/release?token=`. The upcoming list. |
| `test/guideProgress.test.ts` | unit and `fast-check` | ticks never untick. The current step is the first not done. |
| `test/marigolds.test.ts` | unit and `fast-check` | `min(count, 12)` plus extra. A milestone every 10th. |
| `test/drillLinks.test.ts` | unit | `drillGapHref` builds the new link from the type and index only |
| `test/checkinVerify.test.ts` | route | Requirement 21.9 |
| `test/designTokens.test.ts` | static | no default palette classes in `src/client`, no Google font hosts in `src/client` or `index.html` |

Existing tests run unchanged, and `tsc --noEmit` and `vite build` must pass. The browser checks in task 10 use headless Chrome through the DevTools protocol, driven by a throwaway Node script outside the repo (Node's built-in WebSocket, no dependency), against `wrangler dev` with the local database:

- **Sizes.** At 1280×900 and 390×844, with `prefers-reduced-motion` off and on.
- **Measured.** `scrollHeight` of Home; the positions of the state name and "Check in now" against the viewport; the scrolls needed to do and see each demo step (the number of viewport-height moves needed to bring the control and its effect into view).
- **Keyboard pass.** Tab-only, recording the focus order and whether each step can be completed.

The numbers go into the task 10 journal line and the final report.

## Risks

- **Phone height in the demo.** The dock, tab bar, banner and header take about 350 px. Mitigations: the header is not sticky, the banner is one line, and the dock hides while typing. If 375×667 is too tight, the dock's mini line is dropped first.
- **Desktop Home at 900 px in the demo.** The guide, line, outbox and calavera card match the design at that height. If real copy overflows, the outbox preview drops to 2 rows. It does so while the Calavera_Card is open.
- **Lifting the vault key.** It moves from page state to layout state. The key is still memory-only, but it now survives route changes in the tab, which is the intended behaviour. `lock()`, sign out and closing the tab discard it.
- **Many layout states.** The dock state table above is the reference, and task 10 checks each row it can reach in the demo.
