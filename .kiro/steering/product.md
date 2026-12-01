# Product: Last Will.exe

A digital-legacy dead man's switch entered in the **Frankenstein** category of the [Kiroween 2026 hackathon](https://kiroween.devpost.com/) (submission deadline: Dec 4, 2026, 2:00 PM PT).

## What it does

Users check in on a schedule. If check-ins stop, encrypted instructions — password-manager emergency-access instructions, personal letters, notes — are released to named recipients using Shamir's secret sharing. An AI "executor" then guides the family through closing accounts and carrying out the user's wishes.

**Privacy rule:** the AI executor never receives decrypted vault contents. It works only from estate-plan entries the owner has explicitly marked as shareable with AI. See `data-policy.md` for the full rule.

## Core value proposition

- **Spooky angle**: "Dead man's switch" is native Halloween material; stitching old-fashioned printed letters and recorded voice messages together with modern cryptography, heartbeat scheduling and LLM agents satisfies the Frankenstein brief.
- **Centrepiece of the pitch**: the AI executor that guides the family, not the cryptography itself.
- **Target audience**: anyone who wants to protect their family from account lockout and unclear instructions after death; especially relevant for solo-dwellers and digital-first people.

## Timeline (today: Dec 1, 3 days remaining)

| By | Goal |
|---|---|
| Dec 2 (end) | Spec 1 built (vault, check-in, release flow, proof-of-life ping) |
| Dec 3 | Spec 2 built (AI executor, Calavera check-ins, Death Drill, "Before I die" list) |
| Dec 3–4 | Demo video and write-up |
| Dec 4 AM PT | Submit |

## Signature features

- **Proof-of-life ping** (spec 1): a secret URL a phone or browser can call to extend the check-in deadline passively, capped so the owner must still check in personally.
- **Calavera check-ins** (spec 2): every check-in returns a short satirical mock-epitaph about the owner, in the Día de Muertos *calavera literaria* tradition, credited in the UI. It teases and is never cruel. Owner screens only, never contact or release screens. Build a template bank in `copy.ts` first, with AI as the upgrade.
- **Death Drill** (spec 2): the executor rehearses the owner's death now, using only shareable entries. The output is a day-by-day story of what the family would struggle with, plus a gap list. It shares one engine with the real executor mode, and falls back to a rule-based checklist without AI.
- **"Before I die I want to…" list** (spec 2): a few owner-only personal goals, not part of the will, with done ticks and "days since you wrote it". Calaveras tease about unfinished items, and the drill ends with what the owner never got to do. The AI sees an item only if the owner ticks "AI may use this".

**Out of scope:** journaling, daily quotes, reading other apps' data, native apps.

## Hackathon constraints

- Solo build.
- Must showcase Kiro features heavily in the write-up: specs, hooks, steering, MCP, property-based tests (PBT) on secret sharing, optionally Kiro Crew for the check-in flow.
- Judging criteria (20% each): Potential Impact, Technological Implementation (depth of Kiro use), Design, Innovation/Idea, Presentation.
- Deliverables: live app URL, public GitHub repo with OSI licence and `.kiro/` committed, <3-min YouTube demo, write-up on Kiro usage.

## Key risks

- **Not novel as a concept** — mitigate by leading with the AI executor in every demo and write-up.
- **Trust in cryptography** — encrypt client-side, explain where shares are stored, implement grace periods and trusted-contact confirmation before release.
- **Demo timing** — build a time-compressed demo mode so a release can be shown within 3 minutes.
