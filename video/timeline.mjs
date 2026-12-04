// Pure timeline helpers for the demo video (spec 6). Times are milliseconds: Wall_Time in, Output_Time out.
/** Sort and merge overlapping or touching intervals `{ a, b }`. Kinds are kept as a list. */
export function mergeCuts(cuts) {
  const sorted = cuts
    .filter((c) => c.b > c.a)
    .map((c) => ({ a: c.a, b: c.b, kinds: c.kinds ?? [c.kind ?? 'cut'] }))
    .sort((x, y) => x.a - y.a);
  const out = [];
  for (const c of sorted) {
    const last = out.at(-1);
    if (last && c.a <= last.b) {
      last.b = Math.max(last.b, c.b);
      for (const k of c.kinds) if (!last.kinds.includes(k)) last.kinds.push(k);
    } else out.push({ ...c, kinds: [...c.kinds] });
  }
  return out;
}
const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
/** Output_Time of a Wall_Time `t`: time since `T0` less every cut before it. `cuts` must be merged. */
export function outTime(t, T0, cuts) {
  let cut = 0;
  for (const c of cuts) {
    if (c.a >= t) break;
    cut += overlap(c.a, c.b, T0, t);
  }
  return t - T0 - cut;
}
export const inAny = (t, intervals) => intervals.some((c) => t >= c.a && t <= c.b);
/**
 * Loading intervals as cuts: each `{ page, s, e }` (e null: still showing at `now`) is padded and clipped to the
 * spans when that page was the one being recorded.
 */
export function loadingCuts(loading, spans, now, pad = { before: 30, after: 120 }) {
  const out = [];
  for (const l of loading) {
    const s = l.s - pad.before;
    const e = (l.e ?? now) + pad.after;
    for (const sp of spans) {
      if (sp.page !== l.page) continue;
      const a = Math.max(s, sp.from);
      const b = Math.min(e, sp.to ?? now);
      if (b > a) out.push({ a, b, kind: 'loading' });
    }
  }
  return out;
}
/**
 * The concat entries for one recorded segment: `{ file, t, d }` in Output_Time, from `T0` to `end`.
 * Every frame outside the cuts is kept. At each cut's end the latest frame inside the cut that is not in a
 * loading interval is shown, so the picture after a cut is the page as it is then. Frames in `dirty` are never shown.
 */
export function selectFrames({ frames, cuts, dirty, T0, end }) {
  const merged = mergeCuts(cuts);
  const bad = mergeCuts(dirty);
  const within = frames.filter((f) => f.ts <= end).map((f) => ({ ...f, ts: Math.max(f.ts, T0) }));
  const entries = [];
  for (const f of within) {
    if (inAny(f.ts, merged)) continue;
    entries.push({ file: f.file, t: outTime(f.ts, T0, merged), ts: f.ts });
  }
  for (const c of merged) {
    if (c.b < T0 || c.a > end) continue;
    let carry = null;
    for (const f of within) if (f.ts >= c.a && f.ts <= c.b && !inAny(f.ts, bad)) carry = f;
    if (carry) entries.push({ file: carry.file, t: outTime(Math.min(c.b, end), T0, merged), ts: c.b });
  }
  entries.sort((x, y) => x.t - y.t || x.ts - y.ts);
  // Several entries at one instant: the last one wins.
  const dedup = [];
  for (const e of entries) {
    if (dedup.length && Math.abs(dedup.at(-1).t - e.t) < 1e-6) dedup[dedup.length - 1] = e;
    else dedup.push(e);
  }
  if (dedup.length) dedup[0].t = 0;
  const total = outTime(end, T0, merged);
  return dedup
    .map((e, i) => ({ file: e.file, t: e.t, d: (i + 1 < dedup.length ? dedup[i + 1].t : total) - e.t }))
    .filter((e) => e.d > 0);
}
/**
 * Where each part of a narration line plays, in Output_Time: a part starts at its moment or `gap` ms after the
 * previous part ends, whichever is later. `parts` are `{ at, duration }`; `moments` maps each `at` to its time, and
 * the first part may use `start`. Returns `{ at, moment, start, end }` per part.
 */
export function placeParts(parts, moments, gap = 200) {
  const out = [];
  for (const p of parts) {
    const moment = moments[p.at];
    if (moment === undefined || moment === null) throw new Error(`no moment for narration part "${p.at}"`);
    const prev = out.at(-1);
    const start = prev ? Math.max(moment, prev.end + gap) : moment;
    out.push({ at: p.at, moment, start, end: start + p.duration });
  }
  return out;
}
/**
 * The pauses between placed narration parts (`{ start, end }`, in order) longer than `over` ms, each with the speed
 * that brings it to about `target` ms, at most `maxFactor`: `{ a, b, factor }`.
 */
export function pauseSpeedups(placed, { over = 3000, target = 3000, maxFactor = 2.5 } = {}) {
  const out = [];
  for (let i = 1; i < placed.length; i++) {
    const a = placed[i - 1].end;
    const b = placed[i].start;
    if (b - a > over) out.push({ a, b, factor: Math.min(maxFactor, (b - a) / target) });
  }
  return out;
}
/**
 * A time warp for sped-up intervals `{ a, b, factor }` (sorted, not overlapping): time inside an interval runs
 * `factor` times faster, and everything after it moves earlier by what it saved. Identity elsewhere.
 */
export function makeWarp(intervals) {
  const sorted = [...intervals].sort((x, y) => x.a - y.a);
  return (t) => {
    let saved = 0;
    for (const { a, b, factor } of sorted) {
      if (t <= a) break;
      const inside = Math.min(t, b) - a;
      saved += inside - inside / factor;
    }
    return t - saved;
  };
}
/** Concat entries `{ file, t, d }` on a warped timeline: each frame keeps its place, and lasts less where time runs fast. */
export function warpEntries(entries, warp) {
  return entries.map((e) => {
    const t = warp(e.t);
    return { ...e, t, d: warp(e.t + e.d) - t };
  });
}
/** Split one narration line into caption chunks of at most `max` characters: sentences, then clauses, then words. */
export function chunkLine(text, max = 84) {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks = [];
  for (const s of sentences) {
    if (s.length <= max) {
      chunks.push(s);
      continue;
    }
    const words = s.split(/\s+/);
    const n = words.length;
    const need = Math.ceil(s.length / max);
    const target = s.length / need;
    // best[i]: cheapest split of words[0..i).
    const best = Array(n + 1).fill(null);
    best[0] = { cost: 0, prev: -1 };
    for (let i = 1; i <= n; i++) {
      for (let j = i - 1; j >= 0; j--) {
        const piece = words.slice(j, i).join(' ');
        if (piece.length > max) break;
        if (!best[j]) continue;
        const atClause = /[,:;]$/.test(words[i - 1]) || i === n;
        const cost = best[j].cost + 1000 + (atClause ? 0 : 40) + (piece.length - target) ** 2 / 10;
        if (!best[i] || cost < best[i].cost) best[i] = { cost, prev: j };
      }
    }
    const parts = [];
    for (let i = n; i > 0; i = best[i].prev) parts.unshift(words.slice(best[i].prev, i).join(' '));
    chunks.push(...parts);
  }
  // Two short neighbours share a cue, one per line, so captions do not flicker.
  const merged = [];
  let single = false;
  for (const c of chunks) {
    const last = merged.at(-1);
    if (last && single && /[.!?]$/.test(last) && last.length <= max / 2 + 2 && c.length <= max / 2 + 2) {
      merged[merged.length - 1] = `${last} ${c}`;
      single = false;
    } else {
      merged.push(c);
      single = true;
    }
  }
  return merged;
}
/** One caption cue's text as at most 2 lines, balanced, each about `max` characters. */
export function wrapCue(text, max = 42) {
  if (text.length <= max) return [text];
  const words = text.split(' ');
  let bestLines = [text];
  let bestScore = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    // Balanced lines, preferring a break after a sentence or a clause.
    const bonus = /[.!?]$/.test(a) ? 16 : /[,:;]$/.test(a) ? 8 : 0;
    const score = Math.max(a.length, b.length) - bonus + (Math.max(a.length, b.length) > max + 4 ? 100 : 0);
    if (score < bestScore) {
      bestScore = score;
      bestLines = [a, b];
    }
  }
  return bestLines;
}
/**
 * Caption cues from the narration placement: each line `{ start, duration, chunks: [{ text, weight }] }`.
 * A chunk's share of its line is its weight (its own voiced length) over the line's total.
 */
export function captionCues(lines) {
  const cues = [];
  for (const line of lines) {
    const total = line.chunks.reduce((s, c) => s + c.weight, 0);
    let t = line.start;
    for (const c of line.chunks) {
      const d = (c.weight / total) * line.duration;
      cues.push({ start: t, end: t + d, lines: wrapCue(c.text) });
      t += d;
    }
  }
  return cues;
}
const stamp = (ms) => {
  const v = Math.max(0, Math.round(ms));
  const h = Math.floor(v / 3600000);
  const m = Math.floor((v % 3600000) / 60000);
  const s = Math.floor((v % 60000) / 1000);
  const r = v % 1000;
  const p = (x, n = 2) => String(x).padStart(n, '0');
  return `${p(h)}:${p(m)}:${p(s)},${p(r, 3)}`;
};
export function toSrt(cues) {
  return cues.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.lines.join('\n')}\n`).join('\n');
}
