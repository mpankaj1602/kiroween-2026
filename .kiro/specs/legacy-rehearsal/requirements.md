# Requirements Document

## Introduction

Spec 2 of Last Will.exe. It adds three owner-facing features and the AI plumbing behind them:

1. **Calavera check-ins**: after every check-in the owner sees a short satirical mock-epitaph about themselves, in
   the Día de Muertos *calavera literaria* tradition.
2. **Death Drill**: a "Rehearse my death" button that shows what the family would struggle with, using only
   entries the owner flagged for AI.
3. **"Before I die I want to…" list**: up to 10 encrypted, owner-only personal goals, stored as vault entries of
   a special type.

Both AI features work without AI. The template bank and the rule-based drill are the baseline; the LLM is an
upgrade. Local development always uses the non-AI path; real Groq calls are tested only on the deployed Worker.

This spec builds on spec 1 (`vault-checkin-release`). It reuses spec 1's encryption, re-key and account-deletion
cascade unchanged, and makes a small set of listed changes to spec 1 code (Requirement 14). Spec 2 tasks run only
after spec 1 is finished. Target: built in one day (Dec 3).

Out of scope: journaling, daily quotes, AI chat, streaming responses, provider chaining (Groq failing over to
Workers AI within one request), a display-name editor.

---

## Glossary

- **Owner, Vault, Entry, Vault_Key, AI_Flag, Demo_Mode, Trusted_Contact, Release portal, Re-key**: as defined in
  spec 1.
- **Entry_Type**: one of the four spec 1 estate entry types: `letter`, `account`, `wish`, `contact`. `bucket` is
  not an Entry_Type.
- **Vault_Row**: one row of the `vault_entries` table, with `entry_type` either an Entry_Type or `bucket`.
- **Estate_Entry**: a Vault_Row whose `entry_type` is an Entry_Type.
- **Bucket_Item**: one "Before I die I want to…" goal, stored as a Vault_Row with `entry_type = 'bucket'`. Its
  text and done state are inside the encrypted JSON (`{ "text": string, "done": boolean }`). Its AI_Flag and
  creation time are the existing `ai_flag` and `created_at` columns.
- **Release_Filter**: the pure function the release routes use to drop Bucket_Items from a list of Vault_Rows.
- **Display_Name**: the `owners.display_name` column. The server reads it; the browser does not send it to AI
  routes.
- **Calavera**: a 4–6 line satirical mock-epitaph about the Owner, plus a one-line credit.
- **Template_Bank**: the set of calavera templates in `src/client/copy.ts`.
- **Death_Drill**: the result of "Rehearse my death": a Story, a Gap_List and a Closing_Line.
- **Story**: four short sections labelled Day 1, Day 3, Day 7 and Day 30.
- **Gap**: one thing the family would be missing, with an Entry_Type and a short text.
- **Gap_List**: the list of Gaps shown in a Death_Drill.
- **Closing_Line**: one sentence naming the Owner's unfinished Bucket_Items.
- **Rule_Drill**: the deterministic, non-AI Death_Drill computed from Estate_Entry metadata (Entry_Type, AI_Flag).
- **AI_Request_Builder**: the pure browser function that assembles the payload for an AI route.
- **AI_Provider**: the LLM backend, selected by the `AI_PROVIDER` environment variable: `groq` (default) or
  `workers-ai`.
- **AI_Route**: `POST /api/ai/calavera` or `POST /api/ai/drill`.
- **Not_Available**: the AI_Route response that tells the browser to show the Fallback.
- **Fallback**: the non-AI result (template Calavera or Rule_Drill) shown when AI is unavailable, slow, limited
  or returns something that fails validation.

---

## Requirements

### Requirement 1: Calavera after check-in

**User Story:** As an Owner, I want a short mock-epitaph after each check-in, so that checking in is something I
look forward to.

#### Acceptance Criteria

1. WHEN the Owner checks in with the "Check in now" button, THE App SHALL show a Calavera on the same screen as
   the check-in confirmation.
2. WHEN the Owner checks in through an email check-in link, THE App SHALL show a template Calavera on the
   confirmation page, using the `displayName` field that `GET /api/checkin/verify` returns (added by
   Requirement 14.5).
3. THE App SHALL render every Calavera as 4 to 6 non-empty lines followed by one credit line, read from
   `copy.ts`, that names the Día de Muertos *calavera literaria* tradition.
4. THE App SHALL show a Copy button next to each Calavera that copies the Calavera lines and the credit line to
   the clipboard, and SHALL confirm the copy inline.
5. THE App SHALL show Calaveras only on Owner screens. Calaveras SHALL NOT appear on Trusted_Contact screens, the
   Release portal, or in any email.
6. THE Calavera text SHALL tease and SHALL NOT be cruel: no jokes about illness, bodies, injury, appearance,
   money troubles or real causes of death. This applies to templates and to the AI prompt.
7. THE check-in screen SHALL show a one-line notice from `copy.ts` that AI Calaveras use the Owner's Display_Name
   and any Bucket_Items marked "AI may use this".

### Requirement 2: Calavera template bank

**User Story:** As an Owner, I want calaveras to work without AI, so that the feature never breaks.

#### Acceptance Criteria

1. THE Template_Bank in `src/client/copy.ts` SHALL contain at least 12 templates, each with 4 to 6 lines, each
   using the Owner's Display_Name.
2. THE Template_Bank SHALL include at least 4 templates that mention one unfinished Bucket_Item by name, and at
   least 2 that mention only the number of unfinished Bucket_Items.
3. THE App SHALL use item templates (by name or by count) only when the vault is unlocked in the current session
   and an unfinished Bucket_Item exists. On the email-link page, where the vault is locked, it SHALL use only
   templates that need no Bucket_Item data.
4. WHEN the Display_Name is null, empty or whitespace only, THE App SHALL substitute a fallback name from
   `copy.ts`.
5. THE App SHALL strip line breaks, control characters and curly braces from the Display_Name and Bucket_Item text
   and shorten each to 40 characters (ending with "…") before rendering.
6. THE App SHALL NOT show the same template twice in a row in one browser.

### Requirement 3: AI Calavera

**User Story:** As an Owner, I want the calavera to be written about me, so that it feels personal.

#### Acceptance Criteria

1. WHEN the Owner checks in with the "Check in now" button while the vault is unlocked, THE App SHALL request an
   AI Calavera from `POST /api/ai/calavera`, sending only the ID, text and done state of Bucket_Items whose
   AI_Flag is true. THE server SHALL add the Display_Name from D1.
2. WHILE the AI Calavera is pending, THE App SHALL show a template Calavera, and SHALL replace it with the AI
   Calavera when the server returns one.
3. THE App SHALL NOT request an AI Calavera from the email-link check-in page.

### Requirement 4: "Before I die I want to…" list

**User Story:** As an Owner, I want to keep a short list of things I want to do, so that I remember them and my
calaveras can tease me about them.

#### Acceptance Criteria

1. THE App SHALL let the Owner add, edit, delete and tick as done up to 10 Bucket_Items. THE server SHALL reject
   an 11th Bucket_Item with an error from `copy.ts` that says the list is full and suggests finishing or deleting
   an item.
2. THE App SHALL store each Bucket_Item as a Vault_Row with `entry_type = 'bucket'`, encrypting
   `{ "text", "done" }` in the browser with the Vault_Key exactly as spec 1 encrypts Estate_Entries. Ticking done
   SHALL re-encrypt the row.
3. THE App SHALL limit Bucket_Item text to 140 characters.
4. THE App SHALL show, for each Bucket_Item, a done tick, an "AI may use this" tick (the row's AI_Flag), and
   "days since you wrote it", counted from `created_at`.
5. THE App SHALL apply the spec 1 sensitive-data input warning to the Bucket_Item text field.
6. WHEN the Owner ticks "AI may use this", THE App SHALL show an inline notice from `copy.ts` saying the item will
   be sent to an AI model when calaveras or the drill run, and that AI Calaveras also use the Owner's
   Display_Name.
7. THE App SHALL NOT release Bucket_Items: both release routes SHALL drop them with the Release_Filter
   (Requirement 14.2), and they SHALL NOT appear in any email.
8. THE App SHALL NOT show Bucket_Items in the vault editor's entry list (Requirement 14.3).

### Requirement 5: Death Drill

**User Story:** As an Owner, I want to rehearse my death now, so that I can see what my family would struggle
with and fix it while I still can.

#### Acceptance Criteria

1. THE App SHALL show a "Rehearse my death" button on an Owner screen while the vault is unlocked.
2. WHEN the Owner presses the button, THE App SHALL decrypt in the browser only the Vault_Rows whose AI_Flag is
   true, and SHALL send them to `POST /api/ai/drill` for that one request.
3. THE App SHALL show the Death_Drill in three parts: a Story with exactly the sections Day 1, Day 3, Day 7 and
   Day 30; a Gap_List; and a Closing_Line.
4. THE App SHALL render each Gap as a link to the vault editor that opens a new entry of the Gap's Entry_Type. THE
   link target SHALL be built only from the Entry_Type, never from text the AI returned.
5. THE App SHALL build the Closing_Line in the browser from all unfinished Bucket_Items, flagged or not, since it
   never leaves the browser. WHEN no unfinished Bucket_Items exist, it SHALL show a Closing_Line from `copy.ts`
   that says so.
6. THE App SHALL keep every AI Gap and SHALL add each Rule_Drill Gap whose Entry_Type no AI Gap already covers, so
   that gaps in unflagged parts of the vault still show.
7. WHEN the Owner has no AI-flagged Estate_Entries, THE App SHALL show the Rule_Drill without calling the AI_Route
   and SHALL explain that flagging entries for AI gives a fuller rehearsal.
8. THE Death_Drill screen SHALL use the Owner tone from `ux-tone.md`, and its text SHALL come from `copy.ts` or the
   AI response.

### Requirement 6: Rule-based drill

**User Story:** As an Owner, I want the drill to work without AI, so that it is useful even when AI is down.

#### Acceptance Criteria

1. THE Rule_Drill SHALL take only Vault_Row metadata (`entry_type`, `ai_flag`), SHALL ignore Bucket_Items, and
   SHALL need no decryption and no network call.
2. THE Rule_Drill SHALL add one Gap for each Entry_Type with zero Estate_Entries.
3. WHEN exactly 1 `account` Estate_Entry exists, THE Rule_Drill SHALL add a Gap saying only one account is written
   down. Each Entry_Type SHALL give at most one Gap.
4. WHEN no Estate_Entry has AI_Flag true, THE Rule_Drill SHALL add a note (not a Gap) suggesting the Owner flag
   entries for AI.
5. THE Rule_Drill SHALL produce a Story from `copy.ts` templates (Day 1, 3, 7, 30) chosen by the Gaps it found.
6. FOR the same input, THE Rule_Drill SHALL return the same output, independent of input order and time.

### Requirement 7: AI data boundary

**User Story:** As an Owner, I want AI to see only what I flagged, so that my vault stays private.

#### Acceptance Criteria

1. THE AI_Request_Builder SHALL include a Vault_Row only if its AI_Flag is true, and SHALL include only these
   fields: for Estate_Entries, ID, Entry_Type, title and body; for Bucket_Items, ID, text and done state.
2. THE AI_Request_Builder SHALL NOT include the Vault_Key, any Share, any ciphertext, any IV, any passphrase or
   the Display_Name.
3. THE App SHALL decrypt only AI_Flag-true Vault_Rows when preparing an AI request.
4. WHEN an AI_Route receives a request, THE server SHALL check that every ID in it belongs to the session Owner,
   has AI_Flag true in D1, and has the `entry_type` the request claims, and SHALL reject the whole request with
   HTTP 400 otherwise.
5. THE server SHALL NOT store, cache or log the request body or the AI response; it SHALL NOT write them to D1,
   the demo outbox or `console`. Error logs SHALL contain only the route, the provider, the HTTP status and the
   error class.
6. THE server SHALL reject AI_Route request bodies larger than 32 KB with HTTP 413.

### Requirement 8: AI output safety

**User Story:** As an Owner, I want AI output checked before I see it, so that a bad model response cannot break
the page or mislead me.

#### Acceptance Criteria

1. THE AI_Routes SHALL ask the AI_Provider for JSON output.
2. THE server SHALL validate the parsed JSON before returning it:
   - Calavera: 4 to 6 non-empty lines, each at most 120 characters.
   - Drill: exactly the four Day sections (1, 3, 7, 30), each non-empty and at most 600 characters; at most 8
     Gaps, each with an Entry_Type from the four known values and a text of at most 200 characters.
3. IF the provider output is not JSON or fails any check in 8.2, THEN THE AI_Route SHALL return Not_Available and
   SHALL NOT return any part of the output.
5. THE server SHALL drop any Gap whose text asks the Owner to write down something on the `data-policy.md`
   must-not-store list (passwords, PINs, login details, account, card or ID numbers, recovery codes, seed phrases),
   and the drill prompt SHALL tell the model never to suggest them. (Added after the first live run, where the model
   suggested storing account numbers and login steps.) This includes tips on unlocking, accessing or getting into a
   phone, app, computer or other device (added after a live drill suggested "who can unlock" the banking app).
6. WHEN a validator rejects provider output, it SHALL return one reason code (`shape`, `line_count`,
   `line_too_long`, `day_too_long`, `too_many_gaps`, `gap_too_long`), and THE server SHALL include that code, and
   never any output text, in the `logAiError` class.
4. THE App SHALL render all AI text as plain text: never as HTML, never through `dangerouslySetInnerHTML`, and
   never through a Markdown renderer.

### Requirement 9: AI provider selection

**User Story:** As the developer, I want to pick the LLM provider with an environment variable, so that I can
switch to Workers AI if Groq has problems.

#### Acceptance Criteria

1. THE server SHALL use Groq WHEN `AI_PROVIDER` is unset or `groq`, and Cloudflare Workers AI WHEN it is
   `workers-ai`.
2. THE server SHALL read `GROQ_API_KEY` only from a Worker secret set with `wrangler secret put`. No part of this
   spec SHALL create, read or require a `.dev.vars` file.
3. WHEN the selected provider is not configured (no `GROQ_API_KEY`, or no Workers AI binding), THE AI_Routes SHALL
   return Not_Available without calling any provider. This is the expected behaviour in local development.
4. THE server SHALL finish every AI_Route within a 9-second budget, below the browser's 10-second timeout, and
   return Not_Available when the budget runs out.
5. ON `invalid_output` or a provider error other than HTTP 429, THE server SHALL retry the provider once within the
   same request if at least 3 seconds of the budget remain. The retry SHALL NOT consume quota a second time.
6. THE AI path SHALL be measured on the live Worker with 10 drills and 10 calaveras on fresh demo accounts, with a
   target of at least 9 of 10 of each answered by the AI.

### Requirement 10: Rate limits

**User Story:** As the developer, I want AI usage capped, so that a visitor or a script cannot exhaust the free
tier.

#### Acceptance Criteria

1. THE server SHALL limit each live Owner to 20 Calavera and 5 Drill AI calls per UTC day.
2. THE server SHALL limit each demo Owner to 10 Calavera and 3 Drill AI calls for the life of the demo account.
3. THE server SHALL limit all demo Owners together to 300 AI calls per UTC day.
4. WHEN a limit is reached, THE AI_Route SHALL return HTTP 429 without calling the provider, and THE App SHALL show
   the Fallback with a friendly message from `copy.ts`.
5. THE server SHALL store only counters (Owner ID, route, window, count) for rate limiting, never request content.

### Requirement 11: Fallback behaviour

**User Story:** As an Owner, I want a useful result even when AI fails, so that the feature never dead-ends.

#### Acceptance Criteria

1. WHEN an AI_Route returns Not_Available, HTTP 429, any other error, or does not answer within 10 seconds, THE
   App SHALL show the Fallback with an inline message from `copy.ts` that says what happened and that the result
   was made without AI.
2. THE App SHALL NOT show raw provider errors to the Owner.

### Requirement 12: Public demo seed

**User Story:** As a visitor, I want the drill and calaveras to work straight away in the demo, so that I can see
the AI executor within a minute.

#### Acceptance Criteria

1. WHEN the browser seeds a public demo vault (spec 1 Requirement 18.3), THE App SHALL seed Estate_Entries that tell
   one story: the Owner's parents live abroad and do not know which bank or insurer to call.
2. THE seed SHALL keep one Estate_Entry of each Entry_Type (spec 1 Requirement 18.3), SHALL set AI_Flag true on at
   least three of them, and SHALL leave the insurer unnamed so the drill has a real gap to find.
3. THE seed SHALL add two unfinished Bucket_Items, one with AI_Flag true and one without, with creation times in
   the past so "days since you wrote it" shows a non-zero value.
4. THE seed content SHALL contain nothing on the must-not-store list in `data-policy.md` (no account numbers, IDs,
   passwords or health details) and SHALL use fictional names.
5. THE public demo owner SHALL have the fictional Display_Name "Alex" (Requirement 14.7).
6. WHILE Demo_Mode is enabled, THE vault page SHALL show a "Try this" card with three steps, all text from
   `copy.ts`: check in to get your calavera; rehearse your death; advance the clock to see the release. Each step
   SHALL link or scroll to the control it names. Step 3 SHALL read: "Start the clock and stop checking in. In about
   20 seconds the vault is released to your keepers."

### Requirement 13: Correctness properties (property-based test targets)

**User Story:** As the developer, I want property tests on the privacy and fallback logic, so that the AI
boundary and the non-AI paths hold across all inputs.

#### Acceptance Criteria

1. FOR ALL lists of Vault_Rows with any mix of AI_Flags and `entry_type` values, the AI_Request_Builder output
   SHALL contain exactly the IDs of the AI_Flag-true rows, and no field outside the allowlist in Requirement 7.1.
2. FOR ALL lists of Vault_Row metadata, the Rule_Drill SHALL return equal output for the same input in any order,
   SHALL contain a Gap for every Entry_Type with zero Estate_Entries, and SHALL be unaffected by Bucket_Items.
3. FOR ALL Display_Name strings, including null, empty, whitespace-only, very long, and strings with line breaks,
   and FOR ALL templates, the rendered Calavera SHALL have 4 to 6 non-empty lines, no line longer than 120
   characters, and no unreplaced placeholder.
4. FOR ALL lists of Vault_Rows with any mix of `entry_type` values including `bucket`, the Release_Filter SHALL
   return no `bucket` row and SHALL return every Estate_Entry row unchanged and in order.

### Requirement 14: Changes to spec 1 code

**User Story:** As the developer, I want every change to spec 1 code listed, so that spec 2 does not silently alter
spec 1 behaviour.

#### Acceptance Criteria

1. THE vault routes (`POST` and `PUT /api/vault/entries`) SHALL accept `bucket` as an `entry_type`. `POST` SHALL
   refuse a new `bucket` row with HTTP 409 WHEN the Owner already has 10, using a single conditional insert.
   `PUT` SHALL NOT change a row's `entry_type` to or from `bucket`.
2. BOTH release routes (`GET /api/release/verify` for the entry count and `GET /api/release/entries` for the
   ciphertext) SHALL pass their rows through the Release_Filter.
3. THE vault editor SHALL hide `bucket` rows from its list and SHALL open a new entry of a given Entry_Type when
   reached from a Gap link.
4. THE `POST /api/vault/entries` route SHALL accept a client-supplied `createdAt` in the past for `bucket` rows on
   demo accounts only, for the public demo seed; it SHALL ignore the field otherwise.
5. `GET /api/checkin/verify` SHALL add `displayName` (the Owner's Display_Name, or null) to its success response.
6. THE public demo seed (`seedDemo.ts`, `DEMO_CONTENT`) SHALL be updated for Requirement 12.
7. `POST /api/demo/create` SHALL set the demo owner's `display_name` to "Alex" instead of "Demo Owner".
8. THE demo clock SHALL wait for a visitor (Requirement 16), correcting spec 1 Requirement 13.5 and the spec 1
   `AdvanceClock` design.

### Requirement 16: Demo clock waits for a visitor

**User Story:** As a visitor, I want the demo clock to wait until I start it, so that the vault is not released while
I read the disclaimer and I can still check in for my calavera.

#### Acceptance Criteria

1. WHILE Demo_Mode is enabled, THE `AdvanceClock` control SHALL be paused when it mounts and SHALL NOT call
   `POST /api/demo/advance-clock` until a visitor presses "Start the clock".
2. WHEN a visitor presses "Start the clock", THE App SHALL advance the demo clock every 2 seconds and SHALL relabel
   the button "Pause the clock"; pressing it SHALL stop the ticks. The manual "Advance clock" button SHALL keep
   working.
3. `COPY.demo.advanceExplain` SHALL explain that the clock is paused until started and that, once started and
   without check-ins, the vault is released in about 20 seconds.
4. WHEN a demo vault is RELEASED, THE check-in card SHALL offer a "Start a fresh demo" button that creates and
   seeds a new public demo and opens its vault page.
5. WHILE Demo_Mode is enabled, THE passphrase field SHALL be pre-filled with the demo passphrase, so a visitor only
   presses the unlock button.

### Requirement 15 (optional, last): Executor on the Release portal

**User Story:** As a Trusted_Contact, I want calm guidance through the released vault, so that I know what to do
first.

#### Acceptance Criteria

1. WHERE this optional requirement is built, AFTER the vault is decrypted on the Release portal, THE App SHALL offer
   a "Help me with the next steps" button that sends only released Estate_Entries with AI_Flag true to the same
   engine with a calm prompt.
2. THE result SHALL use the calm tone from `ux-tone.md`: no Calaveras, no ghost, no jokes, and no Bucket_Items.
3. THE route SHALL be authorised by a valid release link for a RELEASED vault rather than an Owner session, SHALL
   apply the same ID checks as Requirement 7.4 against that Owner, SHALL apply the output rules of Requirement 8,
   SHALL be limited to 5 calls per released vault per day, and SHALL fall back to a rule-based checklist from
   `copy.ts`.
