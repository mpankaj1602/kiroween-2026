# Demo video tooling

Scripts that make the Last Will.exe demo video from the live site: a scripted browser recording of the demo tour, a voice-over, two cards and captions. They live here with their own `package.json`, so the app's dependencies stay untouched. The spec is in `.kiro/specs/demo-video/`.

## What you need

- macOS, for the `say` voice. The scripts use "Zoe (Premium)" if it is installed, else "Ava (Premium)", else Samantha (the order is in `narration.json`). Premium voices are in System Settings, Accessibility, Spoken Content. A new voice changes every line's length, so record again after changing it.
- Google Chrome, installed in the usual place.
- Homebrew `ffmpeg` (with libx264 and aac).
- Node 22.18 or later. The scripts import `src/client/copy.ts` directly, so they need Node's built-in type stripping.

## Run it

```bash
cd video
npm install
node record.mjs   # about 3 minutes: makes the voice, then records one take of the live site
node build.mjs    # about 1 minute: assembles the video, captions and contact sheet, then checks them
```

`build.mjs` can be run again on its own at any time, for example after you add a Kiro screen recording.

## Outputs

Everything goes to `video/out/`, which git ignores:

| File | What it is |
|---|---|
| `last-will-exe-demo.mp4` | 1920x1080, 30 fps, H.264 `yuv420p` at crf 18, AAC 48 kHz, `+faststart` |
| `last-will-exe-demo.srt` | Captions, at most 2 lines a cue |
| `contact.jpg` | The middle frame of each scene, two across |
| `cuts.jpg` | The frames either side of every cut, for review |
| `report.json` | Scene times, cuts, checks, the facts on the Kiro card and the take's notes |
| `takes.log` | Every take and retake, with reasons |

## Scene 7: the Kiro clip or the card

If `video/assets/kiro.mov` exists, scene 7 uses it (only that file: anything else in `assets/`, such as a raw recording, is ignored), trimmed or slowed to fit the narration and scaled to fit 1920x1080 on the app's night colour. Otherwise scene 7 is the "Built with Kiro" card, `slides/kiro.html`, which every build rewrites from the repo: the specs and their task counts, the steering files, the hook names, the test count and the journal. `node build.mjs --card` uses the card even when the clip exists, and `node cards.mjs` writes a still of each card to `out/` for a quick look.

## How the recording works

- Chrome runs headless with a 1600x900 viewport, the size the desktop layout was checked at, at a device scale factor of 1.2, and a CDP screencast saves every frame with its timestamp. The screencast captures at Chrome's real scale factor, so Chrome is launched at 1.1999999 (1.2 itself rounds the window up to 1921 px wide) and every frame is exactly 1920x1080. A take with a frame of any other size fails.
- A visible cursor is drawn into each of the site's pages, and every click is a real mouse move and press at the target's centre, so the tour's spotlight is exercised as a visitor would use it. Each press checks that the cursor and its ripple are on screen, on both tabs.
- Waits are cut: the demo seeding, the new tab loading, and any moment when the app shows one of its busy messages from `copy.ts` (such as "Rehearsing…"). The page reports those itself, so no frame in the video shows one.
- Each scene lasts as long as its action or its narration, whichever is longer, plus 0.4 s.
- Scene 5's narration follows the days: each part of its line starts when the status in the rail first shows its state (Overdue, Final reminder sent, Grace period, Released), and the captions follow the parts. Where the voice waits more than 3 s for the next state, the build plays those frames faster (evenly, at most 2.5x) so the wait lasts about 3 s; the voice itself is never sped up.
- If the Death Drill falls back to the rule-based report, or a calavera's AI request falls back, the take is dropped and taken again after 60 s, for the AI provider's per-minute limit. Up to 3 takes. The tour's calavera is always a template (the vault is still locked at step 1), which is expected and not a retake.
- The narration can be reworded and rebuilt without a new take: scenes keep their recorded lengths, and the build's narration check says whether every line still fits.

## Settings

| Variable | Default | |
|---|---|---|
| `VIDEO_URL` | `https://last-will-exe.lastwill-exe.workers.dev` | The site to record |
| `VIDEO_TAKES` | `3` | The most takes to try |

## Files

| File | Job |
|---|---|
| `narration.json` | The 8 narration lines, word for word |
| `voice.mjs` | The voice-over and the caption timing (`node voice.mjs` makes the voice alone) |
| `timeline.mjs` | Cuts, output time, frame choice and caption cues |
| `record.mjs` | The take |
| `cards.mjs` | The Kiro card and the card recording |
| `build.mjs` | Assembly and checks |
| `slides/` | The cards: `card.css`, `papel.js`, `end.html` and the generated `kiro.html` |

`node --test` runs the checks for `timeline.mjs`.
