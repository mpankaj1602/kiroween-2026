# Hackathon tracker

What judges said they look for (Devpost email, Nov 27), turned into checks for each stage of the build.
Tick items off as they are done.

## What judges want (paraphrased)

- **Real problem + "only possible with Kiro":** solve a real problem in a way that makes a judge think it would
  have been hard to build before Kiro. → Our story: a solo developer shipping a browser-encrypted,
  property-tested secret-sharing app in a week through specs, steering and hooks.
- **"Scare me, then make it easy" (Kiro UX lead):** a little mischief in the interface — a ghost that guides you,
  an error message that makes you laugh — but you must always know what to tap next.
- **Outlive the hackathon:** open-source tools, learning resources, or apps that help a specific community.

## Now: before running the first spec's tasks

- [x] Hook: on save of crypto files, run the property-based tests.
- [x] Hook: when a spec task completes, append a line to `docs/kiro-journal.md` (feeds the Kiro write-up).
- [x] MCP: add the Cloudflare docs server (`https://docs.mcp.cloudflare.com/mcp`) so Kiro checks current
      Workers/D1/Wrangler APIs instead of guessing.
- [x] Steering `ux-tone.md`: owner side playful-spooky; trusted-contact/release side calm and kind;
      every error message says what to do next; all user-facing text lives in one copy module.
- [x] Open-source licence file (MIT) so GitHub shows it in the About section.
- [ ] Spec 1: add the **proof-of-life ping** (decided Nov 27) before its tasks run, because it changes the
      state machine. A secret per-owner URL that any phone automation can call (for example "when I open
      an app I use daily"), so check-ins happen without effort. Guardrails: a ping can only postpone,
      never trigger or hasten release; pings stop counting from FINAL_REMINDER on; pings can extend the
      deadline by at most 2 intervals past the last real check-in; token stored hashed, rotatable, POST only.
      Why not read streaks from other apps directly: no official APIs (unofficial ones break and may breach
      terms), and on-device usage data needs a native app. Google's Inactive Account Manager uses the same
      idea (sign-ins, Gmail use, Android check-ins as activity signals).
- [ ] Task 2 (hello-world deploy) needs a free Cloudflare account and `npx wrangler login` from the user.

## Before spec 2 (AI executor)

- [x] Decided Nov 27 (the plain "dead man's switch + AI executor" already exists on Devpost — Last Safe,
      DeadVault, Lifeline, Passage — so it is the idea other AI-assisted builders converge on). Spec 2 scope:
  - **Death Drill:** the executor rehearses your death with you now, using only shareable entries, and
    narrates what your family would struggle with day by day. One AI engine, two modes: drill now, real
    executor after release. Without AI: a rule-based gap checklist.
  - **Calavera check-ins:** each check-in returns a short satirical mock-epitaph about the owner, in the
    Día de Muertos tradition (credited in the UI). Owner screens only, never on contact or release screens.
    Without AI: a template bank in `copy.ts`. Build the templates first so it ships even if AI slips.
  - **"Before I die I want to…" line:** a short personal bucket list (owner-only, not part of the will).
    Calaveras tease you about unfinished items; the Death Drill ends with what you never got to do.
    Just "done" ticks and "days since you wrote it": no planner, no daily tracking.
    Spec 2 design must decide what text the AI may see (opt-in per item; data-policy.md applies).
- [x] Rejected for this hackathon (to ROADMAP.md): wind-down journal, daily quotes, reading streaks from
      other apps' APIs, native app with on-device usage signals. Reason: second products dilute the
      30-second pitch, journals hold sensitive data the vault is not for, quotes are the generic default,
      and notes/task apps won nothing in the Meta VR 2025 data.
- [x] Pick one specific community for the pitch and demo data (product.md currently says "anyone").
      Chosen Dec 2 (spec 2 Requirement 11): an owner whose parents live abroad and don't know which bank or
      insurer to call. Use the same story in the pitch, video and write-up.
- [x] Judge demo sample entries tell that persona's story (Alex, parents in Lisbon; seeded Dec 3).
- [x] Executor never receives non-shareable entries (data-policy.md). Verified Dec 3: the AI routes check every
      ID against D1 for `ai_flag = 1` and the claimed type, and the wish entry in the demo is not flagged.

## Dec 3: spec 2 live review (fix before spec 3 runs)

- [x] Demo clock waits for the judge. Found live: the clock auto-ticks from page load, even behind the disclaimer,
      so a judge who reads it finds the vault already released and step 1 (check in → calavera) cannot work.
      Fixed in spec 2 task 9; re-checked live after 28 s on the disclaimer: still active, check-in gave a calavera.
- [x] AI reliability at least 9 of 10. Live run: calavera 3 of 4 from AI, drill 3 of 6 (2 invalid output,
      1 provider error); the fallbacks worked every time. After task 10: 5 of 5 in my re-run; Kiro's misses
      were only Groq's free-tier 8K tokens-per-minute limit during a 20-call burst.
- [x] Drill gaps never suggest how to unlock a phone or app (live gap: "how to access the banking app and who
      can unlock it"). Fixed in task 11.
- [ ] README is stale ("build not started", old AI executor pitch): rewrite for judges before submission.

## Before spec 3 (spooky UI)

- [ ] A ghost guide character for the owner's setup flow.
- [ ] Check-in status shown as something decaying (candle burning down, cracking gravestone).
- [ ] Release portal as a séance: one candle lights per share entered, k candles open the vault.
- [ ] Mischievous but clear error messages (owner side only), each with the next step.
- [ ] Release/family screens stay gentle: no jokes where people are grieving.
- [ ] Accessibility: readable contrast in dark theme, keyboard navigation, reduced-motion option.
- [ ] Judges see the ghost: demo accounts skip setup, so the ghost hosts the "Try this" card in demo mode.

## Dec 4: demo video (under 3 minutes, public on YouTube)

- [ ] Short script written before recording.
- [ ] Product working on screen within the first 10–15 seconds.
- [ ] Start already signed in; no sign-up or setup footage.
- [ ] Cut every load and wait; paste text instead of typing live.
- [ ] One strong example per feature; jump cuts; record in short clips.
- [ ] On-screen captions to make points fast.
- [ ] Show Kiro on screen: a spec, a hook and the steering docs.
- [ ] No music or trademarks without rights (no competitor or password-manager logos).

## Dec 3–4: submission

- [ ] 30-second test: a stranger understands what it does, who it is for and why it matters.
- [ ] Description names the Kiro features used (specs, steering, hooks, MCP, PBT, custom agent, powers if used).
- [ ] Kiro listed under "Built With".
- [ ] `.kiro/` at the repo root and not in `.gitignore`.
- [ ] Final scan: no API keys anywhere in the repo or its history.
- [ ] Live URL works; "Try the demo" works for a signed-out visitor.
- [ ] Optional bonuses: social post starting with #KiroweenHackathon26; blog post mentioning Kiroween 2026.
