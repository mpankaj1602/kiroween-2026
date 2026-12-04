// The Take (spec 6): drives the demo tour on the live site in headless Chrome, records it through a CDP
// screencast and saves frames and timings to out/take/. Run: node record.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { COPY } from '../src/client/copy.ts';
import { ensureVoice, OUT } from './voice.mjs';
import { loadingCuts, mergeCuts, outTime, placeParts } from './timeline.mjs';
const BASE = (process.env.VIDEO_URL ?? 'https://last-will-exe.lastwill-exe.workers.dev').replace(/\/$/, '');
const MAX_TAKES = Number(process.env.VIDEO_TAKES ?? 3);
/** The rail's status words (`COPY.checkin.stateLabels`), back to their states. */
const STATE_OF_LABEL = Object.fromEntries(Object.entries(COPY.checkin.stateLabels).map(([state, label]) => [label, state]));
const RETAKE_WAIT_MS = 60_000;
const VIEWPORT = { width: 1600, height: 900 };
/** What every screencast frame must be: the viewport at deviceScaleFactor 1.2. */
const CAPTURE = { width: 1920, height: 1080 };
/**
 * The screencast captures the window at its real scale factor, not the emulated one, so Chrome itself runs at 1.2.
 * Chrome keeps the factor as a float32 (1.2 is 1.2000000477), and 1600 x that rounds up to 1921 px; a factor a hair
 * under 1.2 makes the window exactly 1920x1080 while the page still sees devicePixelRatio 1.2.
 */
const CHROME_ARGS = ['--force-device-scale-factor=1.1999999'];
/** A JPEG's pixel size, from its SOF marker. */
function jpegSize(buf) {
  for (let i = 2; i + 9 < buf.length; ) {
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
/** Every click: where it landed, and whether the cursor and its ripple were on screen there. */
const CLICKS = [];
const TAKE_DIR = path.join(OUT, 'take');
const TMP_DIR = path.join(OUT, 'take-tmp');
const LOG_FILE = path.join(OUT, 'takes.log');
/** Every string the app shows while it is busy. A visible one makes that moment a cut. */
const LOADING = [
  COPY.app.loading,
  COPY.demo.seeding,
  COPY.passphrase.working,
  COPY.status.checkingIn,
  COPY.calavera.writing,
  COPY.drill.running,
  COPY.tour.clock.starting,
  COPY.release.opening,
  COPY.release.loading,
];
const AI_FALLBACKS = Object.values(COPY.ai.fallback);
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
class Retake extends Error {}
function log(line) {
  const stamp = new Date().toISOString().slice(11, 19);
  console.log(`[${stamp}] ${line}`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} ${line}\n`);
}
/**
 * Runs in every page before the app: the visible cursor, and the watcher that reports when a loading string is
 * on screen. A text node counts when its element has a real box inside the viewport and is not hidden, so the
 * 1 px screen-reader regions do not count.
 */
function initScript({ loading }) {
  // Only the site's own documents. A tab opened by a link starts as an empty about:blank document, where
  // Playwright's wrapper for __videoLoading already exists but Chrome's binding behind it does not, so a call
  // there threw "this._global[this._globalBindingName] is not a function". The site's document replaces it at once.
  if (window !== window.top || !/^https?:$/.test(location.protocol)) return;
  window.__videoRipples = 0;
  let x = -100;
  let y = -100;
  let cursor = null;
  const place = () => {
    if (cursor) cursor.style.transform = `translate(${x - 2}px, ${y - 1.5}px)`;
  };
  const install = () => {
    if (document.getElementById('__video-cursor')) return;
    const style = document.createElement('style');
    style.textContent = `
#__video-cursor{position:fixed;left:0;top:0;width:22px;height:22px;pointer-events:none;z-index:2147483647;transition:transform 60ms linear;will-change:transform}
#__video-cursor svg{display:block;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.5))}
.__video-ripple{position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:2px solid rgba(242,163,27,.85);background:rgba(242,163,27,.2);pointer-events:none;z-index:2147483646;animation:__video-ripple 450ms ease-out forwards}
@keyframes __video-ripple{from{transform:scale(.18);opacity:.95}to{transform:scale(1);opacity:0}}`;
    document.documentElement.appendChild(style);
    cursor = document.createElement('div');
    cursor.id = '__video-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML =
      '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 1.5 L2 18.6 L6.6 14.4 L9.7 21 L12.7 19.7 L9.8 13.2 L16.1 13.2 Z" fill="#F3E9D7" stroke="#1B1420" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(cursor);
    place();
    // A still page sends no screencast frames. This 2 px corner flips between 1% and 2% black every 100 ms
    // (invisible), so a page that goes still right after a cut still yields a clean frame within 100 ms.
    const beat = document.createElement('div');
    beat.id = '__video-beat';
    beat.setAttribute('aria-hidden', 'true');
    beat.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;background:#000;opacity:0.01;pointer-events:none;z-index:2147483647';
    document.documentElement.appendChild(beat);
    setInterval(() => {
      beat.style.opacity = beat.style.opacity === '0.01' ? '0.02' : '0.01';
    }, 100);
  };
  addEventListener(
    'mousemove',
    (e) => {
      x = e.clientX;
      y = e.clientY;
      place();
    },
    true,
  );
  addEventListener(
    'mousedown',
    (e) => {
      window.__videoRipples++;
      const r = document.createElement('div');
      r.className = '__video-ripple';
      r.style.left = `${e.clientX}px`;
      r.style.top = `${e.clientY}px`;
      document.documentElement.appendChild(r);
      setTimeout(() => r.remove(), 500);
    },
    true,
  );
  let on = null;
  const shown = () => {
    const body = document.body;
    if (!body) return false;
    const all = body.textContent ?? '';
    if (!loading.some((s) => all.includes(s))) return false;
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.nodeValue;
      if (!t || !loading.some((s) => t.includes(s))) continue;
      const el = n.parentElement;
      if (!el || el.closest('#__video-cursor, #__video-beat')) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 2 || b.height < 2) continue;
      if (b.bottom <= 0 || b.top >= innerHeight || b.right <= 0 || b.left >= innerWidth) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      return true;
    }
    return false;
  };
  // The status word in the rail (or the dock, whichever is on screen), reported when it changes, so scene 5's
  // narration can wait for each state.
  let status = null;
  const reportStatus = () => {
    const el = [...document.querySelectorAll('[data-testid="checkin-state"]')].find((x) => {
      const r = x.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const label = el ? (el.textContent ?? '').trim() : null;
    if (label === status) return;
    try {
      const sent = window.__videoStatus?.(label, Date.now());
      if (sent) status = label;
    } catch {
      window.__videoBindingFails = (window.__videoBindingFails ?? 0) + 1;
    }
  };
  let queued = false;
  const check = () => {
    queued = false;
    reportStatus();
    const now = shown();
    if (now !== on) {
      // If the binding ever fails, forget the state, so the next check reports it again.
      try {
        const sent = window.__videoLoading?.(now, Date.now());
        if (!sent) return;
        on = now;
        sent.catch?.(() => {
          on = null;
        });
      } catch {
        window.__videoBindingFails = (window.__videoBindingFails ?? 0) + 1;
        on = null;
      }
    }
  };
  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(check);
    }
  };
  const start = () => {
    install();
    new MutationObserver((records) => {
      if (records.some((r) => r.target.id !== '__video-beat')) queue();
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
    setInterval(check, 100);
    check();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
/** One Take: frames, cuts, loading intervals, the pages' recording spans and the scene marks. */
class Take {
  constructor(n, dir) {
    this.n = n;
    this.dir = dir;
    this.framesDir = path.join(dir, 'frames');
    fs.mkdirSync(this.framesDir, { recursive: true });
    this.frames = [];
    this.writes = [];
    this.loading = [];
    this.spans = [];
    this.cuts = [];
    this.scenes = [];
    this.pages = new Map();
    this.active = null;
    this.frameSize = null;
    this.badFrames = [];
    this.statusSeen = {};
    this.T0 = null;
    this.notes = {};
  }
  pageIndex(page) {
    if (!this.pages.has(page)) this.pages.set(page, this.pages.size);
    return this.pages.get(page);
  }
  /** The first Wall_Time the owner tab's status word showed each state. */
  onStatus(page, label, t) {
    if (this.pageIndex(page) !== 0) return;
    const state = STATE_OF_LABEL[label];
    if (state && this.statusSeen[state] === undefined) {
      this.statusSeen[state] = t;
      if (this.T0 !== null) log(`take ${this.n}: status "${label}" at ${(this.out(t) / 1000).toFixed(2)} s`);
    }
  }
  onLoading(page, on, t) {
    const p = this.pageIndex(page);
    const open = this.loading.find((l) => l.page === p && l.e === null);
    if (on && !open) this.loading.push({ page: p, s: t, e: null });
    if (!on && open) open.e = t;
  }
  isLoading(page) {
    const p = this.pageIndex(page);
    return this.loading.some((l) => l.page === p && l.e === null);
  }
  allCuts(now = Date.now()) {
    return mergeCuts([...this.cuts.map((c) => ({ ...c, b: c.b ?? now })), ...loadingCuts(this.loading, this.spans, now)]);
  }
  /** Output_Time now (or at `t`), in ms. */
  out(t = Date.now()) {
    return outTime(t, this.T0, this.allCuts(t));
  }
  /** Record `page` from now on: stop the previous screencast, start this one. */
  async attach(page) {
    const now = Date.now();
    if (this.active) {
      this.active.stopped = true;
      this.spans.at(-1).to = now;
      await this.active.cdp.send('Page.stopScreencast').catch(() => {});
      await this.active.cdp.detach().catch(() => {});
    }
    const cdp = await page.context().newCDPSession(page);
    // Without this, a tab brought back to the front is captured at its window's content size (1600x813: the
    // window is 1600x900 including 87 px of headless browser chrome), with the page shrunk into it.
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      deviceScaleFactor: 1.2,
      mobile: false,
      screenWidth: VIEWPORT.width,
      screenHeight: VIEWPORT.height,
    });
    const rec = { page, cdp, stopped: false, idx: this.pageIndex(page) };
    const from = Date.now();
    this.spans.push({ page: rec.idx, from, to: null });
    cdp.on('Page.screencastFrame', (f) => {
      cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
      if (rec.stopped) return;
      // The first frame after a start repeats the last swap, with its old timestamp.
      const ts = Math.max(f.metadata.timestamp * 1000, from);
      const file = `${String(this.frames.length + 1).padStart(6, '0')}.jpg`;
      this.frames.push({ file, ts, page: rec.idx });
      const data = Buffer.from(f.data, 'base64');
      const size = jpegSize(data);
      this.frameSize ??= size;
      if (!size || size.w !== CAPTURE.width || size.h !== CAPTURE.height) this.badFrames.push(`${file} ${size ? `${size.w}x${size.h}` : 'unreadable'}`);
      this.writes.push(fs.promises.writeFile(path.join(this.framesDir, file), data));
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
    this.active = rec;
    return from;
  }
  async stop() {
    const now = Date.now();
    if (this.active) {
      this.active.stopped = true;
      this.spans.at(-1).to = now;
      await this.active.cdp.send('Page.stopScreencast').catch(() => {});
    }
    await Promise.all(this.writes);
    for (const l of this.loading) l.e ??= now;
    for (const c of this.cuts) c.b ??= now;
  }
  cutStart(kind) {
    const c = { a: Date.now(), b: null, kind };
    this.cuts.push(c);
    return c;
  }
  cutEnd(c) {
    c.b = Date.now();
  }
  /** Wait until `ms` of Output_Time have passed since `fromOut`. Loading on screen does not count. */
  async holdOut(fromOut, ms) {
    for (;;) {
      const left = ms - (this.out() - fromOut);
      if (left <= 0) return;
      await sleep(Math.min(100, left));
    }
  }
  async hold(ms) {
    await this.holdOut(this.out(), ms);
  }
  sceneStart(n) {
    const prev = this.scenes.at(-1);
    const start = prev?.end ?? Date.now();
    const s = { n, start, startOut: this.out(start), end: null };
    this.scenes.push(s);
    log(`take ${this.n}: scene ${n} starts at ${(s.startOut / 1000).toFixed(2)} s`);
    return s;
  }
  /** A scene lasts as long as its action or its narration, whichever is longer, plus 0.4 s. */
  async sceneEnd(s, narrationMs) {
    s.action = this.out() - s.startOut;
    s.narration = narrationMs;
    await this.holdOut(s.startOut, Math.max(s.action, narrationMs) + 400);
    s.end = Date.now();
    log(`take ${this.n}: scene ${s.n} action ${(s.action / 1000).toFixed(2)} s, narration ${(narrationMs / 1000).toFixed(2)} s, ends at ${(this.out(s.end) / 1000).toFixed(2)} s`);
  }
  async waitNoLoading(page, timeout = 60_000) {
    const until = Date.now() + timeout;
    // Give the watcher one check after the last change.
    await sleep(150);
    while (this.isLoading(page)) {
      if (Date.now() > until) throw new Error('loading text stayed on screen');
      await sleep(50);
    }
  }
}
const visible = (page, selector) => page.locator(selector).filter({ visible: true }).first();
const bubble = (page, beat) => page.locator(`[data-testid="tour-bubble"][data-beat="${beat}"]`).filter({ visible: true });
/**
 * The element's box to click: its largest client rect, so a link that wraps onto two lines is pressed on its
 * text rather than in the gap its bounding box spans.
 */
async function clickBox(locator) {
  return locator
    .evaluate((el) => {
      const rects = [...el.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
      if (!rects.length) return null;
      const r = rects.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    })
    .catch(() => null);
}
/** The element's box once it has stopped moving for 300 ms (the hole glides, the overlay scrolls). */
async function stableBox(locator, timeout = 6000) {
  const until = Date.now() + timeout;
  let last = await clickBox(locator);
  let since = Date.now();
  while (Date.now() < until) {
    await sleep(100);
    const b = await clickBox(locator);
    const moved = !b || !last || Math.abs(b.x - last.x) > 0.5 || Math.abs(b.y - last.y) > 0.5 || Math.abs(b.width - last.width) > 0.5 || Math.abs(b.height - last.height) > 0.5;
    if (moved) {
      last = b;
      since = Date.now();
    } else if (Date.now() - since >= 300) return b;
  }
  return last;
}
/** Move the cursor to the element's centre in 25 steps, then press with real mouse events. */
async function click(page, locator, pressMs = 140) {
  await locator.waitFor({ state: 'visible', timeout: 30_000 });
  const box = await stableBox(locator);
  if (!box) throw new Error('click target has no box');
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy, { steps: 25 });
  const again = await clickBox(locator);
  let at = { x: cx, y: cy };
  if (again && (Math.abs(again.x + again.width / 2 - cx) > 2 || Math.abs(again.y + again.height / 2 - cy) > 2)) {
    at = { x: again.x + again.width / 2, y: again.y + again.height / 2 };
    await page.mouse.move(at.x, at.y, { steps: 6 });
  }
  await sleep(120);
  const before = await page.evaluate(() => window.__videoRipples);
  await page.mouse.down();
  // The cursor's tip must be at the press, and the press must have drawn its ripple, on whichever tab this is.
  const seen = await page.evaluate(() => {
    const c = document.getElementById('__video-cursor');
    const r = c?.getBoundingClientRect();
    return { ripples: window.__videoRipples, rippleOnScreen: !!document.querySelector('.__video-ripple'), tip: r ? { x: r.left + 2, y: r.top + 1.5 } : null };
  });
  await sleep(pressMs);
  await page.mouse.up();
  const ok = !!seen.tip && Math.abs(seen.tip.x - at.x) < 2 && Math.abs(seen.tip.y - at.y) < 2 && seen.ripples === before + 1 && seen.rippleOnScreen;
  CLICKS.push({ path: new URL(page.url()).pathname, at, tip: seen.tip, ripple: seen.rippleOnScreen, ok });
  if (!ok) throw new Error(`the cursor or its ripple did not show for a click on ${new URL(page.url()).pathname}: ${JSON.stringify(seen)} at ${JSON.stringify(at)}`);
  return at;
}
/**
 * What the check-in's calavera turned out to be: 'ai'; 'fallback' (the AI was asked and failed: a retake);
 * 'template' (a template with no AI request at all, which is what the app does while the vault is locked:
 * `useCalavera` only asks the AI with the vault key in memory, and the tour checks in before Unlock); or 'timeout'.
 */
async function waitCalavera(page, writing, timeout = 40_000) {
  const until = Date.now() + timeout;
  let templateSince = null;
  while (Date.now() < until) {
    const state = await page.evaluate(
      ({ fallbacks, writing }) => {
        const cards = [...document.querySelectorAll('[data-testid="calavera"]')].filter((el) => el.getBoundingClientRect().height > 0);
        if (cards.some((el) => el.getAttribute('data-source') === 'ai')) return 'ai';
        if (cards.some((el) => fallbacks.some((f) => (el.textContent ?? '').includes(f)))) return 'fallback';
        if (cards.some((el) => el.getAttribute('data-source') === 'template' && !(el.textContent ?? '').includes(writing))) return 'template';
        return null;
      },
      { fallbacks: AI_FALLBACKS, writing },
    );
    if (state === 'template') {
      // A template stays a template only if no AI request follows it: give it 2 s to show "writing".
      templateSince ??= Date.now();
      if (Date.now() - templateSince >= 2000) return 'template';
    } else if (state) return state;
    else templateSince = null;
    await sleep(150);
  }
  return 'timeout';
}
async function runTake(n, voice, dir) {
  // Scenes with one part: its length. Scene 5's parts wait for the status, so its length is known only at its end.
  const narr = Object.fromEntries(voice.lines.map((l) => [l.scene, l.parts.length === 1 ? l.parts[0].duration : null]));
  const parts5 = voice.lines.find((l) => l.scene === 5).parts;
  const finalTake = n === MAX_TAKES;
  const take = new Take(n, dir);
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: CHROME_ARGS });
  CLICKS.length = 0;
  let page = null;
  try {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1.2 });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
    await context.exposeBinding('__videoLoading', ({ page: p }, on, t) => take.onLoading(p, on, t));
    await context.exposeBinding('__videoStatus', ({ page: p }, label, t) => take.onStatus(p, label, t));
    await context.addInitScript(initScript, { loading: LOADING });
    // Every tab's errors from its first document on, the keeper tab's about:blank included.
    take.notes.pageErrors = [];
    context.on('page', (p) => {
      const who = take.pageIndex(p) === 0 ? 'owner' : 'keeper';
      p.on('pageerror', (e) => {
        take.notes.pageErrors.push(`${who}: ${e.message}`);
        log(`take ${n}: ${who} page error: ${e.message}`);
      });
    });
    page = await context.newPage();
    take.pageIndex(page);
    // Signed out: a new context has no session.
    await page.goto(`${BASE}/signin`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: COPY.signIn.heading }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(1130, 700);
    await sleep(500);
    take.T0 = await take.attach(page);
    // Scene 1, Situation: the sign-in page, then "Try the demo"; the seeding is cut.
    let s = take.sceneStart(1);
    await take.holdOut(s.startOut, 2000);
    await click(page, page.getByRole('button', { name: COPY.signIn.tryDemo }));
    const seeding = take.cutStart('seeding');
    await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 60_000 });
    await bubble(page, 'welcome').waitFor({ timeout: 30_000 });
    await take.waitNoLoading(page);
    await sleep(250);
    take.cutEnd(seeding);
    await take.sceneEnd(s, narr[1]);
    // Scene 2, Task: the welcome card, "Start the tour", the step 1 spotlight on Check in now.
    s = take.sceneStart(2);
    await take.holdOut(s.startOut, 900);
    await click(page, bubble(page, 'welcome').getByRole('button', { name: COPY.tour.welcome.start }));
    await bubble(page, 'checkin').waitFor();
    await page.locator('[data-testid="tour-ring"][data-for="checkin"]').waitFor();
    await take.sceneEnd(s, narr[2]);
    // Scene 3: Check in now, then the calavera. The check-in and the AI wait are loading cuts.
    s = take.sceneStart(3);
    await click(page, visible(page, '[data-tour="checkin"]'));
    const cal = await waitCalavera(page, COPY.calavera.writing);
    if (cal === 'fallback' || cal === 'timeout') throw new Retake(`the calavera stayed a template (${cal})`);
    take.notes.calaveraSource = cal;
    // The narration says "written by AI": a template calavera is a retake, except on the last take, which is kept.
    if (cal === 'template' && !finalTake) throw new Retake('the calavera is a template, and the narration says "written by AI"');
    if (cal === 'template') log(`take ${n}: the calavera is a template on the last take (${MAX_TAKES}), so this take is kept`);
    await bubble(page, 'reward').waitFor();
    await take.waitNoLoading(page);
    take.notes.calavera = await visible(page, '[data-testid="calavera"] blockquote').innerText();
    await take.hold(4500);
    await take.sceneEnd(s, narr[3]);
    // Scene 4: "Next: rehearse your death", Unlock, "Rehearse my death" (the wait is cut), the gaps.
    s = take.sceneStart(4);
    await click(page, bubble(page, 'reward').getByRole('button', { name: COPY.tour.reward.next }));
    await page.waitForURL(/\/vault\/drill/);
    await bubble(page, 'unlock').waitFor({ timeout: 20_000 });
    await take.waitNoLoading(page);
    await click(page, visible(page, '[data-tour="unlock"] button[type="submit"]'));
    await bubble(page, 'rehearse').waitFor({ timeout: 30_000 });
    await take.waitNoLoading(page);
    await click(page, visible(page, '[data-tour="rehearse"]'));
    await page.getByTestId('drill-result').waitFor({ timeout: 90_000 });
    const report = await page.getByTestId('drill-result').innerText();
    if (!report.includes(COPY.drill.aiMade)) throw new Retake('the drill report was the rule-based fallback');
    take.notes.gaps = await page.locator('[data-testid="drill-gaps"] li p').allInnerTexts();
    await bubble(page, 'gaps').waitFor();
    await take.waitNoLoading(page);
    await take.sceneEnd(s, narr[4]);
    // Scene 5: "Next: stop checking in", the bubble's "Start the clock", the days run live until Released.
    s = take.sceneStart(5);
    await click(page, bubble(page, 'gaps').getByRole('button', { name: COPY.tour.gaps.next }));
    await page.waitForURL((u) => new URL(u).pathname === '/');
    await bubble(page, 'clock').waitFor({ timeout: 20_000 });
    await click(page, bubble(page, 'clock').getByRole('button', { name: COPY.tour.clock.start }));
    await bubble(page, 'watch').waitFor({ timeout: 20_000 });
    const clockAt = take.out();
    await bubble(page, 'released').waitFor({ timeout: 90_000 });
    take.notes.clockRunMs = take.out() - clockAt;
    take.notes.released = await bubble(page, 'released').innerText();
    await take.waitNoLoading(page);
    await take.hold(1500);
    // Each part of line 5 plays when the rail first shows its state; the scene ends 0.4 s after the later of its
    // action and its last part.
    const missing = ['OVERDUE', 'FINAL_REMINDER', 'GRACE', 'RELEASED'].filter((st) => take.statusSeen[st] === undefined);
    if (missing.length) throw new Error(`the rail never showed ${missing.join(', ')}`);
    const moments = { start: s.startOut, ...Object.fromEntries(Object.entries(take.statusSeen).map(([st, t]) => [st, take.out(t)])) };
    const placed5 = placeParts(parts5, moments);
    await take.sceneEnd(s, placed5.at(-1).end - s.startOut);
    // Scene 6: the outbox, two shares copied, the keeper's tab, the candles, the vault, back to the done card.
    s = take.sceneStart(6);
    await click(page, visible(page, '[data-tour="latest"]'));
    await page.waitForURL(/\/outbox/);
    await bubble(page, 'shares').waitFor({ timeout: 30_000 });
    const rows = page.getByTestId('outbox-share');
    await rows.nth(1).waitFor();
    const shares = [];
    for (const i of [0, 1]) {
      await click(page, rows.nth(i).locator('[data-copy-share]'));
      await rows.nth(i).getByText(COPY.outbox.shareCopied).waitFor();
      shares.push(await page.evaluate(() => navigator.clipboard.readText()));
      await take.hold(500);
    }
    // The second copy usually moves the tour on by itself (spec 5 Requirement 8.3): press Next only if it did not.
    await sleep(400);
    take.notes.pressedNext = false;
    if (await bubble(page, 'shares').isVisible()) {
      await click(page, bubble(page, 'shares').getByRole('button', { name: COPY.tour.shares.next, exact: true }));
      take.notes.pressedNext = true;
    }
    await bubble(page, 'keeper').waitFor({ timeout: 30_000 });
    const link = visible(page, '[data-tour="keeper-link"]');
    const opened = page.context().waitForEvent('page', { timeout: 30_000 });
    const at = await click(page, link);
    const keeper = await opened;
    take.pageIndex(keeper);
    await keeper.bringToFront();
    // The new tab starts as a blank dark page while the portal loads: cut until its share fields are on screen.
    const portalLoad = take.cutStart('portal');
    await take.attach(keeper);
    await keeper.waitForLoadState('domcontentloaded');
    await keeper.mouse.move(at.x, at.y);
    const field = (i) => keeper.getByLabel(COPY.release.shareFieldLabel(i + 1));
    await field(0).waitFor({ timeout: 30_000 });
    await keeper.evaluate(() => document.fonts.ready);
    await take.waitNoLoading(keeper);
    await sleep(250);
    take.cutEnd(portalLoad);
    await take.hold(600);
    // One clipboard: each share that "Copy share" copied goes back on it just before its paste.
    take.notes.pasted = true;
    for (const [i, share] of shares.entries()) {
      await click(keeper, field(i));
      await keeper.evaluate((v) => navigator.clipboard.writeText(v), share);
      await keeper.keyboard.press('ControlOrMeta+V');
      await sleep(150);
      if ((await field(i).inputValue()).trim() !== share.trim()) {
        take.notes.pasted = false;
        break;
      }
      await take.hold(500);
    }
    if (!take.notes.pasted) {
      for (const i of [0, 1]) await field(i).fill('');
      await click(keeper, keeper.getByRole('button', { name: COPY.release.fillDemoShares }));
    }
    await keeper.locator('[data-testid="memorial-candle"][data-lit="true"]').nth(1).waitFor();
    await take.hold(1500);
    await click(keeper, keeper.getByRole('button', { name: COPY.release.unlock }));
    await keeper.getByTestId('released-entry').first().waitFor({ timeout: 30_000 });
    await take.waitNoLoading(keeper);
    take.notes.entries = await keeper.getByTestId('released-entry').count();
    await take.hold(2000);
    // Back to the first tab: the portal finished the tour there.
    const back = take.cutStart('tab');
    await page.bringToFront();
    await take.attach(page);
    await bubble(page, 'done').waitFor({ timeout: 20_000 });
    await take.waitNoLoading(page);
    await sleep(250);
    take.cutEnd(back);
    await take.hold(1500);
    await take.sceneEnd(s, narr[6]);
    take.end = s.end;
    await take.stop();
    take.notes.bindingFails = { owner: await page.evaluate(() => window.__videoBindingFails ?? 0), keeper: await keeper.evaluate(() => window.__videoBindingFails ?? 0) };
    take.notes.clicks = {
      owner: CLICKS.filter((c) => c.path !== '/release').length,
      keeper: CLICKS.filter((c) => c.path === '/release').length,
      allShown: CLICKS.every((c) => c.ok),
    };
    take.notes.devicePixelRatio = await keeper.evaluate(() => devicePixelRatio);
    if (take.badFrames.length) throw new Error(`${take.badFrames.length} frames were not ${CAPTURE.width}x${CAPTURE.height}: ${take.badFrames.slice(0, 3).join(', ')}`);
    return take;
  } catch (e) {
    if (page) await page.screenshot({ path: path.join(OUT, `take-${n}-failed.png`) }).catch(() => {});
    await take.stop().catch(() => {});
    throw e;
  } finally {
    await browser.close();
  }
}
function save(take, voice, retakes) {
  const timings = {
    url: BASE,
    take: take.n,
    voice: voice.voice,
    viewport: VIEWPORT,
    deviceScaleFactor: 1.2,
    frameSize: take.frameSize,
    T0: take.T0,
    end: take.end,
    scenes: take.scenes.map(({ n, start, end, action, narration }) => ({ n, start, end, action, narration })),
    cuts: take.cuts,
    loading: take.loading,
    spans: take.spans,
    frames: take.frames,
    voiceHash: voice.hash,
    statusSeen: take.statusSeen,
    notes: take.notes,
    retakes,
  };
  fs.writeFileSync(path.join(take.dir, 'timings.json'), JSON.stringify(timings, null, 1));
}
async function main() {
  const voice = ensureVoice({ log });
  log(`voice: ${voice.voice}; recording ${BASE}`);
  const retakes = [];
  for (let n = 1; n <= MAX_TAKES; n++) {
    if (n > 1) {
      log(`waiting 60 s before take ${n}, for the AI provider's tokens-per-minute limit`);
      await sleep(RETAKE_WAIT_MS);
    }
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
    try {
      const take = await runTake(n, voice, TMP_DIR);
      save(take, voice, retakes);
      fs.rmSync(TAKE_DIR, { recursive: true, force: true });
      fs.renameSync(TMP_DIR, TAKE_DIR);
      log(`take ${n} kept: ${take.frames.length} frames, ${(take.out(take.end) / 1000).toFixed(2)} s after cuts; frame size ${take.frameSize.w}x${take.frameSize.h}`);
      return;
    } catch (e) {
      const reason = e instanceof Retake ? e.message : `error: ${e.message.split('\n')[0]}`;
      retakes.push({ take: n, reason });
      log(`take ${n} dropped: ${reason}`);
    }
  }
  throw new Error(`No usable take in ${MAX_TAKES} tries. See ${LOG_FILE}.`);
}
await main();
