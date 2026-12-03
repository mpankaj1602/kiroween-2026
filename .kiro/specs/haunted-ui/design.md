# Design Document

## Overview

Haunted UI is client-only polish. It adds four things and one rule set:

| Piece | Where it shows | Tone |
|---|---|---|
| `GhostGuide` (setup mode and demo mode) | Top of the vault page | Playful |
| `Candle` in the check-in banner | Owner check-in card | Playful |
| `MemorialCandles` | Release portal | Calm |
| Rewritten `COPY.errors` plus calm `COPY.releaseErrors` | Everywhere errors appear | Owner: cheeky. Release: calm |
| Shared accessibility and motion rules | All of the above | n/a |

No Worker, route, migration, dependency or network-request change. The Worker imports `COPY` from `copy.ts`, so rewriting error values changes what the Worker returns as text, but no Worker code changes.

## Architecture

```
src/client/
├── components/
│   ├── Visual/
│   │   ├── GhostSvg.tsx          inline SVG ghost, aria-hidden
│   │   ├── GhostGuide.tsx        setup mode + demo mode host
│   │   └── Candle.tsx            wax div + flame SVG (owner timer)
│   ├── Release/MemorialCandles.tsx   row of k candles (portal)
│   ├── Demo/JudgeGuide.tsx       gains an `embedded` prop (no own Card)
│   ├── CheckInBanner.tsx         renders <Candle>
│   └── Release/ShareCollector.tsx    renders <MemorialCandles>, picks calm errors
├── lib/
│   ├── setupSteps.ts             pure: which Setup_Step is current
│   └── candle.ts                 pure: candleFraction(), candleMode()
├── index.css                     keyframes, focus ring, reduced-motion block
└── copy.ts                       new blocks + error rewrite
test/
├── setupSteps.test.ts
├── candle.test.ts
└── copyErrors.test.ts
```

All three pure functions are plain TypeScript with no React, so Vitest tests them without a DOM.

## Ghost guide

### Component contract

```ts
<GhostGuide me={me} entryCount={number | null} />
```

`VaultPage` renders it in place of `{me.demoMode && <JudgeGuide />}`. `entryCount` is lifted state: `VaultPage` holds it, and `VaultEditor` receives one optional prop, `onCount?: (n: number) => void`, called after its existing load, save and delete. It is `null` until the vault is unlocked and entries have loaded. No new request is made.

### Mode selection

```
if dismissed (sessionStorage `ghost-dismissed:<ownerId>`)   -> render nothing
else if me.demoMode                                         -> demo mode
else step = currentSetupStep(...)
     step === null                                          -> render nothing
     otherwise                                              -> setup mode
```

Demo mode wins over setup mode. A judge account has finished setup, and an owner who has switched demo mode on by hand gets the demo host too. This is a deliberate trade-off: that owner loses setup hints while demo mode is on.

### Setup steps (`lib/setupSteps.ts`)

```ts
type Step = 1 | 2 | 3 | 4;
currentSetupStep(i: {
  hasVaultKey: boolean;           // me.hasVaultKey
  entryCount: number | null;      // null = unknown (vault locked)
  thresholdK: number | null;      // me.thresholdK
  intervalDays: number | null;    // me.checkin?.intervalDays
  intervalConfirmed: boolean;     // localStorage `ghost-interval:<ownerId>`
}): Step | null
```

| Step | Complete when | Ghost line (copy key) | "Show me" target |
|---|---|---|---|
| 1 Passphrase | `hasVaultKey` | `ghost.setup.passphrase` | passphrase card |
| 2 First entry | `entryCount > 0` | `ghost.setup.entry` | `#vault-editor` |
| 3 Contacts | `thresholdK !== null` | `ghost.setup.contacts` | contact setup card |
| 4 Interval | `intervalConfirmed` or `intervalDays !== 30` | `ghost.setup.interval` | `#settings` |

Rules:
- The first incomplete step is current. `null` means all four done.
- When `hasVaultKey` is true and `entryCount` is `null` (vault locked), the function returns `null`. The ghost stays quiet until the owner unlocks, so a returning owner does not see a wrong step.
- Step 4 has two buttons: "Show me" scrolls to settings, and "Keep 30 days" writes the localStorage key. The key is a UI preference, never read by the server, and it holds no vault data.
- `id="settings"` is added to `SettingsPanel`'s `Card`, and ids for the passphrase and contact cards are added the same way `JudgeGuide` already uses `id="drill"`. These are attribute-only changes.

### Demo mode

`GhostGuide` renders the ghost, a speech line, and `<JudgeGuide embedded />` below it. `embedded` removes `JudgeGuide`'s own `Card` and its heading emoji, so the ghost is the only character. The `data-testid="judge-guide"` list and the "Show me" buttons are unchanged. The three steps come from `COPY.judgeGuide.steps`. The ghost's speech is `ghost.demo.intro`, and the visible label reads "Step 1 of 3" through "Step 3 of 3" for each list item (the existing ordered list numbers, with the text label added through `ghost.demo.stepOf(i, 3)`).

The ghost does not track which demo step the judge has done. That would need new state about other components, and the requirements ask for no logic changes. The list is the guide.

### Layout and behaviour

```
┌────────────────────────────────────────────────────────┐
│ [ghost svg]  Step 2 of 4                    [Dismiss]  │
│              "Even ghosts leave notes. Add your first  │
│               entry."                    [Show me]      │
└────────────────────────────────────────────────────────┘
```

- A `Card` with `role="region"` and `aria-label` from copy.
- The step text sits inside `<div role="status" aria-live="polite">`. It changes only when the step changes, so it is announced once per step, never on each render.
- "Dismiss" is a button. It writes `sessionStorage` and unmounts the guide. The component does not move focus itself. When the focused button unmounts, the browser drops focus to the page, and the next Tab press goes to the first control after the guide, which is the check-in card.
- The ghost floats with a slow CSS animation (`ghost-float`, 4 s). It is off under reduced motion.
- Not rendered on any release or contact screen: `GhostGuide` is imported only by `VaultPage`.

## Candle timer

### Pure functions (`lib/candle.ts`)

```ts
candleFraction(dueAt, lastCheckinAt, now): number   // clamp((dueAt-now)/(dueAt-lastCheckinAt), 0, 1); 0 if span <= 0
candleMode(state): 'burning' | 'unsteady' | 'steady-low' | 'out'
```

| Check-in state | Mode | Height | Flame |
|---|---|---|---|
| ACTIVE | `burning` | `candleFraction` | steady, amber |
| OVERDUE, FINAL_REMINDER | `unsteady` | 15% | flicker (animated), rose, jagged outline |
| GRACE | `steady-low` | 10% | steady, amber, no flicker |
| RELEASED | `out` | 5% | none, plus a wick |

This is the only place the candle reads the clock. If another change alters how the demo clock works, `candleFraction` and the `now` source in `CheckInBanner` are the two places to adapt.

### Component

```tsx
<Candle fraction={f} mode={m} />
```

Markup (all inline, no library):

```
<div class="candle" aria-hidden="true">     fixed height 72px, flex column, justify-end
  <svg class="flame flame--{mode}">…</svg>  sits above the wax, so it falls as the wax shrinks
  <div class="wax" style="height: {f*100}%"/>
</div>
```

The wax is an HTML `div` and not an SVG `rect`, because a CSS `height` transition on a `div` works in every browser, while the same transition on an SVG `rect` does not in some. The flame is an inline SVG.

Smooth burn-down (Requirement 2.9):
- `.wax { transition: height 1s linear; }`. `CheckInBanner` already updates `now` every second, so each tick moves the height by one second's worth and the 1 s linear transition makes it continuous.
- `@media (prefers-reduced-motion: reduce) { .wax { transition: none; } }`. The height still updates each tick, as a step.
- Demo mode needs no special case. The demo owner has a 7-day interval, so `dueAt - lastCheckinAt` is about 7000 ms and the candle burns out in about 7 seconds. This is the shot for the video.
- After a check-in `lastCheckinAt` resets, `candleFraction` returns about 1, and the wax grows back with the same transition.

Flicker (Requirement 2.3): `@keyframes flicker` changes `opacity` and `transform: scale()/skewX()` over 0.9 s with uneven steps, which is about 1 change per second. This stays well below 3 flashes per second. `GRACE` uses the same flame without the animation class.

### Text labels

The candle is `aria-hidden`. The meaning stays in the existing text: `COPY.checkin.stateLabels[state]` and the "(N left)" text. Under reduced motion an unsteady flame is still different from a steady one: it has a jagged outline and the rose colour, and the state label already says "Overdue" or "Final reminder sent". Nothing new is read aloud.

## Memorial candles (release portal)

```tsx
<MemorialCandles total={need} lit={have} />
```

`ShareCollector` already computes `need` and `have`. It passes them in, and nothing else changes in how shares are read, combined or decrypted. The component receives two numbers and never the share values.

- Renders `total` candles in a flex row. A lit candle has a small amber flame and a soft CSS glow (`box-shadow`, `opacity` fade-in over 600 ms). An unlit candle shows an outline and no flame.
- No flicker class exists in this component.
- The count label is a visible `<p>` using the existing `COPY.release.sharesNeeded(have, need)`, and a second string, `memorial.litLabel(lit, total)`, reads "2 of 3 candles lit." Only the second sits in a `role="status" aria-live="polite"` region.
- `have` counts non-empty fields, so it changes only when a field goes from empty to non-empty or the reverse. Typing within a field never changes the count, so the live region never talks over typing.
- When all are lit, the existing "Open the vault" button becomes enabled, as it does today. The candles are not controls.
- Colours: stone and amber on the existing light theme. No ghost, no Halloween imagery, no jokes, and `memorial.*` strings are written calmly ("Each light is one share received.").

## Mischievous errors

### How the split works

`COPY.errors` is used by both the Worker (as response text) and the client. Most keys appear only on owner screens. Three keys also reach the release portal, because `ShareCollector` shows `ApiError` messages and its own fallbacks.

Design decision: keep `COPY.errors` as the owner-side object with cheeky text, add `COPY.releaseErrors` with calm text for the three shared keys, and make `ShareCollector` choose from `releaseErrors` for those:

```ts
// ShareCollector catch blocks (presentation only)
e.status === 0   -> COPY.releaseErrors.network
e.status >= 500  -> COPY.releaseErrors.serverError
decrypt failure  -> COPY.releaseErrors.decryptionFailed
otherwise        -> e.message   // already a calm release key from the Worker
```

This reads the status that `ApiError` already carries. `api()` and the Worker are untouched.

### Classification of every `COPY.errors` key

| Key | Side | Reason |
|---|---|---|
| `unauthorized` | owner | Sign-in |
| `sessionInvalid` | owner | Owner session |
| `magicLinkExpired` | owner | Sign-in page |
| `invalidEmail` | owner | Sign-in form |
| `wrongPassphrase` | owner | Vault unlock and contact setup |
| `plaintextShareRejected` | owner | Contact setup |
| `demoModeBlocked` | owner | Settings |
| `checkinLinkExpired` | owner | Emailed check-in link, opened by the owner |
| `alreadyReleased` | owner, **serious exception** | A joke would be unkind. Text stays as it is |
| `invalidInterval` | owner | Settings |
| `invalidContacts` | owner | Contact setup |
| `notFound` | owner | Vault, contacts, settings, check-in |
| `badRequest` | owner | Owner routes only |
| `pingTokenUnknown` | owner | Ping |
| `entryUnreadable` | owner | Vault editor, bucket list |
| `copyFailed` | owner | Contact setup |
| `bucketFull` | owner | Bucket list |
| `aiTooLarge` | owner | Death Drill |
| `serverError` | **shared** | Owner screens, and the portal fallback. Portal uses `releaseErrors.serverError` |
| `network` | **shared** | `api()` fetch failure on any screen. Portal uses `releaseErrors.network` |
| `decryptionFailed` | **shared** | Owner re-key in `ContactSetup`, and share failure on the portal. Portal uses `releaseErrors.decryptionFailed` |
| `shareInvalid` | release | Portal only. Already calm, unchanged |
| `vaultNotReleased` | release | Worker release routes. Already calm, unchanged |
| `releaseLinkInvalid` | release | Worker release routes. Already calm, unchanged |

Only `COPY.errors` is in scope. Other strings with ghost humour (loading, empty states, AI status lines) are already owner-tone and are untouched.

### Draft strings

Each has one light joke and the next step. Joke never replaces the fact.

| Key | New text |
|---|---|
| `unauthorized` | The ghost does not know you, and the door is locked. Request a new sign-in link from the sign-in page. |
| `sessionInvalid` | Your session has faded away, as sessions do. Sign in again from the sign-in page. |
| `magicLinkExpired` | That link vanished into the mist: it has expired or was already used. Request a new one. |
| `invalidEmail` | That email address looks a little ghostly. Check the spelling and try again. |
| `wrongPassphrase` | Wrong passphrase, and the ghost is not telling. Try again. It cannot be reset, because we never see it. |
| `plaintextShareRejected` | The server refuses to hold shares, on principle. Send each one from your own email app, then tick \u201cI\u2019ve sent it\u201d. |
| `demoModeBlocked` | Demo mode will not haunt a vault that already has entries. Create a fresh account to try the demo. |
| `checkinLinkExpired` | That check-in link has gone cold, and no check-in was recorded. Use the Check in now button in the app instead. |
| `alreadyReleased` | *Unchanged:* The vault has already been released, so a check-in can no longer stop it. Contact your keepers to talk it through. |
| `invalidInterval` | The ghost only keeps time in 7, 14, 30, 60 or 90 days. Pick one of those. |
| `invalidContacts` | A proper haunting needs 3 to 5 different keepers, and a threshold of at least 2 that is no more than their number. Adjust the list and save again. |
| `notFound` | That item has wandered off. Go back to the list and refresh it. |
| `badRequest` | The ghost did not understand that one. Reload the page and try again. |
| `pingTokenUnknown` | That ping link leads nowhere. Create a new one from the settings page. |
| `entryUnreadable` | This entry is keeping its secrets. Check that you unlocked the vault with the right passphrase. |
| `copyFailed` | The clipboard slipped through the ghost\u2019s fingers. Select the share and copy it by hand, or use the email button. |
| `bucketFull` | Your list is full at 10 items, and even ghosts have limits. Tick one off or delete one to make room. |
| `aiTooLarge` | That rehearsal was more than the ghost could read in one sitting. Unflag a few long entries for AI and try again. |
| `serverError` | Our side of the haunting broke. Wait a moment and try again. |
| `network` | The connection dropped, maybe a ghost on the wire. Check your internet connection and try again. |
| `decryptionFailed` (owner) | The vault would not open for that key. Check your passphrase and try again. The ghost can only watch. |

Calm release-side variants (`COPY.releaseErrors`):

| Key | Text |
|---|---|
| `serverError` | Something went wrong on our side. Wait a moment, then try again. |
| `network` | The connection was lost. Check your internet connection, then try again. |
| `decryptionFailed` | The vault could not be opened with these shares. Check each share for missing characters, then try again. |

`serverError` for the portal avoids the phrase "Something went wrong" alone, as `ux-tone.md` requires, by pairing it with a cause and an action.

### Guard test

`test/copyErrors.test.ts` holds an exhaustive map of every key in `COPY.errors` to `'owner' | 'release' | 'shared'`. It fails if a key is added without being classified, and it asserts that release-side and `releaseErrors` strings contain none of: the `GHOST` glyph, "ghost", "haunt", "séance", "seance", "spook", "mist". This catches a joke reaching the portal. A second assertion checks that every owner string has at least two sentences (what happened, then what to do). It cannot check that the second sentence is a real next step, so that stays a review item.

Risk: other work that adds a key to `COPY.errors` will fail this test until the key is classified. That is intentional, and the failure message names the key.

### Paused demo clock (design change after review)

Real time keeps passing on a demo account, but the state machine only advances when the clock ticks. Without a paused view the candle would burn out about 7 seconds after the demo opens and sit empty next to "All is well (0s left)". The paused view and the start flow fix that, on the client only.

**Shared running state.** `VaultPage` holds `clockRunning` (`useState(false)`) and passes it to both `AdvanceClock` (as `running` and `onRunningChange`) and `CheckInBanner` (as `clockRunning`). `DemoPage` holds its own copy for its own `AdvanceClock`. Nothing is stored and nothing is sent to the server. A page reload resets it to paused.

**View rule (`lib/candle.ts`).**

```ts
candleView(c: { state, dueAt, lastCheckinAt }, now, demo: { demoMode: boolean; running: boolean })
  -> { fraction, mode, paused }
// paused = demoMode && !running && state === 'ACTIVE'
// paused  -> { fraction: 1, mode: 'burning', paused: true }
// else    -> { fraction: candleFraction(...), mode: candleMode(state), paused: false }
```

When `paused` is true, `CheckInBanner` replaces the "(N left)" text with `COPY.candle.pausedLabel` ("The demo clock is paused"), which is also the visible label for the full candle. In any other state the real state shows, so a reload in the middle of a run still shows the truth.

**Start flow (`AdvanceClock`).** "Start the clock" does, in order:
1. `POST /api/checkin` with the existing route. It calls the route directly, not through the banner, so no calavera is requested or shown.
2. Awaits the owner refresh (`onAdvanced`, made to return its promise), so `lastCheckinAt` and `dueAt` are new before the candle is shown running.
3. `onRunningChange(true)`, which starts the existing 2 second tick interval.

If step 1 fails (for example `alreadyReleased`), the clock stays paused and the error text shows in the card. "Pause the clock" sets running to false, and the banner returns to the paused view while the state is ACTIVE.

Result: the candle starts full at the press, burns down over about 7 seconds as `dueAt` approaches, flickers in OVERDUE and FINAL_REMINDER as the ticks move the state, and goes out at RELEASED.

## Accessibility and motion

### Colours and contrast

Computed WCAG 2.1 contrast ratios (sRGB relative luminance), on the dark theme background `slate-900` (`#0f172a`) and the portal background `stone-50` (`#fafaf9`):

| Use | Colour | Background | Ratio | Requirement |
|---|---|---|---|---|
| Body text | slate-300 | slate-900 | 12.0 | 4.5 OK |
| Secondary text | slate-400 | slate-900 | 7.0 | 4.5 OK |
| Warning text | amber-200 | slate-900 | 14.3 | 4.5 OK |
| Steady flame | amber-400 | slate-900 | 10.7 | 3 OK |
| Unsteady flame | rose-400 | slate-900 | 6.6 | 3 OK |
| Wax | slate-200 | slate-900 | 14.5 | 3 OK |
| Ghost body | slate-100 | slate-900 | 16.3 | 3 OK |
| Extinguished outline | slate-500 | slate-900 | 3.75 | 3 OK |
| Focus ring | violet-400 | slate-900 | 6.6 | 3 OK |
| Portal text | stone-900 | stone-50 | 16.7 | 4.5 OK |
| Portal secondary text | stone-600 | stone-50 | 7.3 | 4.5 OK |
| Lit memorial flame | amber-600 | stone-50 | 3.05 | 3 OK, tight |
| Unlit candle outline | stone-500 | stone-50 | 4.6 | 3 OK |
| Portal candle body | stone-700 | stone-50 | 9.8 | 3 OK |
| Portal focus ring | stone-700 | stone-50 | 9.8 | 3 OK |

Rejected: `amber-500` flame on the portal (2.06) and `slate-600` outline on the dark theme (2.36). Both fail 3:1.

An existing fault: the AI disclosure line in `CheckInBanner` uses `text-xs text-slate-500` (3.75:1), below 4.5:1 for small text. This banner is already being edited, so the line moves to `text-slate-400` (7.0:1).

### Keyboard

- Every control (Dismiss, Show me, Keep 30 days) is a native `<button>`. Tab order follows the DOM, which follows the visual order. The ghost, candle and memorial candles are not focusable.
- Focus ring: `inputClass` currently uses `focus:outline-none` with a border colour change. It becomes `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400` so the ring is a real outline. The same edit applies to `buttonClass` and `ghostButtonClass`, which have no visible focus style. Release screens use `focus-visible:outline-stone-700`. This changes class names in `Shell.tsx` and the calm classes in `ShareCollector.tsx`, nothing else.
- Nothing moves focus automatically (Requirement 5.5).

### Reduced motion

One block in `index.css` covers everything:

```css
@media (prefers-reduced-motion: reduce) {
  .ghost-float, .flame--unsteady, .memorial-flame, .wax { animation: none; transition: none; }
}
```

All motion lives in these classes, so no component reads `matchMedia`. The animations are `ghost-float` (4 s, slow), `flame--unsteady` (flicker, about 1 per second), `memorial-flame` (one 600 ms fade-in on lighting) and the wax height transition (1 s linear).

## Copy blocks

New blocks in `copy.ts`, each added as a separate block to keep merge conflicts small:

- `ghost`: `{ region, dismiss, showMe, keepDefault, stepOf(n, total), setup: { passphrase, entry, contacts, interval }, demo: { intro, stepOf } }`
- `candle`: `{ pausedLabel }` only. The existing state labels carry the meaning in every other case.
- `memorial`: `{ heading, litLabel(lit, total), explain }`
- `releaseErrors`: `{ serverError, network, decryptionFailed }`
- `errors`: values rewritten in one contiguous block, keys unchanged.

## Testing

| Test | Checks |
|---|---|
| `setupSteps.test.ts` | Each step returned in order, `null` when all done, `null` when vault locked, step 4 done by flag or by non-default interval |
| `candle.test.ts` | Fraction is within 0 to 1, falls as time passes, is 0 past due, handles zero span; mode per state; a 7-day demo interval at 1000 ms per day gives about 7 s of burn |
| `copyErrors.test.ts` | Classification is exhaustive, release strings have no joke words, owner strings have a next step |

A property test with `fast-check` on `candleFraction` (monotonic non-increasing in `now`, always in [0, 1]) is cheap, so it goes into `candle.test.ts`.

Manual check at the end, using the scripted Chrome run: demo account shows the ghost with the three steps; candle drops to empty in about 7 seconds; portal lights candles as shares are filled; a keyboard-only pass; and a reduced-motion emulation pass.

## Risks and open points

- **`copy.ts` conflicts.** Another chat edits this file. New blocks and one contiguous `errors` rewrite limit the conflict, and the tasks are not run until you say so.
- **Demo clock fix.** If it changes how `dueAt` or `lastCheckinAt` are set for the demo owner, the 7-second burn may change. The candle reads only through `candleFraction`, so only that function and the banner's `now` need a change.
- **Interval step flag.** It adds one `localStorage` key, which is why Requirement 1.2 was reworded.
- **Demo mode overrides setup mode** for owners who toggle demo mode by hand.
- **`decryptionFailed` owner text** now says "passphrase" and not "shares", because the owner-side use is the re-key in `ContactSetup`, where shares are not involved.
- **No browser tests in the repo.** Visual and keyboard checks are manual, using the existing scripted Chrome approach.
