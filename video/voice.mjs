// The voice-over (spec 6): macOS `say` to one 48 kHz WAV per narration line, plus each caption chunk voiced
// alone to weigh its share of the line. Cached in out/voice/ by a hash of the voice, the rate and the text.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chunkLine } from './timeline.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, 'out');
export const VOICE_DIR = path.join(OUT, 'voice');
export function readNarration() {
  return JSON.parse(fs.readFileSync(path.join(HERE, 'narration.json'), 'utf8'));
}
/** The installed voice names, from `say -v '?'` ("Ava (Premium)       en_US    # Hello! My name is Ava."). */
export function installedVoices() {
  const out = execFileSync('say', ['-v', '?'], { encoding: 'utf8' });
  return out
    .split('\n')
    .map((l) => l.match(/^(.*?)\s+[a-z]{2,3}_[A-Za-z0-9]+\s+#/)?.[1]?.trim())
    .filter(Boolean);
}
/** The first preferred voice that is installed. */
export function pickVoice(preferred) {
  const names = installedVoices();
  const v = preferred.find((p) => names.includes(p));
  if (!v) throw new Error(`None of ${preferred.join(', ')} is installed. Install one in System Settings > Accessibility > Spoken Content.`);
  return v;
}
/** Seconds of audio in a file, from ffprobe. */
export function probeDuration(file) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' }).trim());
}
function synth(text, voice, rate, wav) {
  const aiff = wav.replace(/\.wav$/, '.aiff');
  execFileSync('say', ['-v', voice, '-r', String(rate), '-o', aiff, text]);
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', aiff, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', wav]);
  fs.rmSync(aiff);
  return Math.round(probeDuration(wav) * 1000);
}
/** A line's parts: its own `parts` (same words, each with the moment it waits for), or the whole line at the scene start. */
export function lineParts(l) {
  return l.parts ?? [{ at: 'start', text: l.text }];
}
/**
 * Make (or reuse) the voice: `{ voice, rate, hash, lines: [{ scene, star, text, duration, parts: [{ at, text, file,
 * duration, chunks: [{ text, duration }] }] }] }`, durations in milliseconds. Each part is voiced on its own, so it
 * can be placed at its own moment. Written to out/voice/voice.json.
 */
export function ensureVoice({ log = console.log } = {}) {
  const narration = readNarration();
  const voice = pickVoice(narration.voices);
  const rate = narration.rate;
  const hash = createHash('sha1')
    .update(JSON.stringify({ voice, rate, lines: narration.lines.map((l) => lineParts(l)) }))
    .digest('hex');
  const index = path.join(VOICE_DIR, 'voice.json');
  if (fs.existsSync(index)) {
    const prev = JSON.parse(fs.readFileSync(index, 'utf8'));
    if (prev.hash === hash && prev.lines.every((l) => l.parts?.every((p) => fs.existsSync(path.join(VOICE_DIR, p.file))))) return prev;
  }
  fs.rmSync(VOICE_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(VOICE_DIR, 'chunks'), { recursive: true });
  log(`Voice: ${voice}, rate ${rate}`);
  const lines = narration.lines.map((l) => {
    const split = lineParts(l);
    const parts = split.map((p, pi) => {
      const name = split.length > 1 ? `line-${l.scene}-part-${pi + 1}` : `line-${l.scene}`;
      const file = `${name}.wav`;
      const duration = synth(p.text, voice, rate, path.join(VOICE_DIR, file));
      const chunks = chunkLine(p.text).map((text, i) => ({
        text,
        duration: synth(text, voice, rate, path.join(VOICE_DIR, 'chunks', `${name}-${i + 1}.wav`)),
      }));
      return { at: p.at, text: p.text, file, duration, chunks };
    });
    const duration = parts.reduce((s, p) => s + p.duration, 0);
    log(`  scene ${l.scene}: ${(duration / 1000).toFixed(2)} s in ${parts.length} part(s), ${parts.reduce((s, p) => s + p.chunks.length, 0)} caption cues`);
    return { scene: l.scene, star: l.star, text: l.text, duration, parts };
  });
  const out = { voice, rate, hash, lines };
  fs.writeFileSync(index, JSON.stringify(out, null, 2));
  return out;
}
// `node voice.mjs` makes the voice on its own.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const v = ensureVoice();
  console.log(`Voice used: ${v.voice}. Total narration ${(v.lines.reduce((s, l) => s + l.duration, 0) / 1000).toFixed(1)} s.`);
}
