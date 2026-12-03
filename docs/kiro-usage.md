# How Last Will.exe used Kiro

Every example below comes from [kiro-journal.md](kiro-journal.md), which the Spec Task Journal hook appended to after each spec task.

## Specs

Each spec has `requirements.md`, `design.md` and `tasks.md` in `.kiro/specs/`. Code followed the spec, and the spec changed when the build showed a gap.

| Spec | Requirements | Tasks | State |
|---|---|---|---|
| `vault-checkin-release` | 19 | 40 numbered tasks, 57 checkboxes with sub-tasks | All numbered tasks done |
| `legacy-rehearsal` | 16 (15 is optional) | 10 numbered tasks done; 5.3, 5.4 and 8 are optional and left open | Built and live |
| `haunted-ui` | 8 | none yet | Requirements and design only |

- **`vault-checkin-release`** covers magic-link auth, the vault, Shamir contacts, the check-in state machine, the release portal, demo mode and the proof-of-life ping. Requirements 14 to 16 name the property-test targets. The D1 schema in `migrations/0001_initial.sql` was generated from the design document.
- **`legacy-rehearsal`** covers calaveras, the "Before I die" list, the Death Drill, the AI data boundary and the public demo seed. Where the build exposed a missing rule, the spec gained a requirement and a task. Requirement 16 and tasks 9 to 11 came from live testing (see the review loop below). Requirement 14 lists the changes this spec made to spec 1 code.
- **Spec gaps found while building:** the check-in routes and Cron task needed `migrations/0002_cron_errors.sql` because the spec said to log Cron failures to D1 but defined no table. The journal records this.
- **Bugfix flow:** the demo-clock and credential-tip bugs were fixed as numbered spec tasks (9 and 11), not as ad hoc edits.

## Steering

Five files in `.kiro/steering/` are loaded into every session:

- `product.md`: what the app is, the signature features, hackathon constraints.
- `tech.md`: the stack (Hono, D1, Web Crypto, `shamir-secret-sharing`, Groq) and the rule that the AI executor is a runtime feature, not a Kiro agent.
- `structure.md`: the project layout and conventions, such as "specs before code".
- `data-policy.md`: the must-not-store list, the disclaimer display rules, input-warning patterns and the AI data boundary.
- `ux-tone.md`: playful on owner screens, calm on release screens, and all copy in `src/client/copy.ts`.

Examples of steering at work:

- `data-policy.md` produced the input-warning component, and its wording comes from `COPY.inputWarning`.
- The same file produced the AI request allowlist. Journal, spec 2 task 5 and the property test "AI request contains only flagged rows" (300 runs) enforce it.
- `ux-tone.md` led the release portal task to use calm copy and no ghost. The Worker also imports its error strings from `copy.ts` so the API and UI messages match.
- `tech.md` ruled out `secrets.js-grempe`, so the Shamir code uses the audited library.

## Hooks

Both live in `.kiro/hooks/`.

- **Run property-based tests on crypto/stateMachine save** (`PostFileSave`, matcher `src/client/crypto/|src/shared/stateMachine\.ts`). It runs `npx vitest run test/properties` whenever the crypto code or the state machine is saved. Running these tests while writing them found a corrupted doc comment in `stateMachine.ts` that broke parsing, which the property-test task repaired.
- **Spec Task Journal** (`PostTaskExec`, an agent prompt). After each spec task it appends one line to `docs/kiro-journal.md` with the date, task, Kiro features used and one notable fact. The journal has one line per task, and this document draws on it.

## MCP: Cloudflare docs server

`.kiro/settings/mcp.json` connects `cloudflare-docs` (`https://docs.mcp.cloudflare.com/mcp`). The journal marks the tasks that used it with `features: spec, MCP`. Examples:

- Worker infrastructure task: looked up the `scheduled` handler and the D1 API, and learned that D1 returns BLOBs as number arrays, so ciphertext is stored as base64 text.
- Auth, settings, vault, contact, check-in, ping, release and demo routes: tasks tagged `spec, MCP` in the journal, where D1 and Cron behaviour were checked against the docs.

## Property tests

`test/properties/` uses Vitest and `fast-check`. Seven files cover 14 numbered properties across the two specs:

| File | What it checks |
|---|---|
| `secretSharing.test.ts` | Property 1: any k of n shares reconstruct the key. Property 2: k−1 shares do not. Property 3: hex round-trip. |
| `encryption.test.ts` | Property 4: AES-GCM round-trip. Property 5: tampered ciphertext fails authentication. |
| `stateMachine.test.ts` | Properties 6 to 10: never releases early, transition rules, a check-in resets the machine, pings never trigger or hasten release, and passive extension is bounded. |
| `releaseFilter.test.ts` | Spec 2 property: no "Before I die" row is ever released, and estate rows pass unchanged. |
| `ruleDrill.test.ts` | The rule-based drill is deterministic for shuffled input and ignores bucket rows. |
| `calavera.test.ts` | Every template renders 4 to 6 clean lines of at most 120 characters, for 500 hostile names. |
| `aiRequest.test.ts` | The AI request contains only flagged rows and allowlisted fields. |

`aiValidate.test.ts` adds unit tests for the AI output validator. The "Final checkpoint" journal entries record all property tests passing before each deploy.

## The live review loop

After each deploy, checks on the live site fed new tasks back into the spec. The tracker is in [hackathon-tracker.md](hackathon-tracker.md).

1. **Demo-clock bug.** On the live site, the demo clock started ticking at page load, even while a visitor was on the disclaimer. A visitor who read it found the vault already released, so step 1 (check in, get a calavera) could not work. This became requirement 16 and **task 9**, "Demo clock waits for a visitor". Re-checked locally and live after 28 to 30 seconds on the disclaimer: the vault was still active and check-in gave a calavera.
2. **Credential tips.** The first live run of the Death Drill suggested storing account numbers. **Task 7** added a credential filter. A later live run still produced the gap "how to access the banking app and who can unlock it", so **task 11** extended the filter to drop tips on unlocking or getting into a phone, app or device. The re-check showed bank and insurer gaps and no access tips.
3. **AI reliability.** The same live run showed Groq output failing validation about half the time, although the fallbacks always worked. **Task 10** added reject reasons, one in-request retry, lower prompt targets and a smaller drill token limit. Ten fresh demos before the change: drill 5 of 10, calavera 7 of 10. After it, spaced calls gave 10 of 10 each. A 20-call burst missed only because of Groq's free-tier 8K tokens-per-minute limit.
