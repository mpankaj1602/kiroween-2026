import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mergeCuts, outTime, loadingCuts, selectFrames, chunkLine, wrapCue, captionCues, toSrt, inAny, placeParts, pauseSpeedups, makeWarp, warpEntries } from './timeline.mjs';
test('mergeCuts merges overlaps and keeps kinds', () => {
  const m = mergeCuts([
    { a: 50, b: 60, kind: 'loading' },
    { a: 10, b: 20, kind: 'seeding' },
    { a: 15, b: 30, kind: 'loading' },
  ]);
  assert.deepEqual(m, [
    { a: 10, b: 30, kinds: ['seeding', 'loading'] },
    { a: 50, b: 60, kinds: ['loading'] },
  ]);
});
test('outTime removes the cuts before t', () => {
  const cuts = mergeCuts([{ a: 1000, b: 3000 }, { a: 5000, b: 5500 }]);
  assert.equal(outTime(500, 0, cuts), 500);
  assert.equal(outTime(2000, 0, cuts), 1000);
  assert.equal(outTime(3000, 0, cuts), 1000);
  assert.equal(outTime(6000, 0, cuts), 3500);
});
test('loadingCuts pads and clips to the recorded page', () => {
  const spans = [
    { page: 0, from: 0, to: 1000 },
    { page: 1, from: 1000, to: null },
  ];
  const cuts = loadingCuts(
    [
      { page: 0, s: 900, e: 1500 },
      { page: 1, s: 800, e: 1200 },
      { page: 1, s: 2000, e: null },
    ],
    spans,
    2500,
  );
  assert.deepEqual(cuts, [
    { a: 870, b: 1000, kind: 'loading' },
    { a: 1000, b: 1320, kind: 'loading' },
    { a: 1970, b: 2500, kind: 'loading' },
  ]);
});
test('selectFrames drops cut frames, carries the clean frame at a cut end and fills the segment', () => {
  const frames = [
    { file: 'a', ts: 0 },
    { file: 'b', ts: 400 },
    { file: 'loading', ts: 1100 },
    { file: 'clean-in-cut', ts: 2800 },
    { file: 'c', ts: 3500 },
  ];
  const dirty = [{ a: 1000, b: 2000 }];
  const cuts = [{ a: 1000, b: 3000 }];
  const e = selectFrames({ frames, cuts, dirty, T0: 0, end: 4000 });
  assert.deepEqual(
    e.map((x) => x.file),
    ['a', 'b', 'clean-in-cut', 'c'],
  );
  assert.equal(e.reduce((s, x) => s + x.d, 0), 2000);
  assert.ok(!e.some((x) => x.file === 'loading'));
  // The carried frame starts where the cut closed up.
  assert.equal(e[2].t, 1000);
});
test('selectFrames never shows a frame inside a loading interval', () => {
  const frames = Array.from({ length: 200 }, (_, i) => ({ file: `f${i}`, ts: i * 37 }));
  const dirty = [{ a: 500, b: 1300 }, { a: 4000, b: 4100 }];
  const cuts = [...dirty, { a: 2000, b: 2600 }];
  const e = selectFrames({ frames, cuts, dirty, T0: 0, end: 200 * 37 });
  const byFile = new Map(frames.map((f) => [f.file, f.ts]));
  for (const x of e) assert.ok(!inAny(byFile.get(x.file), dirty), x.file);
  const total = e.reduce((s, x) => s + x.d, 0);
  assert.ok(Math.abs(total - (200 * 37 - 800 - 100 - 600)) < 1e-6);
});
test('chunkLine and wrapCue keep every cue to 2 lines of about 42 characters', () => {
  const { lines } = JSON.parse(fs.readFileSync(new URL('./narration.json', import.meta.url), 'utf8'));
  for (const { text } of lines) {
    const chunks = chunkLine(text);
    assert.equal(chunks.join(' '), text);
    for (const c of chunks) {
      assert.ok(c.length <= 84, c);
      const w = wrapCue(c);
      assert.ok(w.length <= 2);
      for (const l of w) assert.ok(l.length <= 46, `${l.length}: ${l}`);
    }
  }
});
test('placeParts starts each part at its moment, or 200 ms after the previous part ends', () => {
  const parts = [
    { at: 'start', duration: 4000 },
    { at: 'OVERDUE', duration: 1500 },
    { at: 'FINAL_REMINDER', duration: 1500 },
    { at: 'RELEASED', duration: 2000 },
  ];
  const placed = placeParts(parts, { start: 1000, OVERDUE: 10_000, FINAL_REMINDER: 11_000, RELEASED: 30_000 });
  assert.deepEqual(
    placed.map((p) => [p.start, p.end]),
    [
      [1000, 5000],
      [10_000, 11_500],
      [11_700, 13_200],
      [30_000, 32_000],
    ],
  );
  assert.throws(() => placeParts(parts, { start: 0 }), /OVERDUE/);
});
test('pauseSpeedups brings long pauses to about 3 s, at most 2.5x', () => {
  const placed = [
    { start: 0, end: 3850 },
    { start: 10_540, end: 11_960 },
    { start: 14_000, end: 15_400 },
    { start: 25_000, end: 27_000 },
  ];
  const sp = pauseSpeedups(placed);
  assert.equal(sp.length, 2);
  assert.deepEqual([sp[0].a, sp[0].b], [3850, 10_540]);
  assert.ok(Math.abs(sp[0].factor - 6690 / 3000) < 1e-9);
  // 9.6 s would need 3.2x: capped at 2.5x, so it lasts 3.84 s.
  assert.equal(sp[1].factor, 2.5);
});
test('makeWarp speeds time inside each interval and shifts what follows', () => {
  const w = makeWarp([{ a: 1000, b: 7000, factor: 2 }, { a: 10_000, b: 12_000, factor: 2.5 }]);
  assert.equal(w(500), 500);
  assert.equal(w(1000), 1000);
  assert.equal(w(4000), 2500);
  assert.equal(w(7000), 4000);
  assert.equal(w(9000), 6000);
  assert.equal(w(12_000), 7800);
  assert.equal(w(20_000), 15_800);
  // Monotonic, so no frame changes order.
  for (let t = 0; t < 20_000; t += 37) assert.ok(w(t + 37) > w(t));
});
test('warpEntries keeps every frame and the total matches the warped length', () => {
  const entries = Array.from({ length: 300 }, (_, i) => ({ file: `f${i}`, t: i * 50, d: 50 }));
  const w = makeWarp([{ a: 2000, b: 8000, factor: 2 }]);
  const out = warpEntries(entries, w);
  assert.equal(out.length, entries.length);
  assert.ok(Math.abs(out.reduce((s, e) => s + e.d, 0) - w(15_000)) < 1e-6);
  assert.ok(out.every((e) => e.d > 0));
});
test('split narration lines keep the same words', () => {
  const { lines } = JSON.parse(fs.readFileSync(new URL('./narration.json', import.meta.url), 'utf8'));
  for (const l of lines.filter((x) => x.parts)) {
    assert.equal(l.parts.map((p) => p.text).join(' '), l.text);
    assert.equal(l.parts[0].at, 'start');
  }
});
test('captionCues spread a line over its duration and toSrt formats them', () => {
  const cues = captionCues([{ start: 1000, duration: 3000, chunks: [{ text: 'One two.', weight: 1 }, { text: 'Three four five six.', weight: 2 }] }]);
  assert.equal(cues[0].start, 1000);
  assert.equal(cues[0].end, 2000);
  assert.equal(cues[1].end, 4000);
  assert.equal(toSrt(cues).split('\n')[1], '00:00:01,000 --> 00:00:02,000');
});
