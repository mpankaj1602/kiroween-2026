// Assembles the demo video (spec 6) from the Take in out/take/, the voice, the Kiro clip or card and the end card:
// the MP4, the SRT, the contact sheet, the cut review sheet, and the checks. Re-run it alone at any time.
// Run: node build.mjs            (uses assets/kiro.mov for scene 7 if it exists)
//      node build.mjs --card     (uses the generated Kiro card even when the clip exists)
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureVoice, OUT, probeDuration, VOICE_DIR } from './voice.mjs';
import { captionCues, inAny, loadingCuts, makeWarp, mergeCuts, outTime, pauseSpeedups, placeParts, selectFrames, toSrt, warpEntries } from './timeline.mjs';
import { kiroFacts, recordCard, SLIDES, writeKiroCard } from './cards.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const TAKE = path.join(OUT, 'take');
const BUILD = path.join(OUT, 'build');
/** The user's edited Kiro clip. Only this file is used: never kiro-raw.mov or anything else in assets/. */
const CLIP = path.join(HERE, 'assets', 'kiro.mov');
const MP4 = path.join(OUT, 'last-will-exe-demo.mp4');
const SRT = path.join(OUT, 'last-will-exe-demo.srt');
const CONTACT = path.join(OUT, 'contact.jpg');
const CUTS = path.join(OUT, 'cuts.jpg');
const REPORT = path.join(OUT, 'report.json');
const FADE = 0.35;
/** Screencast JPEGs are full-range BT.601: convert every segment to limited-range BT.709, as the output is tagged. */
const TV709 = 'out_range=tv:out_color_matrix=bt709';
const FPS = 30;
const W = 1920;
const H = 1080;
const useCard = process.argv.includes('--card') || !fs.existsSync(CLIP);
const s3 = (ms) => (ms / 1000).toFixed(3);
const clock = (sec) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(2).padStart(5, '0')}`;
function ffmpeg(args, opts = {}) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.status !== 0) throw new Error(`ffmpeg failed:\n${r.stderr.split('\n').slice(-30).join('\n')}`);
  return r.stderr;
}
/** An ffconcat list with one entry per frame and its duration; the last frame is repeated, as the demuxer needs. */
function writeConcat(file, dir, entries) {
  const lines = ['ffconcat version 1.0'];
  for (const e of entries) lines.push(`file '${path.join(dir, e.file)}'`, `duration ${(e.d / 1000).toFixed(6)}`);
  lines.push(`file '${path.join(dir, entries.at(-1).file)}'`);
  fs.writeFileSync(file, `${lines.join('\n')}\n`);
}
/** Top-level MP4 boxes in order, to check that +faststart put moov before mdat. */
function topBoxes(file) {
  const fd = fs.openSync(file, 'r');
  const size = fs.fstatSync(fd).size;
  const head = Buffer.alloc(16);
  const out = [];
  for (let off = 0; off < size && out.length < 12; ) {
    fs.readSync(fd, head, 0, 16, off);
    let len = head.readUInt32BE(0);
    const type = head.toString('latin1', 4, 8);
    if (len === 1) len = Number(head.readBigUInt64BE(8));
    if (len === 0) len = size - off;
    out.push(type);
    off += len;
  }
  fs.closeSync(fd);
  return out;
}
async function main() {
  const voice = ensureVoice();
  const timings = JSON.parse(fs.readFileSync(path.join(TAKE, 'timings.json'), 'utf8'));
  const line = Object.fromEntries(voice.lines.map((l) => [l.scene, l]));
  const warnings = [];
  if (timings.voice !== voice.voice) warnings.push(`The take was timed for ${timings.voice}, the voice is now ${voice.voice}: record again.`);
  // The narration may change after the take (a reworded line): the scenes keep their recorded lengths, and the
  // narration check below says whether every line still fits its scene.
  const narrationChanged = timings.voiceHash !== voice.hash;
  fs.rmSync(BUILD, { recursive: true, force: true });
  fs.mkdirSync(BUILD, { recursive: true });
  // Scenes 1 to 6: the Take, with its cuts closed up.
  const loading = loadingCuts(timings.loading, timings.spans, timings.end);
  const cuts = mergeCuts([...timings.cuts, ...loading]);
  const takeEntries = selectFrames({ frames: timings.frames, cuts, dirty: loading, T0: timings.T0, end: timings.end });
  const takeScenes = timings.scenes.map((s) => ({ n: s.n, start: outTime(s.start, timings.T0, cuts), end: outTime(s.end, timings.T0, cuts) }));
  // Scene 1 opens on the first frame: the sign-in page, recorded before the scene mark a few ms later.
  takeScenes[0].start = 0;
  const takeStatus = Object.fromEntries(Object.entries(timings.statusSeen ?? {}).map(([st, t]) => [st, outTime(t, timings.T0, cuts)]));
  // Scene 5's long pauses: where the narration waits more than 3 s for the next state, the take's frames run
  // faster (evenly, at most 2.5x) so the pause lasts about 3 s. Each part still starts on its state change, since
  // the moment is warped with the frames, and everything after a pause moves earlier.
  const s5 = takeScenes.find((s) => s.n === 5);
  const speedups = pauseSpeedups(placeParts(line[5].parts, { ...takeStatus, start: s5.start })).filter((p) => p.a >= s5.start && p.b <= s5.end);
  const warp = makeWarp(speedups);
  const appEntries = warpEntries(takeEntries, warp);
  const appMs = warp(outTime(timings.end, timings.T0, cuts));
  writeConcat(path.join(BUILD, 'app.ffconcat'), path.join(TAKE, 'frames'), appEntries);
  const scenes = takeScenes.map((s) => ({ n: s.n, star: line[s.n].star, start: warp(s.start), end: warp(s.end), source: 'take' }));
  // Scene 7: the Kiro clip, else the Kiro card. The card is rewritten from the repo on every build either way.
  const d7 = line[7].duration + 400;
  const d8 = line[8].duration + 400;
  const facts = kiroFacts();
  const kiroHtml = writeKiroCard(facts, line[7]);
  let kiroInput;
  let kiroFilter;
  let clipInfo = null;
  if (useCard) {
    const rec = await recordCard(kiroHtml, d7, path.join(BUILD, 'kiro-frames'));
    const entries = selectFrames({ frames: rec.frames, cuts: [], dirty: [], T0: rec.T0, end: rec.T0 + d7 });
    writeConcat(path.join(BUILD, 'kiro.ffconcat'), path.join(BUILD, 'kiro-frames'), entries);
    kiroInput = ['-f', 'concat', '-safe', '0', '-i', path.join(BUILD, 'kiro.ffconcat')];
    kiroFilter = `scale=${W}:${H}:flags=lanczos:${TV709},setsar=1,fps=${FPS},format=yuv420p`;
  } else {
    const clipSec = probeDuration(CLIP);
    const factor = d7 / 1000 / clipSec;
    clipInfo = { file: CLIP, seconds: clipSec, fit: factor > 1 ? `slowed ${factor.toFixed(3)}x` : `trimmed to ${s3(d7)} s` };
    kiroInput = ['-i', CLIP];
    kiroFilter = `${factor > 1 ? `setpts=(PTS-STARTPTS)*${factor.toFixed(6)},` : ''}scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=lanczos:${TV709},pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=0x1B1420,setsar=1,fps=${FPS},format=yuv420p`;
  }
  scenes.push({ n: 7, star: line[7].star, start: appMs, end: appMs + d7, source: useCard ? 'kiro card' : 'kiro.mov' });
  // Scene 8: the end card.
  const endRec = await recordCard(path.join(SLIDES, 'end.html'), d8, path.join(BUILD, 'end-frames'));
  const endEntries = selectFrames({ frames: endRec.frames, cuts: [], dirty: [], T0: endRec.T0, end: endRec.T0 + d8 });
  writeConcat(path.join(BUILD, 'end.ffconcat'), path.join(BUILD, 'end-frames'), endEntries);
  scenes.push({ n: 8, star: line[8].star, start: appMs + d7, end: appMs + d7 + d8, source: 'end card' });
  const totalMs = appMs + d7 + d8;
  const total = totalMs / 1000;
  // Narration segments: each part of each line, placed at its moment (the scene start, or for scene 5 the first
  // time the rail showed a state) or 200 ms after the previous part ends, whichever is later.
  const statusOut = Object.fromEntries(Object.entries(takeStatus).map(([st, t]) => [st, warp(t)]));
  const segments = scenes.flatMap((s) =>
    placeParts(line[s.n].parts, { ...statusOut, start: s.start }).map((p, i) => ({ ...p, scene: s.n, part: i + 1, of: line[s.n].parts.length, ...line[s.n].parts[i] })),
  );
  // Video: each segment at 1920x1080 and 30 fps, padded by the fade with its last frame, then two crossfades that
  // start exactly where scenes 7 and 8 start.
  const A = appMs / 1000;
  const K = d7 / 1000;
  const E = d8 / 1000;
  const seg = (inp, pre, len, label) =>
    `[${inp}:v]${pre},tpad=stop_mode=clone:stop_duration=2,trim=duration=${len.toFixed(4)},setpts=PTS-STARTPTS,settb=AVTB[${label}]`;
  const videoGraph = [
    seg(0, `scale=${W}:${H}:flags=lanczos:${TV709},setsar=1,fps=${FPS},format=yuv420p`, A + FADE, 'app'),
    seg(1, kiroFilter, K + FADE, 'kiro'),
    seg(2, `scale=${W}:${H}:flags=lanczos:${TV709},setsar=1,fps=${FPS},format=yuv420p`, E, 'end'),
    `[app][kiro]xfade=transition=fade:duration=${FADE}:offset=${A.toFixed(4)}[ak]`,
    `[ak][end]xfade=transition=fade:duration=${FADE}:offset=${(A + K).toFixed(4)},format=yuv420p[v]`,
  ];
  // Audio: each line at its scene's start, mixed without normalising, padded to the video, then loudnorm I=-16.
  const wavs = segments.map((g) => path.join(VOICE_DIR, g.file));
  const placed = segments.map((g, i) => `[${3 + i}:a]aresample=48000,adelay=delays=${Math.round(g.start)}:all=1[n${i}]`);
  const mix = `${segments.map((_, i) => `[n${i}]`).join('')}amix=inputs=${segments.length}:normalize=0:duration=longest:dropout_transition=0,apad=whole_dur=${total.toFixed(4)},atrim=duration=${total.toFixed(4)}`;
  const audioInputs = wavs.flatMap((w) => ['-i', w]);
  const allInputs = ['-f', 'concat', '-safe', '0', '-i', path.join(BUILD, 'app.ffconcat'), ...kiroInput, '-f', 'concat', '-safe', '0', '-i', path.join(BUILD, 'end.ffconcat'), ...audioInputs];
  // Pass 1: measure the mixed narration.
  const pass1 = ffmpeg([...allInputs, '-filter_complex', [...placed, `${mix},loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json[a]`].join(';'), '-map', '[a]', '-f', 'null', '-']);
  const m = JSON.parse(pass1.slice(pass1.lastIndexOf('{'), pass1.lastIndexOf('}') + 1));
  const loud = `loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true:print_format=summary`;
  const audioGraph = [...placed, `${mix},${loud},aresample=48000,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[a]`];
  console.log(`Encoding ${clock(total)} (${appEntries.length} take frames, scene 7 from ${scenes[6].source})...`);
  ffmpeg([
    ...allInputs,
    '-filter_complex',
    [...videoGraph, ...audioGraph].join(';'),
    '-map',
    '[v]',
    '-map',
    '[a]',
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-profile:v',
    'high',
    '-color_range',
    'tv',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-fps_mode',
    'cfr',
    '-r',
    String(FPS),
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-movflags',
    '+faststart',
    '-t',
    total.toFixed(4),
    MP4,
  ]);
  // Captions from the same placement as the audio.
  const cues = captionCues(segments.map((g) => ({ start: g.start, duration: g.duration, chunks: g.chunks.map((c) => ({ text: c.text, weight: c.duration })) })));
  fs.writeFileSync(SRT, toSrt(cues));
  // Contact sheet: the frame in the middle of each scene, 960x540, two across.
  const mids = scenes.map((s) => Math.round(((s.start + s.end) / 2 / 1000) * FPS));
  ffmpeg(['-i', MP4, '-vf', `select='${mids.map((n) => `eq(n\\,${n})`).join('+')}',scale=960:540:flags=lanczos,tile=2x4`, '-fps_mode', 'passthrough', '-frames:v', '1', '-q:v', '2', CONTACT]);
  // Cut review: the last frame before and the first frame after each place where the take closes up.
  const joins = cuts.filter((c) => c.b > timings.T0 && c.a < timings.end).map((c) => warp(outTime(c.a, timings.T0, cuts)) / 1000);
  const around = [...new Set(joins.flatMap((t) => [Math.max(0, Math.round(t * FPS) - 1), Math.round(t * FPS) + 1]))].sort((a, b) => a - b);
  const rows = Math.ceil(around.length / 4);
  ffmpeg(['-i', MP4, '-vf', `select='${around.map((n) => `eq(n\\,${n})`).join('+')}',scale=480:270:flags=lanczos,tile=4x${rows}`, '-fps_mode', 'passthrough', '-frames:v', '1', '-q:v', '3', CUTS]);
  // Checks.
  const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', MP4], { encoding: 'utf8' }));
  const v = probe.streams.find((x) => x.codec_type === 'video');
  const a = probe.streams.find((x) => x.codec_type === 'audio');
  const duration = Number(probe.format.duration);
  const after = ffmpeg(['-i', MP4, '-af', 'loudnorm=print_format=json', '-vn', '-f', 'null', '-']);
  const final = JSON.parse(after.slice(after.lastIndexOf('{'), after.lastIndexOf('}') + 1));
  const boxes = topBoxes(MP4);
  const checks = {
    duration: { value: duration, ok: duration <= 150, target: duration >= 110 && duration <= 130 },
    size: { value: `${v.width}x${v.height}`, ok: v.width === W && v.height === H },
    fps: { value: v.r_frame_rate, ok: v.r_frame_rate === '30/1' && v.avg_frame_rate === '30/1' },
    video: { value: `${v.codec_name} ${v.profile} ${v.pix_fmt} ${v.color_range}`, ok: v.codec_name === 'h264' && v.pix_fmt === 'yuv420p' && v.color_range === 'tv' },
    audio: { value: `${a.codec_name} ${a.sample_rate} Hz ${a.channels} ch`, ok: a.codec_name === 'aac' && a.sample_rate === '48000' },
    streams: {
      value: `video ${Number(v.duration).toFixed(2)} s (${v.nb_frames} frames), audio ${Number(a.duration).toFixed(2)} s, expected ${total.toFixed(2)} s`,
      ok: Math.abs(Number(v.duration) - total) < 0.1 && Math.abs(Number(a.duration) - total) < 0.1,
    },
    faststart: { value: boxes.join(' '), ok: boxes.indexOf('moov') >= 0 && boxes.indexOf('moov') < boxes.indexOf('mdat') },
    loudness: { value: `${final.input_i} LUFS`, ok: Math.abs(Number(final.input_i) + 16) <= 1 },
    capture: {
      value: `take frames ${timings.frameSize?.w}x${timings.frameSize?.h} at devicePixelRatio ${timings.notes.devicePixelRatio?.toFixed(4)}`,
      ok: timings.frameSize?.w === W && timings.frameSize?.h === H,
    },
    pageErrors: { value: `${timings.notes.pageErrors?.length ?? 'unknown'} page errors; binding failures owner ${timings.notes.bindingFails?.owner}, keeper ${timings.notes.bindingFails?.keeper}`, ok: timings.notes.pageErrors?.length === 0 },
    clicks: {
      value: `${timings.notes.clicks?.owner} clicks on the owner tab and ${timings.notes.clicks?.keeper} on the keeper tab, cursor and ripple shown for ${timings.notes.clicks?.allShown ? 'all' : 'not all'}`,
      ok: timings.notes.clicks?.allShown === true && timings.notes.clicks.keeper > 0,
    },
    noLoadingFrames: (() => {
      const ts = new Map(timings.frames.map((f) => [f.file, f.ts]));
      const shown = appEntries.filter((e) => inAny(ts.get(e.file), loading)).length;
      return { value: `${shown} of ${appEntries.length} take frames used fall inside the ${timings.loading.length} loading intervals`, ok: shown === 0 };
    })(),
    productOnScreenBy5s: { value: `the first take frame (the sign-in page) is at ${s3(appEntries[0].t)} s`, ok: appEntries[0].t === 0 && scenes[0].start === 0 },
  };
  // Every narration segment starts inside its own scene and ends before the next segment starts.
  const narration = segments.map((g, i) => {
    const s = scenes.find((x) => x.n === g.scene);
    const nextStart = i + 1 < segments.length ? segments[i + 1].start : totalMs;
    return { scene: g.scene, part: `${g.part} of ${g.of}`, at: g.at, moment: g.moment, start: g.start, end: g.end, sceneStart: s.start, sceneEnd: s.end, ok: g.start >= s.start && g.start < s.end && g.end <= nextStart && g.end <= s.end };
  });
  checks.narration = { value: `${narration.filter((x) => x.ok).length} of ${narration.length} narration parts inside their scenes`, ok: narration.every((x) => x.ok) };
  // Scene 5: each part within 1.5 s of the moment the rail showed its state.
  const parts5 = narration.filter((x) => x.scene === 5);
  const lag = parts5.map((x) => x.start - x.moment);
  checks.clockParts = {
    value: parts5.map((x) => `${x.at} ${s3(x.moment)} s, speech ${s3(x.start)} s (+${s3(x.start - x.moment)})`).join('; '),
    ok: parts5.length > 1 && lag.every((d) => d >= 0 && d <= 1500),
  };
  // No silence over 5 s anywhere (silencedetect at -40 dB).
  const quiet = ffmpeg(['-i', MP4, '-vn', '-af', 'silencedetect=noise=-40dB:d=0.3', '-f', 'null', '-']);
  const silences = [];
  let openAt = null;
  for (const m of quiet.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    if (m[1] === 'start') openAt = Number(m[2]);
    else if (openAt !== null) {
      silences.push({ from: openAt, to: Number(m[2]) });
      openAt = null;
    }
  }
  if (openAt !== null) silences.push({ from: openAt, to: duration });
  const longest = silences.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a), { from: 0, to: 0 });
  checks.silence = {
    value: `${silences.length} pauses; the longest is ${(longest.to - longest.from).toFixed(2)} s, from ${clock(longest.from)} to ${clock(longest.to)}`,
    ok: silences.every((x) => x.to - x.from <= 5),
  };
  // The captions say exactly the narration, word for word, and each cue sits inside its spoken part.
  const said = voice.lines.map((l) => l.text).join(' ');
  const captioned = cues.map((c) => c.lines.join(' ')).join(' ');
  const cueInPart = cues.every((c) => segments.some((g) => c.start >= g.start - 1 && c.end <= g.end + 1));
  checks.captions = {
    value: `${cues.length} cues, at most ${Math.max(...cues.map((c) => c.lines.length))} lines, longest line ${Math.max(...cues.flatMap((c) => c.lines.map((l) => l.length)))} chars; text ${captioned === said ? 'matches' : 'does not match'} the narration; every cue ${cueInPart ? 'inside' : 'not inside'} its part`,
    ok: cues.every((c) => c.lines.length <= 2) && captioned === said && cueInPart,
  };
  const report = {
    voice: voice.voice,
    take: timings.take,
    retakes: timings.retakes,
    frameSize: timings.frameSize,
    scaledTo: `${W}x${H}`,
    kiroClip: clipInfo,
    cuts: cuts.map((c) => ({ at: s3(warp(outTime(c.a, timings.T0, cuts))), length: s3(c.b - c.a), kinds: c.kinds })),
    speedups: speedups.map((p) => ({ from: s3(warp(p.a)), was: s3(p.b - p.a), now: s3(warp(p.b) - warp(p.a)), factor: p.factor.toFixed(3) })),
    narrationChanged,
    scenes: scenes.map((s) => ({ ...s, start: s3(s.start), end: s3(s.end), length: s3(s.end - s.start) })),
    narration: narration.map((x) => ({ ...x, moment: s3(x.moment), start: s3(x.start), end: s3(x.end), sceneStart: s3(x.sceneStart), sceneEnd: s3(x.sceneEnd) })),
    silences: silences.map((x) => ({ from: x.from.toFixed(2), to: x.to.toFixed(2), length: (x.to - x.from).toFixed(2) })),
    checks,
    kiroCard: facts,
    notes: timings.notes,
    warnings,
    outputs: { mp4: MP4, srt: SRT, contact: CONTACT, cuts: CUTS, kiroCard: kiroHtml },
  };
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
  console.log(`\nVoice: ${voice.voice}. Take ${timings.take}${timings.retakes.length ? `, after ${timings.retakes.length} retake(s)` : ''}. Duration ${clock(duration)}.`);
  console.log('\nScene  STAR       Start     End       Source');
  for (const s of scenes) console.log(`${String(s.n).padEnd(6)} ${s.star.padEnd(10)} ${clock(s.start / 1000).padEnd(9)} ${clock(s.end / 1000).padEnd(9)} ${s.source}`);
  for (const p of speedups) console.log(`\nScene 5 pause sped up ${p.factor.toFixed(2)}x: ${s3(p.b - p.a)} s of the take now lasts ${s3(warp(p.b) - warp(p.a))} s, from ${clock(warp(p.a) / 1000)}`);
  console.log('\nScene 5 narration parts (moment = the rail first shows the state)');
  for (const x of parts5) console.log(`  ${String(x.at).padEnd(15)} moment ${clock(x.moment / 1000)}  speech ${clock(x.start / 1000)} to ${clock(x.end / 1000)}`);
  console.log('\nChecks');
  for (const [k, c] of Object.entries(checks)) console.log(`  ${c.ok ? 'ok  ' : 'FAIL'} ${k}: ${c.value}${k === 'duration' && !c.target ? ' (outside the 1:50 to 2:10 target)' : ''}`);
  for (const w of warnings) console.log(`  WARN ${w}`);
  console.log(`\n${MP4}\n${SRT}\n${CONTACT}\n${CUTS}\n${REPORT}`);
  if (!Object.values(checks).every((c) => c.ok)) process.exitCode = 1;
}
await main();
