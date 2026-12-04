# Implementation Plan: demo-video (spec 6)
## Overview
Tooling only, under `video/`. The app does not change and nothing is deployed. Commit each task as "Spec 6 task N: <title>" with its journal line in `docs/kiro-journal.md`. Stage files by name. Never stage `design-ref/`, `reports/`, `research_notes/` or any media file. Do not push.
## Tasks
- [x] 1. Scaffold, narration and voice
  - `video/package.json` (private, `playwright-core`), `video/package-lock.json`, `.gitignore` entries for `video/out/`, `video/assets/*.mov` and `video/node_modules/`.
  - `video/narration.json`: the 8 Narration_Lines word for word, with Scene numbers and STAR labels.
  - `video/voice.mjs`: pick the voice from `say -v '?'`, one 48 kHz WAV per line at `-r 172`, durations by `ffprobe`, caption chunks voiced alone for their weights, cached by a hash of text and voice.
  - `video/timeline.mjs` and `video/timeline.test.mjs`.
  - _Requirements: 2.3, 3.1–3.3, 8.3, 11.1, 12.1_
- [x] 2. Scripted recording
  - `video/record.mjs`: launch, cursor and Loading_Text watcher init script, the binding, screencast attach and frame log, real-mouse clicks, Output_Time holds, the 6 Scenes of the Take, the second tab, retakes with a 60 s wait, `out/take/timings.json` and `out/takes.log`.
  - A full Take on the Live_Site.
  - _Requirements: 4.1, 4.2, 5.1–5.5, 6.1–6.3, 7.1–7.5, 8.1, 8.2, 9.1–9.3_
- [x] 3. Cards
  - `video/slides/card.css`, `papel.js`, `end.html`; `video/cards.mjs` (the Kiro card generator writing `slides/kiro.html`, the Card screencast, review stills).
  - _Requirements: 10.1–10.5_
- [x] 4. Assembly, captions and contact sheet
  - `video/build.mjs`: Card recording, concat lists, the ffmpeg graph (scale, fps, crossfades, audio placement, two-pass loudnorm), the SRT, `contact.jpg`, `cuts.jpg`, the ffprobe and narration checks and `out/report.json`.
  - `video/README.md`.
  - _Requirements: 1.1–1.3, 2.1, 2.2, 4.3, 4.4, 10.4, 11.2, 12.1, 13.1, 13.2_
- [ ] 5. Verify, then report
  - A fresh Take and a build; ffprobe, the narration rule, a look at `contact.jpg` and `cuts.jpg`; the report: duration, voice, Scene starts and ends, retakes and why, output paths, and any app bug seen.
  - _Requirements: 1.4, 13.1–13.4, 14.1, 14.2_
## Notes
- No optional sub-tasks.
- The `spec-task-journal` hook may also append a line. Check for duplicates before each commit.
