# Requirements Document: demo-video (spec 6)
## Introduction
Spec 6 produces the hackathon demo video from the live site: a scripted browser recording of the demo tour, a voice-over, two HTML cards and captions. It adds tooling under `video/` only. The app does not change and nothing is deployed. If the recording shows an app bug, it is reported, not fixed.
The video tells the story in STAR order, working backwards from the customer, the family left behind: Situation (a family that does not know which bank to call), Task (leave that map now, release it only if you stop checking in), Action (the product end to end, then how Kiro built it), Result (live, tested, and the family knows what to do).
## Glossary
- **Live_Site**: https://last-will-exe.lastwill-exe.workers.dev.
- **Recorder**: `video/record.mjs`. It drives the Live_Site in headless Chrome and saves frames and timings.
- **Builder**: `video/build.mjs`. It assembles the video, captions and contact sheet, and can run alone.
- **Take**: one Recorder run on a fresh demo account, from the signed-out sign-in page to the done card.
- **Scene**: one of the 8 rows of the scene table (design.md, "Scenes"). Scenes 1 to 6 come from the Take, scene 7 from the Kiro clip or the Kiro card, scene 8 from the end card.
- **Narration_Line**: the words for one Scene, kept word for word in `video/narration.json`.
- **Wall_Time**: milliseconds since the epoch, shared by Node, the page and the screencast frame timestamps.
- **Output_Time**: time on the finished video's timeline, after cuts close up.
- **Cut**: an interval of Wall_Time whose frames are dropped and whose length is removed from Output_Time.
- **Loading_Text**: any visible string from `copy.ts` that says the app is busy: `app.loading`, `demo.seeding`, `passphrase.working`, `status.checkingIn`, `calavera.writing`, `drill.running`, `tour.clock.starting`, `release.opening` and `release.loading`.
- **Card**: an HTML slide in `video/slides/`: `kiro.html` ("Built with Kiro") or `end.html`.
- **Kiro_Clip**: `video/assets/kiro.mov`, a Kiro screen recording the user may add.
## Requirements
### Requirement 1: The video meets the rules and the story
#### Acceptance Criteria
1. THE video SHALL be at most 2:30 long and SHOULD be 1:50 to 2:10 long.
2. THE video SHALL contain no music and no third-party trademarks, and its narration and Cards SHALL follow the plain-voice rules (no em or en dashes, never mention judges, no other brands).
3. THE video SHALL show the app working, with the product on screen from the first frame and within the first 5 seconds.
4. THE Scenes SHALL follow STAR order and SHALL open and close on the customer, the family left behind.
5. Uploading to YouTube as a public video is the user's step and is out of scope for the tooling.
### Requirement 2: Outputs
#### Acceptance Criteria
1. THE Builder SHALL write `video/out/last-will-exe-demo.mp4`: 1920x1080, 30 fps, H.264 `yuv420p` at crf 18, AAC at 48 kHz, with `+faststart`.
2. THE Builder SHALL write `video/out/last-will-exe-demo.srt` and `video/out/contact.jpg` (one frame from the middle of each Scene, tiled).
3. `video/out/`, `video/assets/*.mov` and `video/node_modules/` SHALL be in `.gitignore`.
### Requirement 3: Tools and layout
#### Acceptance Criteria
1. THE Recorder SHALL use `playwright-core` with the installed Google Chrome (`channel: 'chrome'`, headless), declared in a private `video/package.json`, so the app's dependencies stay untouched.
2. THE voice SHALL come from macOS `say`, and assembly from Homebrew `ffmpeg`. No captions SHALL be burned in.
3. `video/narration.json` SHALL hold the Narration_Lines word for word, `video/slides/` the Cards, and `video/README.md` how to run it all.
4. THE tooling SHALL NOT change any file outside `video/`, `.gitignore`, this spec and `docs/kiro-journal.md`, and SHALL NOT deploy.
### Requirement 4: Capture
#### Acceptance Criteria
1. THE Recorder SHALL use a 1600x900 viewport with `deviceScaleFactor` 1.2, and every screencast frame SHALL be 1920x1080. IF any frame is another size, THEN the Take SHALL fail.
2. THE Recorder SHALL capture with a CDP screencast (`Page.startScreencast`, JPEG quality 92, every frame), acknowledge each frame and save its timestamp.
3. THE Builder SHALL build the video with the ffmpeg concat demuxer using per-frame durations, then a constant 30 fps.
4. IF the screencast frames are not 1920x1080, THEN THE Builder SHALL scale them to 1920x1080 and the report SHALL say so.
### Requirement 5: Cuts
#### Acceptance Criteria
1. THE Recorder SHALL cut the demo seeding (from the press on "Try the demo" until Home shows the welcome card) and every AI wait.
2. WHILE any Loading_Text is visible on the recorded page, THE Recorder SHALL treat the time as a Cut, so no frame in the video shows Loading_Text.
3. Frames inside a Cut SHALL be dropped and Output_Time SHALL close up.
4. WHEN a Cut ends, THE video SHALL show the page as it is at the end of the Cut, never a frame with Loading_Text.
5. Scene 5's clock run SHALL NOT be cut apart from Loading_Text.
### Requirement 6: Cursor and clicks
#### Acceptance Criteria
1. THE Recorder SHALL inject, with `addInitScript`, a 22 px cream arrow with a dark outline, `pointer-events: none` and the top z-index, that follows `mousemove` and shows a soft marigold ripple on `mousedown`.
2. BEFORE every click, THE Recorder SHALL move the mouse with `page.mouse.move(x, y, { steps: 25 })`.
3. THE Recorder SHALL click with real mouse events at the target's centre, so the tour's spotlight hit-testing is exercised.
### Requirement 7: Flow
#### Acceptance Criteria
1. THE Take SHALL use the tour for the whole flow on the Live_Site, starting signed out.
2. THE Recorder SHALL grant `clipboard-read` and `clipboard-write` for the Live_Site's origin.
3. THE Recorder SHALL find targets through the app's existing `data-tour` attributes and `data-testid`s, and the release portal's labelled fields and buttons where it has neither.
4. WHEN the release link opens a new tab, THE Recorder SHALL record that tab, then record the first tab again for the done card.
5. IF pasting a share into the portal fails, THEN THE Recorder SHALL press "Fill in the demo shares" instead.
### Requirement 8: Scenes and timing
#### Acceptance Criteria
1. THE video SHALL show the 8 Scenes of the scene table in order, each with its Narration_Line.
2. EACH Scene SHALL last as long as its action or its Narration_Line, whichever is longer, plus 0.4 s, measured in Output_Time.
3. THE voice SHALL be generated before recording, so the Recorder knows each Narration_Line's length.
### Requirement 9: Retakes
#### Acceptance Criteria
1. EACH Take SHALL be a fresh demo account.
2. IF the drill report is the rule-based fallback rather than "Written by the AI", or the calavera asked the AI and fell back, THEN THE Recorder SHALL abandon the Take, wait 60 s, and take it again, up to 3 Takes. (Follow-up) A template calavera with no AI request is not a retake: the tour checks in while the vault is locked, so its calavera is always a template, and line 3 says "a playful mock epitaph about you", not "written by AI".
3. THE Recorder SHALL log every retake and its reason.
### Requirement 10: Cards
#### Acceptance Criteria
1. BOTH Cards SHALL use the app's tokens (background `#1B1420`, cream `#F3E9D7`, marigold `#F2A31B`, teal `#7FD1C7`), Fraunces headings and Atkinson body from the self-hosted font files, and the papel picado strip at the top.
2. THE Cards SHALL be recorded through the same screencast at 1920x1080.
3. WHERE no Kiro_Clip exists, THE Builder SHALL generate `kiro.html` at build time from the real files: each `.kiro/specs/*` folder with "N of N tasks done" from its `tasks.md`, the 5 steering file names, the 2 hook names from `.kiro/hooks/*.json`, "Platform docs over MCP" (no server brand), the vitest test count and the number of entries in `docs/kiro-journal.md`.
4. WHERE a Kiro_Clip exists, THE Builder SHALL use it for scene 7, trimmed or slowed to the scene's length and scaled to fit 1920x1080 on `#1B1420`.
5. `end.html` SHALL show the Last Will.exe mark, "A dead man's switch with manners.", the live URL large (`last-will-exe.lastwill-exe.workers.dev`), "Try the demo. No sign-up." and a small line "Built with Kiro for Kiroween 2026".
### Requirement 11: Voice and audio
#### Acceptance Criteria
1. THE voice SHALL be "Zoe (Premium)" if `say -v '?'` lists it, else "Ava (Premium)", else Samantha, at `-r 172`, one file per Narration_Line, converted to 48 kHz WAV. (Follow-up: Zoe replaced Ava as the first choice; the order lives in `narration.json`.)
2. EACH Narration_Line SHALL be placed at its Scene's start in Output_Time with `adelay`, then mixed with `amix` (`normalize=0`) and `loudnorm` at I=-16.
3. (Follow-up) Line 5 SHALL be split into parts with the same words, each voiced on its own: "Now stop checking in. In the demo, a day passes every second." at the Scene start; "Day seven, a reminder." when the rail's status (`data-testid="checkin-state"`) first shows Overdue; "Day nine, a final one." at Final reminder; "Day eleven, a grace period. Property tests check that nothing is ever released early." at Grace period; "On day eighteen, each keeper gets a link." at Released, all in Output_Time after cuts. EACH part SHALL start at its moment or 0.2 s after the previous part ends, whichever is later, and Scene 5 SHALL end 0.4 s after the later of its action and its last part.
4. (Follow-up) Every part of line 5 SHALL start within 1.5 s of its moment, and no silence in the video SHALL last over 5 s (`silencedetect` at -40 dB).
5. (Follow-up) WHERE a pause between two parts of line 5 is longer than 3 s, THE Builder SHALL speed up the Take's frames in that pause evenly, by at most 2.5x, so it lasts about 3 s. Each part SHALL stay on its state change, and everything after the pause SHALL move earlier by the time saved. The Take is not recorded again for this.
### Requirement 12: Captions
#### Acceptance Criteria
1. THE SRT SHALL come from the same timings as the audio, with at most 2 lines of about 42 characters per cue. Line 5's cues SHALL follow its parts.
### Requirement 13: Verify and report
#### Acceptance Criteria
1. `ffprobe` SHALL confirm the duration, 1920x1080, 30 fps, H.264 and AAC.
2. EVERY Narration_Line SHALL start inside its own Scene and end before the next line starts.
3. THE contact sheet SHALL be looked at: every frame sharp, no Loading_Text, no browser UI, and the spotlight and bubble visible in Scenes 2 to 6 wherever the app shows them.
4. THE report SHALL give the final duration, the voice used, each Scene's start and end, any retakes and why, and the output paths.
### Requirement 14: Process
#### Acceptance Criteria
1. EACH task SHALL be committed as "Spec 6 task N: <title>" with its journal line, staging files by name.
2. `design-ref/`, `reports/`, `research_notes/` and media files SHALL never be staged. Nothing SHALL be pushed.
