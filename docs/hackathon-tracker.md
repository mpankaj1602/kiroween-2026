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

- [ ] Hook: on save of crypto files, run the property-based tests.
- [ ] Hook: when a spec task completes, append a line to `docs/kiro-journal.md` (feeds the Kiro write-up).
- [ ] MCP: add the Cloudflare docs server (`https://docs.mcp.cloudflare.com/mcp`) so Kiro checks current
      Workers/D1/Wrangler APIs instead of guessing.
- [ ] Steering `ux-tone.md`: owner side playful-spooky; trusted-contact/release side calm and kind;
      every error message says what to do next; all user-facing text lives in one copy module.
- [ ] Open-source licence file (MIT) so GitHub shows it in the About section.

## Before spec 2 (AI executor)

- [ ] Pick one specific community for the pitch and demo data (product.md currently says "anyone").
      Candidate: families split across countries — the executor guides relatives in their own language.
- [ ] Judge demo sample entries tell that persona's story.
- [ ] Executor never receives non-shareable entries (data-policy.md) — re-check in the design review.

## Before spec 3 (spooky UI)

- [ ] A ghost guide character for the owner's setup flow.
- [ ] Check-in status shown as something decaying (candle burning down, cracking gravestone).
- [ ] Release portal as a séance: one candle lights per share entered, k candles open the vault.
- [ ] Mischievous but clear error messages (owner side only), each with the next step.
- [ ] Release/family screens stay gentle: no jokes where people are grieving.
- [ ] Accessibility: readable contrast in dark theme, keyboard navigation, reduced-motion option.

## Dec 3: demo video (under 3 minutes, public on YouTube)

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
