# Design Document: demo-video (spec 6)
## Overview
Everything lives in `video/`, with its own private `package.json` (only `playwright-core`). Two scripts do the work:
```
video/
├── package.json        private; playwright-core only
├── narration.json      the 8 Narration_Lines, word for word
├── voice.mjs           voice choice, `say` to 48 kHz WAV, caption chunks
├── timeline.mjs        pure: cut merging, Output_Time, frame selection, caption cues
├── timeline.test.mjs   node:test checks for timeline.mjs
├── record.mjs          the Take: Chrome, cursor, screencast, cuts, the tour, retakes
├── cards.mjs           the Kiro card from the repo's files, Card recording, review stills
├── build.mjs           ffmpeg assembly, SRT, contact sheet, checks
├── slides/             card.css, papel.js, end.html, kiro.html (written by build.mjs)
├── assets/             kiro.mov if the user adds one (gitignored)
└── out/                everything generated (gitignored)
```
`record.mjs` makes the voice first (Requirement 8.3), records one Take into `out/take/` (frames plus `timings.json`), and retakes when the AI fell back. `build.mjs` reads `out/take/timings.json` and the voice, so it can be re-run alone, for example after a Kiro_Clip is added.
## Measured before design
1. **Screencast frame size.** Chrome 158 headless captures the screencast at the window's real scale factor, not the emulated one: with only the context's `deviceScaleFactor` (1.2 or 2) the frames are 1600x900, byte-identical to 1.0. Emulation's `scale` makes larger frames no more than it fixes clicks (it moved a click from 585,459 to 487,382). The first version therefore scaled 1600x900 frames up (SSIM 0.981 against a 1920x1080 screenshot).
   **Follow-up:** Chrome launched with a real scale factor captures at device pixels. Chrome keeps the factor as a float32, so `--force-device-scale-factor=1.2` (1.2000000477) makes the window 1921x1080; `1.1999999` gives exactly 1920x1080 while the page still reports devicePixelRatio 1.2, clicks land where they should, and the frame scores SSIM 0.997 against the screenshot. The Recorder launches Chrome that way, keeps the 1600x900 viewport at 1.2, and fails a Take with any frame whose JPEG is not 1920x1080. The Builder's scale step is then a no-op for the take. The Cards are laid out at 1920x1080 with DSF 1, so their frames are native.
2. **ffmpeg 9.1 has no `-vsync`.** It was removed; `-fps_mode cfr -r 30` is the same setting.
3. **Timestamps.** Screencast `metadata.timestamp` is epoch seconds, within 2 to 22 ms of the Node receive time, and the page's `Date.now()` equals Node's. The first frame after a start repeats the last swap with an old timestamp, so it is clamped to the start.
4. **Clipboard and paste.** With both permissions granted, `ControlOrMeta+V` pastes `navigator.clipboard` text into a textarea in headless Chrome.
5. **Mouse.** `page.mouse.move(x, y, { steps: 25 })` takes about 1.5 s while the screencast runs, so a move reads as a hand moving.
6. **Found in task 4.** A tab brought back to the front is captured at its window's content size (1600x813: the window is 1600x900 including 87 px of headless browser chrome), with the page shrunk into it, and the size change broke the ffmpeg graph so the video stream ended at 81.8 s. The Recorder now sets the device metrics through its own CDP session on every attach and fails a Take with any frame of another size; the Builder checks both stream lengths.
7. **Found in task 4.** A still page sends no screencast frames, so after the "Opening…" cut the opened vault never reached the video (the share form held until the tab switch). The init script flips a 2 px corner between 1% and 2% black every 100 ms, so every page yields a frame at least every 100 ms.
8. **Follow-up: the keeper tab's page error.** "this._global[this._globalBindingName] is not a function" came from the init script running in the keeper tab's first document, an empty about:blank, before the site's page replaced it. Playwright's init scripts run there, so its wrapper for `__videoLoading` existed, but Chrome had not added the CDP binding (`__playwright__binding__`) that the wrapper calls, and the watcher's first check threw. Reproduced in all 10 runs of a probe (`about:blank rs=complete t=1ms cdp=undefined`) and in none of 2 runs with the fix: the init script now returns at once unless the document is http or https, so the cursor and the watcher only ever run in the site's own documents. Every click now checks that the cursor's tip is at the press and that its ripple is on screen, on both tabs, and fails the Take otherwise; page errors from every tab, from its first document on, go into the Take's notes.
## Decisions on points the brief leaves open
1. **Loading_Text is found in the page, not guessed.** An init script watches the DOM and reports through an exposed binding whenever a Loading_Text string becomes visible or hidden (a text node with a non-empty client rect, outside any hidden or `visibility: hidden` ancestor; the sr-only live regions have a 1 px rect and are ignored). The strings come from `src/client/copy.ts`, imported directly by Node's type stripping, so the list cannot drift from the app.
2. **Every loading interval is a Cut**, padded 30 ms before and 120 ms after. Holding a frozen frame instead would show a pressed button for several seconds during an AI wait. "Starting…" in scene 5 lasts well under a second and is cut too; the clock run itself is not.
3. **Explicit Cuts** cover what is dead but not Loading_Text: from the release of "Try the demo" until the welcome card is placed (plus 250 ms), the keeper tab from its first, blank frame until its share fields are on screen (plus 250 ms), and the switch back to the first tab until its done card shows (plus 250 ms).
4. **Frame at the end of a Cut.** At each Cut's end the video shows the latest frame inside the Cut that is not in a loading interval. If there is none, the frame before the Cut holds until the next frame.
5. **Copied shares and the one clipboard.** The flow copies two shares, then pastes both. A browser has one clipboard, so the Recorder reads the clipboard after each "Copy share" and puts that share back just before each paste. Each pasted value is exactly what "Copy share" produced; the Recorder checks the field holds it.
6. **"Then Next" in scene 6.** The `shares` beat also advances on the second "Copy share" (spec 5 Requirement 8.3), so after two copies the tour is usually already at `keeper` and there is no Next. The Recorder presses Next only if the `shares` bubble is still showing.
7. **Portal targets.** The portal has no `data-tour` or `data-testid` on its fields, by spec 5's design. The Recorder finds them by their labels ("Share 1", "Share 2") and the button by its name ("Open the vault"), all from `copy.ts`.
8. **Retake checks.** The calavera is good when a visible `[data-testid=calavera]` has `data-source="ai"`; a fallback note (the AI was asked and failed) or a 40 s wait means a retake. The drill is good when `[data-testid=drill-result]` contains `COPY.drill.aiMade`. A Take that fails for any other reason (a timeout) is also retaken, up to 4 Takes in all.
   **App finding (task 2):** the tour checks in at step 1, before step 2 unlocks the vault, and `useCalavera` asks the AI only when the vault key is in memory. So the tour's calavera is always a template, with no AI request to retake. The app is not changed (Requirement 3.4).
   **Follow-up:** a template-calavera retake was tried (3 Takes, all templates, the third kept), then removed: no Take of the tour can pass it. Line 3 now says "a playful mock epitaph about you, in the Day of the Dead tradition" instead of "written by AI", so the template on screen matches the words. Only an AI request that fell back, or no calavera at all, is a retake.
9. **Crossfades.** Scene 6 to 7 and 7 to 8 cross-fade over 0.35 s. The earlier segment is padded with its last frame for the fade, so every Scene still starts where its narration starts.
10. **Task counts.** "N of N tasks done" counts the checkbox lines in `tasks.md`, sub-tasks included, and leaves out optional ones (`- [ ]*`), which were never required. Specs are listed in the order their `requirements.md` was first committed.
11. **Kiro card motion.** The card's groups fade in when the narration reaches them (by character position in Narration_Line 7), so the card follows the voice. Scene 8 is still.
12. **Captions.** Each Narration_Line is split into cues of at most 2 lines of about 42 characters, breaking at sentences, then clauses, then words. Each cue is voiced alone with the same voice to measure its share of the line, and the shares are scaled to the real line length.
## Timeline (`timeline.mjs`)
- `mergeCuts(cuts)` sorts and merges overlapping `[a, b]` intervals.
- `outTime(t, T0, cuts)` = `(t - T0)` minus the overlap of every Cut with `[T0, t]`.
- `selectFrames(frames, cuts, loading, T0, end)` returns concat entries `{ file, t, d }` in Output_Time: every frame outside the Cuts, plus, at each Cut's end, the latest clean frame inside it (decision 4). Frames are clamped to their page's attach time.
- `captionCues(lines)` turns line starts, durations and chunk weights into SRT cues.
`timeline.test.mjs` (run with `node --test video/`) checks the out-time arithmetic, that no selected frame lies in a loading interval, that durations sum to the segment length, and that every cue has at most 2 lines.
## Recorder (`record.mjs`)
### Setup
- `chromium.launch({ channel: 'chrome', headless: true })`, a context with viewport 1600x900, `deviceScaleFactor` 1.2, `clipboard-read` and `clipboard-write` for the Live_Site's origin.
- `context.addInitScript` installs the cursor and the Loading_Text watcher in every page. `context.exposeBinding('__videoLoading')` receives `(visible, Date.now())` per page.
- The cursor: a fixed 22 px SVG arrow (cream `#F3E9D7` fill, `#1B1420` outline), `pointer-events: none`, `z-index: 2147483647`, moved by `mousemove` with a 60 ms linear transform transition; `mousedown` adds a marigold ring that grows from 8 to 44 px and fades over 450 ms.
- `attach(page)` stops the previous page's screencast, starts `Page.startScreencast({ format: 'jpeg', quality: 92, everyNthFrame: 1 })` on the new one, writes each frame to `out/take/frames/NNNNNN.jpg`, acknowledges it, and logs `{ file, ts, page }`.
- `click(locator)`: wait until the element's box is still for 300 ms, `mouse.move` to its centre with 25 steps, re-measure (a short correction move if it moved), then `mouse.down()`, 140 ms, `mouse.up()`.
- `holdOut(scene, ms)` waits until the Scene has lasted `ms` of Output_Time, counting open loading intervals as Cuts.
### Scenes
| # | STAR | Action in the Take | Ends when |
|---|---|---|---|
| 1 | Situation | Sign-in page; at 1.3 s the cursor moves to "Try the demo" and presses it at about 3 s. Explicit Cut until the welcome card is placed. | Welcome card shown |
| 2 | Task | Press "Start the tour" in the welcome card. | Bubble at `checkin`, ring on Check in now |
| 3 | Action | Press `[data-tour=checkin]`. Check-in and AI wait are loading Cuts. Retake unless the calavera is AI. Hold 4.5 s on the poem. | Poem read |
| 4 | Action | "Next: rehearse your death", Unlock (`[data-tour=unlock]` submit), `[data-tour=rehearse]`. Retake unless "Written by the AI". | Bubble at `gaps` |
| 5 | Action | "Next: stop checking in", the bubble's "Start the clock", then the `watch` beat live. | Bubble at `released`, held 1.5 s |
| 6 | Action | `[data-tour=latest]`; "Copy share" on the first two `[data-testid=outbox-share]` rows; Next if still shown; `[data-tour=keeper-link]` opens a tab, recorded from then. Paste both shares (or "Fill in the demo shares"), hold 1.5 s on the lit candles, "Open the vault", hold 2 s on `[data-testid=released-entry]`. Back to the first tab. | Done card held 1.5 s |
| 7 | Action | Kiro_Clip, else the Kiro card. | Narration + 0.4 s |
| 8 | Result | The end card. | Narration + 0.4 s |
Each Scene of the Take then holds until `max(action, narration) + 0.4 s` of Output_Time (Requirement 8.2). The Narration_Lines are in `narration.json`.
### Output
`out/take/timings.json`: the voice, `T0`, the Scenes (Wall_Time start and end), explicit Cuts, loading intervals per page, page attach spans, frames, the gap texts, and the retakes with their reasons. Every Take's outcome is also appended to `out/takes.log`.
### Scene 5's narration follows the days (follow-up)
- `narration.json` gives line 5 its `parts`, each with the moment it waits for (`start`, `OVERDUE`, `FINAL_REMINDER`, `GRACE`, `RELEASED`). `voice.mjs` voices every part on its own (`line-5-part-N.wav`) with its own caption chunks; a line without `parts` is one part at `start`.
- The init script reports the visible `[data-testid="checkin-state"]` text through a second binding, `__videoStatus`, whenever it changes, timed like the loading watcher (before the paint). The Recorder maps the text back to a state through `COPY.checkin.stateLabels` and keeps the first Wall_Time of each (`statusSeen` in `timings.json`).
- `placeParts` in `timeline.mjs` starts each part at its moment or 200 ms after the previous part ends, whichever is later. The Recorder uses it at the end of scene 5 to hold until 0.4 s after the later of the action and the last part; the Builder uses it, with the final cuts, for the audio and the captions.
- The Builder checks that every part starts within 1.5 s of its moment, and runs `silencedetect=noise=-40dB` over the finished video for any pause over 5 s.
- **Measured (development take):** part 1 lasts 3.85 s with Zoe. Scene 5 presses "Next: stop checking in" and then the bubble's "Start the clock" 2.1 s into the scene (two 25-step moves, the route change and the Recorder's settle waits), and "Starting…" is a 0.4 s cut. The clock ticks every 2 s, so day 7 falls on its fourth tick and the rail shows Overdue 8.2 s of Output_Time after the press: 10.3 s into the scene. The pause after part 1 is therefore 6.45 s, the one pause over 5 s (the next longest is 4.2 s, at the end of scene 6). Because the rule starts part 1 at the scene start, the pause is at least 8.2 − 3.85 = 4.35 s plus however long the two presses take, and those cannot be much faster than about 1.5 s with 25-step moves, so this pause cannot get under 5 s with these rules. Starting part 1 when the clock starts instead would make it about 4.3 s.
- **Follow-up: the build shortens the wait.** `pauseSpeedups` finds each pause between placed parts of line 5 longer than 3 s and gives it the speed that brings it to 3 s, at most 2.5x. `makeWarp` turns those into one monotonic time map: time inside a pause runs that much faster, and everything after it moves earlier by what it saved. The Builder warps the take's frame list (`warpEntries`: each frame keeps its place and lasts less), the scene marks, the status moments and the cut points, then places the narration on the warped timeline. A part that waited for its state change still starts on it, because the moment and its frame move together; the voice is never sped up. On take 3 the 6.64 s pause before "Day seven" runs at 2.21x and lasts 3.0 s, the 3.03 s pause before "On day eighteen" runs at 1.01x, and the video is 3.67 s shorter.
## Cards
- `slides/card.css`: the tokens, `@font-face` for `fraunces-latin-full-normal.woff2` and Atkinson 400 and 700 from `node_modules` (no network), the 1920x1080 frame and the strip.
- `slides/papel.js`: the app's papel picado strip (flag paths, colours, drop and tilt from `PapelPicado.tsx`), drawn at 1.5x for 1080p.
- `slides/end.html`: static. The flame mark with "Last Will" and ".exe", the tagline, the URL in marigold at 76 px, "Try the demo. No sign-up." and the small Kiro line.
- `slides/kiro.html`: written by `cards.mjs` (on every build, and by `node cards.mjs`) from `.kiro/specs/*/tasks.md`, `.kiro/steering/*.md`, `.kiro/hooks/*.json`, `npx vitest run --reporter=json` and the journal's dated lines. Three groups: Specs, Steering and hooks, MCP and numbers.
- Both are recorded by the Builder through the same screencast at 1920x1080 (DSF 1) for their Scene's length (`recordCard` in `cards.mjs`). `node cards.mjs` also writes a still of each to `out/` for review.
- `kiro.html` is committed as the snapshot of the last build, so the repo shows the card; each build rewrites it.
## Builder (`build.mjs`)
1. Load the Take and the voice; compute Scenes 1 to 6 in Output_Time and the app segment's length.
2. Scene 7: the Kiro_Clip if present (trimmed, or slowed with `setpts`, to the Scene's length; scaled to fit and padded on `#1B1420`), else the Kiro card. Scene 8: the end card.
3. Write a concat list per segment (`file`, `duration` per frame, the last frame repeated).
4. One ffmpeg run: each segment `scale=1920:1080:flags=lanczos,fps=30,format=yuv420p`, trimmed to length, padded by the fade with `tpad=stop_mode=clone`, then two `xfade=transition=fade` at the scene 7 and 8 starts. Audio: each WAV `adelay` to its Scene start, `amix=normalize=0`, `apad` to the video length, then `loudnorm` I=-16, TP=-1.5, LRA=11 in two passes (measure, then linear), `aresample=48000`, stereo. Output `libx264 -crf 18 -pix_fmt yuv420p -fps_mode cfr -r 30`, `aac -ar 48000`, `-movflags +faststart`.
5. Write the SRT from the cue timings.
6. Write `contact.jpg`: the frame at the middle of each Scene, 960x540 each, tiled 2x4; and `cuts.jpg`, the frames either side of every Cut, for the review.
7. Check with `ffprobe` (size, rate, codecs, colour range, both stream lengths, moov before mdat), the narration rule, the final loudness, and that no take frame used lies inside a loading interval; print the report and write `out/report.json`.
## Testing
- `node --test video/` for `timeline.mjs`.
- The app's own suite, `tsc` and build are untouched by this spec; the Builder runs the vitest suite only to count it.
- The final check is a real Take on the Live_Site, the ffprobe and narration checks, and a look at the contact sheet and the cut frames.
