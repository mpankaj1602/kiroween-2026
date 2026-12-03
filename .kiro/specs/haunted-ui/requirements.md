# Requirements Document

## Introduction

Haunted UI is a visual-polish pass over the existing Last Will.exe client. It adds three visual elements, built with CSS and inline SVG only: a ghost guide for first-time setup (and for visitors in demo mode), a candle that shows check-in status, and a row of memorial candles on the release portal. It also rewrites owner-side error text with a light joke, and sets accessibility rules that apply to all of it.

This spec changes presentation only. It makes no change to application logic, API routes, the data model, cryptography or the Worker. It adds no dependencies. It builds on the `vault-checkin-release` spec (the components it decorates) and is scheduled after `legacy-rehearsal` (spec 2).

Tone follows `ux-tone.md`: the ghost and the owner candle are playful, and the release portal is calm and plain.

## Glossary

- **Owner_Screens**: the sign-in, vault, check-in, ping, settings and demo screens.
- **Release_Screens**: the release portal (`/release`) and anything else shown to a Trusted_Contact.
- **Ghost_Guide**: a small inline-SVG ghost with a speech line, shown on Owner_Screens only. It uses the existing `GHOST` glyph from `copy.ts` as its text fallback.
- **Setup_Step**: one of four first-time steps: passphrase, first entry, contacts, check-in interval.
- **Candle_Timer**: an inline-SVG candle on Owner_Screens whose height reflects the share of the check-in interval that remains.
- **Memorial_Candle**: an inline-SVG candle on the release portal that is lit when a share has been entered.
- **Reduced_Motion**: the user's `prefers-reduced-motion: reduce` setting.
- **State_Label**: visible text that names a visual state, such as "Overdue" or "2 of 3 candles lit".
- **Visual_Component**: any of Ghost_Guide, Candle_Timer, Memorial_Candle.
- **Demo_Mode**: the existing mode (`me.demoMode`) where 1 day = 1 second. Public demo accounts are always in it.
- **Owner_Error**: an error string shown on Owner_Screens.
- **Release_Error**: an error string shown to a Trusted_Contact or on the release portal.

## Requirements

### Requirement 1: Ghost guide for first-time setup

**User Story:** As a new Owner, I want a friendly character to point out what to do next, so that I can finish setup without reading the whole page.

#### Acceptance Criteria

1. WHEN an Owner who has not completed all four Setup_Steps opens the vault page, THE Ghost_Guide SHALL appear with a short line for the first incomplete Setup_Step, in the order passphrase, first entry, contacts, check-in interval.
2. THE Ghost_Guide SHALL derive each Setup_Step's completion from data the client already has (vault key status, entries list, contacts list, check-in state). THE Ghost_Guide SHALL NOT add a server field, route or request. The check-in interval has a default (30 days) and no "chosen" marker, so the interval step MAY record one browser-side preference key (`localStorage`, per owner) when the Owner confirms the default.
3. WHEN a Setup_Step is completed, THE Ghost_Guide SHALL move to the next incomplete step. WHEN all four are complete, THE Ghost_Guide SHALL stop appearing.
4. THE Ghost_Guide SHALL show the current step as text, for example "Step 2 of 4", next to the speech line.
5. THE Ghost_Guide SHALL let the Owner dismiss it for the current browser session. A dismissed Ghost_Guide SHALL NOT take focus or block any control.
6. THE Ghost_Guide SHALL NOT appear on Release_Screens.
7. THE Ghost_Guide SHALL NOT read, display or react to vault entry contents, passphrase input or share values.
8. ALL Ghost_Guide strings SHALL live in `src/client/copy.ts`, and the character SHALL be the existing `GHOST` constant or an inline SVG that stands in for it.
9. WHILE Demo_Mode is on, THE Ghost_Guide SHALL appear regardless of Setup_Step completion, because demo accounts arrive with setup finished. In this mode it SHALL host the existing "Try this" card (`DemoGuide`) and speak its three steps: check in, rehearse, advance the clock. The card's steps, "Show me" buttons and `data-testid` SHALL keep working.
10. IN Demo_Mode, THE Ghost_Guide SHALL follow the same dismiss rule (Criterion 5), the same text step labels (for example "Step 1 of 3") and the same accessibility rules (Requirement 5) and reduced-motion rules (Requirement 6) as in setup mode. Dismissing it SHALL also hide the hosted card until the next browser session.
11. IN Demo_Mode, THE steps spoken by the Ghost_Guide SHALL come from the existing `COPY.demoGuide.steps`, not a second copy of the text.

### Requirement 2: Candle timer for check-in status

**User Story:** As an Owner, I want to see my check-in status as a burning candle, so that I can sense how close the deadline is at a glance.

#### Acceptance Criteria

1. THE Candle_Timer SHALL render in the existing check-in banner on Owner_Screens, using values already returned by `/api/me` (`dueAt`, `lastCheckinAt`, `state`, `msPerDay`). It SHALL NOT add a request.
2. WHILE the state is ACTIVE, THE Candle_Timer SHALL set the candle's height to the fraction of the interval remaining, between 0 and 1, updating at the banner's existing one-second tick.
3. WHILE the state is OVERDUE or FINAL_REMINDER, THE Candle_Timer SHALL show a short candle with a flickering flame.
4. WHILE the state is GRACE, THE Candle_Timer SHALL show a short candle with a steady flame and no flicker.
5. WHILE the state is RELEASED, THE Candle_Timer SHALL show an extinguished candle with no flame.
6. THE Candle_Timer SHALL always be accompanied by the existing state label and time-left text. The candle SHALL be marked `aria-hidden`, and the text SHALL carry the meaning.
7. WHEN the remaining fraction is below 0.25 in ACTIVE, THE Candle_Timer SHALL also use the warning colour, and the text SHALL still state the time left.
8. THE Candle_Timer SHALL NOT change when check-in is allowed, how deadlines are computed or what the banner's buttons do.
9. THE candle's height SHALL shrink smoothly between ticks using a CSS `height` transition about as long as the one-second tick, so that the wax level moves continuously rather than in steps. WHILE Reduced_Motion is set, THE transition SHALL be off and the height SHALL change in a step once per tick.
10. WHILE Demo_Mode is on, the demo clock is running and the state is ACTIVE, THE Candle_Timer SHALL burn from full to empty over the demo check-in interval, about 7 seconds for the 7-day demo interval at 1 day = 1 second. THIS SHALL follow from the same `dueAt`, `lastCheckinAt` and `msPerDay` values, with no demo-only timer in the candle.
11. WHEN the Owner checks in, THE candle SHALL return to full height. The return MAY use the same transition.
12. WHILE Demo_Mode is on and the demo clock is paused, THE check-in banner SHALL show a full candle and the text "The demo clock is paused" instead of the time-left countdown. This applies only while the check-in state is ACTIVE. In any other state the banner SHALL show the real state.
13. WHEN a visitor presses "Start the clock", THE App SHALL first check in through the existing `POST /api/checkin`, without the calavera, and refresh the owner's state. Only then SHALL the clock start ticking. The candle SHALL then start full and burn down in about 7 seconds, flicker through OVERDUE and FINAL_REMINDER, and go out at RELEASED. IF the check-in fails, THE clock SHALL NOT start and the error SHALL be shown.
14. THE running state of the demo clock SHALL be shared between the clock control and the check-in banner on the client only. THE change SHALL add no route, request or server field.

### Requirement 3: Memorial candles on the release portal

**User Story:** As a Trusted_Contact, I want a quiet visual sign of how many shares have been gathered, so that I know how close the vault is to opening.

#### Acceptance Criteria

1. THE release portal SHALL show k Memorial_Candles, where k is the `thresholdK` returned by `/api/release/verify`. IF `thresholdK` is null, THE portal SHALL show 2, matching the existing share-field fallback.
2. WHEN a share field contains non-empty text, THE portal SHALL light the matching Memorial_Candle. WHEN the field is emptied, THE candle SHALL go out again. Lighting SHALL NOT depend on whether the share is valid.
3. WHEN all k candles are lit, THE existing "Open the vault" control SHALL be the only way to open the vault. The candles SHALL NOT open it.
4. THE portal SHALL show a State_Label such as "2 of 3 candles lit". THE existing "N of k shares entered" text MAY serve as the label if it is shown next to the candles.
5. THE release portal SHALL NOT show the Ghost_Guide, any ghost glyph, Halloween imagery, jokes, or the word "séance" or similar occult wording. Strings SHALL be calm, kind and plain per `ux-tone.md`.
6. THE Memorial_Candles SHALL use a gentle glow, with at most a slow fade when lighting. THE portal SHALL NOT use flicker.
7. THE Memorial_Candles SHALL NOT receive, store or transmit share values, and SHALL NOT change how shares are combined or decrypted.

### Requirement 4: Accessible contrast and colour

**User Story:** As a user with low vision, I want text and controls to stay readable on the dark theme, so that the decoration never costs me information.

#### Acceptance Criteria

1. ALL text on Owner_Screens added or restyled by this spec SHALL meet WCAG 2.1 AA contrast: 4.5:1 for normal text and 3:1 for large text and for UI component boundaries.
2. THE Visual_Components SHALL meet 3:1 contrast against their background for every part that carries meaning (flame, candle body, wax level).
3. THE spec SHALL NOT rely on colour alone. Every colour change SHALL also have a State_Label.
4. THE release portal SHALL keep its existing light calm theme and meet the same contrast ratios.
5. THE contrast of each pair used SHALL be checked and recorded in the design's colour table.

### Requirement 5: Keyboard and assistive-technology use

**User Story:** As a keyboard or screen-reader user, I want to do everything without a mouse, so that the polish never gets in my way.

#### Acceptance Criteria

1. EVERY interactive control added or touched by this spec (including the Ghost_Guide's dismiss control) SHALL be reachable with Tab, usable with Enter or Space, and show a visible focus indicator with at least 3:1 contrast.
2. THE tab order SHALL follow the visual order, and Visual_Components that are purely decorative SHALL NOT be tab stops.
3. THE Ghost_Guide's step text and the Candle_Timer and Memorial_Candle labels SHALL be exposed to assistive technology as text. THE SVG graphics SHALL be `aria-hidden="true"` or have an equivalent text alternative, never both a duplicate label and a visible label.
4. WHEN a Setup_Step changes or the number of lit Memorial_Candles changes, THE State_Label SHALL be announced through a polite live region. THE live region SHALL NOT interrupt typing in a share field.
5. THE Ghost_Guide SHALL NOT move keyboard focus automatically.

### Requirement 6: Reduced motion

**User Story:** As a user who is sensitive to motion, I want animation turned off when my system says so, so that the page stays comfortable.

#### Acceptance Criteria

1. WHILE Reduced_Motion is set, THE Visual_Components SHALL NOT flicker, float, pulse, fade or otherwise animate. State changes SHALL appear instantly.
2. WHILE Reduced_Motion is set, a flickering state SHALL still be distinguishable, using a static difference plus its State_Label.
3. THE animations SHALL be defined in CSS and disabled through a `@media (prefers-reduced-motion: reduce)` rule, so the setting is honoured without JavaScript.
4. WHILE Reduced_Motion is not set, no animation SHALL run faster than 3 flashes per second, and the animation SHALL be non-essential decoration.

### Requirement 7: Mischievous owner-side errors

**User Story:** As an Owner, I want errors to be a little cheeky as well as useful, so that a mistake feels like the ghost nudging me and not like a system failure.

#### Acceptance Criteria

1. THE `COPY.errors` strings that the Owner can see SHALL be rewritten as one light joke plus the concrete next step, in the owner tone of `ux-tone.md`. Every rewritten string SHALL still state what happened and what to do next, with no dead ends.
2. THE joke SHALL tease the situation and SHALL NOT blame, mock or frighten the Owner. THE joke SHALL NOT replace a fact the Owner needs, such as "the passphrase cannot be reset".
3. ERRORS shown to a Trusted_Contact or on the release portal SHALL stay calm and plain with no joke, no ghost and no Halloween wording. This includes the strings that the Worker returns on the release routes and the strings the portal shows for network and server failures.
4. SOME keys are used on both owner and release screens. FOR each such key THE design SHALL define a calm release-side variant, so that no joke can reach the portal.
5. THE design SHALL list every `COPY.errors` key as owner-side, release-side or shared, with the reason.
6. THE rewrite SHALL change string values only. The key names, which route returns which key, the status codes and the error handling in the code SHALL stay the same, apart from the portal choosing a calm variant of a shared key.
7. ONE owner-side message SHALL stay serious: the message shown to an Owner whose vault has already been released, because a joke would be unkind at that moment. THE design SHALL name it as the exception.
8. ALL new and rewritten strings SHALL live in `src/client/copy.ts`.

### Requirement 8: Scope and constraints

**User Story:** As the maintainer, I want this polish to be safe to merge after spec 2, so that it cannot break the working app.

#### Acceptance Criteria

1. THE change SHALL be limited to the client: components, `copy.ts`, CSS and inline SVG.
2. THE change SHALL add no package to `package.json`, no network request, no Worker or route change, and no migration.
3. THE existing tests SHALL continue to pass, and `tsc --noEmit` and `npm run build` SHALL succeed.
4. ALL new user-facing strings SHALL live in `src/client/copy.ts`, in the owner tone for Owner_Screens and the calm tone for Release_Screens.
5. THE change SHALL NOT alter the disclaimer flow, input warnings or any data-policy behaviour.
6. THE work SHALL be sized to about 6 to 8 tasks that can be built in one evening, and SHALL start only after spec 2 is merged.
7. THE tasks SHALL NOT be run until the maintainer says so, because other work is changing the demo clock and the AI, and both edit `copy.ts`. THE design SHALL isolate this spec's `copy.ts` edits into new blocks (`ghost`, `candle`, `memorial`, `releaseErrors`) and one contiguous rewrite of the `errors` values, to keep merge conflicts small.
8. THE candle design SHALL read its timing from one small function of `dueAt`, `lastCheckinAt` and `now`, so that a change to how the demo clock works needs a change in one place only.
