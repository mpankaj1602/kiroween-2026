// The video cards (spec 6): the "Built with Kiro" card generated from the repo's real files, and the screencast
// that records a card at 1920x1080. `node cards.mjs` writes slides/kiro.html and a still of each card to out/.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
export const SLIDES = path.join(HERE, 'slides');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Checkbox lines in a tasks.md, sub-tasks included. Optional tasks (`- [ ]*`) were never required and are left out. */
export function taskCounts(md) {
  let done = 0;
  let total = 0;
  for (const m of md.matchAll(/^\s*- \[([ xX])\](\*?)/gm)) {
    if (m[2] === '*') continue;
    total++;
    if (m[1] !== ' ') done++;
  }
  return { done, total };
}
function firstCommitted(rel) {
  try {
    const out = execFileSync('git', ['log', '--diff-filter=A', '--format=%ct', '--', rel], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
    return out.length ? Number(out.at(-1)) : Infinity;
  } catch {
    return Infinity;
  }
}
/** Everything the Kiro card shows, read from the repo now. */
export function kiroFacts() {
  const specsDir = path.join(ROOT, '.kiro/specs');
  const specs = fs
    .readdirSync(specsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(specsDir, d.name, 'tasks.md')))
    .map((d) => ({
      name: d.name,
      ...taskCounts(fs.readFileSync(path.join(specsDir, d.name, 'tasks.md'), 'utf8')),
      since: firstCommitted(`.kiro/specs/${d.name}/requirements.md`),
    }))
    .sort((a, b) => a.since - b.since || a.name.localeCompare(b.name));
  const steering = fs.readdirSync(path.join(ROOT, '.kiro/steering')).filter((f) => f.endsWith('.md')).sort();
  const hooks = fs
    .readdirSync(path.join(ROOT, '.kiro/hooks'))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => JSON.parse(fs.readFileSync(path.join(ROOT, '.kiro/hooks', f), 'utf8')).hooks?.map((h) => h.name) ?? []);
  let mcp = 0;
  try {
    mcp = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, '.kiro/settings/mcp.json'), 'utf8')).mcpServers ?? {}).length;
  } catch {
    /* no MCP config */
  }
  const report = path.join(os.tmpdir(), `lw-vitest-${process.pid}.json`);
  try {
    execFileSync('npx', ['vitest', 'run', '--reporter=json', `--outputFile=${report}`], { cwd: ROOT, stdio: 'ignore' });
  } catch {
    /* a failing suite still writes its report */
  }
  const v = JSON.parse(fs.readFileSync(report, 'utf8'));
  fs.rmSync(report, { force: true });
  const journal = fs
    .readFileSync(path.join(ROOT, 'docs/kiro-journal.md'), 'utf8')
    .split('\n')
    .filter((l) => /^\d{4}-\d{2}-\d{2} \| /.test(l)).length;
  return { specs, steering, hooks, mcp, tests: { total: v.numTotalTests, passed: v.numPassedTests }, journal };
}
/** Seconds into a narration line at which `word` is said, by character position. */
function at(text, word, durationMs) {
  const i = text.indexOf(word);
  return i < 0 ? 0 : ((i / text.length) * durationMs) / 1000;
}
/** Write slides/kiro.html. The groups fade in as narration line 7 reaches them. */
export function writeKiroCard(facts, line7) {
  const { text, duration } = line7;
  const delay = {
    specs: 0.2,
    steering: at(text, 'steering', duration),
    hooks: at(text, 'a hook', duration),
    mcp: at(text, 'docs over MCP', duration),
    numbers: at(text, 'Kiro even', duration),
  };
  const testsLine = facts.tests.passed === facts.tests.total ? `${facts.tests.total} tests passing` : `${facts.tests.passed} of ${facts.tests.total} tests passing`;
  const specRows = facts.specs
    .map((s) => `<li><span class="name">${esc(s.name)}</span><span class="count">${s.done} of ${s.total} tasks done</span></li>`)
    .join('\n          ');
  const html = `<!doctype html>
<!-- Written by video/cards.mjs from .kiro/, the vitest suite and docs/kiro-journal.md. Do not edit: run node build.mjs. -->
<html lang="en-GB">
  <head>
    <meta charset="utf-8" />
    <title>Built with Kiro</title>
    <link rel="stylesheet" href="card.css" />
    <style>
      main { position: absolute; inset: 54px 0 0 0; padding: 70px 120px 0; }
      h1 { margin: 0; font-size: 84px; font-weight: 620; line-height: 1; }
      .cols { margin-top: 64px; display: grid; grid-template-columns: 640px 480px 1fr; gap: 0 64px; }
      ul { margin: 18px 0 0; padding: 0; list-style: none; }
      li { padding: 13px 0; border-top: 1px solid var(--line); font-size: 30px; line-height: 1.3; }
      .specs li { display: flex; justify-content: space-between; align-items: baseline; gap: 24px; }
      .name { font-weight: 700; }
      .count { color: var(--teal); font-size: 26px; white-space: nowrap; }
      .group + .group { margin-top: 44px; }
      .big { margin: 18px 0 0; font-size: 34px; line-height: 1.3; }
      .num { display: block; font-family: 'Fraunces Variable', Georgia, serif; font-variation-settings: 'SOFT' 100; font-size: 96px; font-weight: 620; line-height: 1; color: var(--teal); }
      .unit { font-size: 30px; color: var(--muted); }
    </style>
  </head>
  <body>
    <div class="strip"></div>
    <main>
      <h1 class="display">Built with Kiro</h1>
      <div class="cols">
        <section class="group specs reveal" style="animation-delay: ${delay.specs.toFixed(2)}s">
          <p class="eyebrow">Specs: requirements, design, tasks</p>
          <ul>
          ${specRows}
          </ul>
        </section>
        <div>
          <section class="group reveal" style="animation-delay: ${delay.steering.toFixed(2)}s">
            <p class="eyebrow">Steering</p>
            <ul>
              ${facts.steering.map((f) => `<li>${esc(f)}</li>`).join('\n              ')}
            </ul>
          </section>
          <section class="group reveal" style="animation-delay: ${delay.hooks.toFixed(2)}s">
            <p class="eyebrow">Hooks</p>
            <ul>
              ${facts.hooks.map((h) => `<li>${esc(h)}</li>`).join('\n              ')}
            </ul>
          </section>
        </div>
        <div>
          ${
            facts.mcp > 0
              ? `<section class="group reveal" style="animation-delay: ${delay.mcp.toFixed(2)}s">
            <p class="eyebrow">MCP</p>
            <p class="big">Platform docs over MCP</p>
          </section>`
              : ''
          }
          <section class="group reveal" style="animation-delay: ${delay.numbers.toFixed(2)}s">
            <p class="eyebrow">Tests</p>
            <p class="big"><span class="num">${facts.tests.total}</span><span class="unit">${esc(testsLine.replace(/^\d+ /, ''))}</span></p>
          </section>
          <section class="group reveal" style="animation-delay: ${(delay.numbers + 0.4).toFixed(2)}s">
            <p class="eyebrow">Journal</p>
            <p class="big"><span class="num">${facts.journal}</span><span class="unit">entries, one per task</span></p>
          </section>
        </div>
      </div>
    </main>
    <script src="papel.js"></script>
  </body>
</html>
`;
  fs.writeFileSync(path.join(SLIDES, 'kiro.html'), html);
  return path.join(SLIDES, 'kiro.html');
}
/**
 * Record a card through the screencast at 1920x1080 for `durationMs`: `{ frames: [{ file, ts }], T0, end, size }`.
 * The card's reveals start (`body.go`) once the screencast runs, so the first frame is the card before them.
 */
export async function recordCard(htmlFile, durationMs, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(htmlFile).href);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const cdp = await page.context().newCDPSession(page);
    // As in record.mjs: without this the capture can be the window's content size, not the viewport.
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false, screenWidth: 1920, screenHeight: 1080 });
    const frames = [];
    const writes = [];
    let size = null;
    const T0 = Date.now();
    cdp.on('Page.screencastFrame', (f) => {
      cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
      const file = `${String(frames.length + 1).padStart(6, '0')}.jpg`;
      frames.push({ file, ts: Math.max(f.metadata.timestamp * 1000, T0) });
      if (f.metadata.deviceWidth !== 1920 || f.metadata.deviceHeight !== 1080) size = { w: f.metadata.deviceWidth, h: f.metadata.deviceHeight, bad: true };
      size ??= { w: f.metadata.deviceWidth, h: f.metadata.deviceHeight };
      writes.push(fs.promises.writeFile(path.join(dir, file), Buffer.from(f.data, 'base64')));
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
    await page.waitForTimeout(80);
    await page.evaluate(() => document.body.classList.add('go'));
    await page.waitForTimeout(durationMs);
    const end = Date.now();
    await cdp.send('Page.stopScreencast');
    await Promise.all(writes);
    // A still card may send a single frame; make sure the last state is on disk.
    if (!frames.length) throw new Error(`no screencast frames for ${htmlFile}`);
    if (size.bad) throw new Error(`${htmlFile} was captured at ${size.w}x${size.h}, not 1920x1080`);
    return { frames, T0, end, size };
  } finally {
    await browser.close();
  }
}
/** A still of a card with every reveal finished, for review. */
export async function stillCard(htmlFile, png) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(htmlFile).href);
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: '.reveal{opacity:1!important;transform:none!important;animation:none!important}' });
    await page.screenshot({ path: png });
  } finally {
    await browser.close();
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { ensureVoice, OUT } = await import('./voice.mjs');
  const voice = ensureVoice();
  const facts = kiroFacts();
  console.log(JSON.stringify(facts, null, 1));
  const kiro = writeKiroCard(facts, voice.lines.find((l) => l.scene === 7));
  fs.mkdirSync(OUT, { recursive: true });
  await stillCard(kiro, path.join(OUT, 'kiro-card.png'));
  await stillCard(path.join(SLIDES, 'end.html'), path.join(OUT, 'end-card.png'));
  console.log(`Wrote ${kiro}, out/kiro-card.png and out/end-card.png`);
}
