/**
 * The film of the way from the first time to every day, in layout b: node scripts/film-me.mjs <page> <out.mp4>
 * Time goes by steps: 30 pictures for each second whatever the computer does. Four run beside each other, each plays all of it and
 * draws a quarter of the pictures.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { chromium } from './lib.mjs';
const [at, out] = process.argv.slice(2);
const FPS = 30, DT = 1000 / FPS, PARTS = 4;
/** So many pictures the way below has. It says so itself when that is another number now. */
const TOTAL = Number(process.env.TOTAL ?? 1224);
const dir = mkdtempSync('/tmp/me-film-');

async function play(part) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--disable-gpu'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(String(e).slice(0, 200)));
  await page.clock.install({ time: new Date('2026-12-29T09:12:00') });
  await page.goto(`${at}?mock=me&layout=b&scene=1&bare&slow`);
  for (let i = 0; i < 200 && !(await page.evaluate(() => Boolean(window.mock && window.browser?.plane.settled()))); i++) { await page.clock.runFor(50); await new Promise((r) => setTimeout(r, 25)); }
  // From here on time stands still, but for the steps below: or it goes on by itself between two pictures.
  await page.clock.pauseAt(new Date('2026-12-29T09:14:00'));
  await page.clock.runFor(1500);
  await page.evaluate(() => {
    const p = document.createElement('div');
    p.id = 'film-hand';
    p.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2v21l5.600-5 3.700 8.400 3.900-1.700-3.700-8.200H20Z" fill="#fff" stroke="#10122e" stroke-width="1.800" stroke-linejoin="round"/></svg><i></i>';
    p.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;pointer-events:none';
    p.querySelector('i').style.cssText = 'position:absolute;left:-15px;top:-15px;width:36px;height:36px;border-radius:50%;border:3px solid #7bf0b2;opacity:0';
    const c = document.createElement('div');
    c.id = 'film-say';
    c.style.cssText = 'position:fixed;left:50%;top:850px;translate:-50% 0;z-index:99998;pointer-events:none;padding:9px 20px;border-radius:99px;background:#f4f5ff;color:#10122e;font-weight:650;font-size:17px;white-space:nowrap;opacity:0;box-shadow:0 8px 30px rgb(0 0 0/.35)';
    // The pop-up layer of the page's own dialogs is not used on this way, so the body is high enough.
    document.body.append(c, p);
    const seen = new WeakMap();
    window.filmStep = (dt, hand, say, ring) => {
      for (const a of document.getAnimations()) {
        if (!seen.has(a)) { a.pause(); seen.set(a, 0); a.currentTime = 0; continue; }
        const t = seen.get(a) + dt;
        seen.set(a, t);
        const end = a.effect.getComputedTiming().endTime;
        if (t >= end) a.finish(); else a.currentTime = t;
      }
      p.style.transform = `translate(${hand[0]}px, ${hand[1]}px)`;
      const i = p.querySelector('i');
      i.style.opacity = ring > 0 ? String(ring) : '0';
      i.style.transform = `scale(${1.5 - ring * 0.9})`;
      if (say[0]) c.textContent = say[0], c.style.top = `${say[2]}px`;
      c.style.opacity = String(say[1]);
    };
  });
  let n = 0, hand = [980, 520], ring = 0, words = '', shown = 0, next = '', high = 850, low = 850;
  const frame = async () => {
    await page.clock.runFor(DT);
    if (next !== words) { shown = Math.max(0, shown - 0.14); if (!shown) words = next, high = low; } else if (words) shown = Math.min(1, shown + 0.1);
    ring = Math.max(0, ring - 0.06);
    await page.evaluate(([dt, h, s, r]) => window.filmStep(dt, h, s, r), [DT, hand, [words, shown, high], ring]);
    if (Math.min(PARTS - 1, Math.floor((n * PARTS) / TOTAL)) === part) await page.screenshot({ path: `${dir}/${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 95 });
    n++;
  };
  const rest = async (s) => { for (let i = 0; i < Math.round(s * FPS); i++) await frame(); };
  const go = async (x, y, s = 1) => {
    const [a, b] = hand;
    const steps = Math.round(s * FPS);
    for (let i = 1; i <= steps; i++) { const t = i / steps; const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; hand = [a + (x - a) * e, b + (y - b) * e + Math.sin(Math.PI * t) * -18]; await page.mouse.move(...hand); await frame(); }
  };
  const spot = async (l) => { const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const press = async () => { ring = 1; await page.mouse.down(); await rest(0.07); await page.mouse.up(); };
  /** Where nothing is written: at the very bottom while the harbour is high, then above it. */
  const say = (t, y = 850) => { next = t; low = y; };
  const button = (name) => page.getByRole('button', { name, exact: true });
/** So long it takes, and then it has to be so. */
  const until = async (s, f) => { await rest(s); if (!(await page.evaluate(f))) throw new Error(`not so after ${s} s: ${f}`); };

  const way = [
    async () => { say('The first time. I am not here yet.'); await rest(3.2); },
    async () => { await go(...(await spot(button('I have one'))), 1.1); await rest(0.3); await press(); },
    async () => { say('Signing in is a window of coasys.id.'); await rest(2.5); await go(...(await spot(button('Yes, it is me'))), 0.9); await rest(0.3); await press(); },
    async () => { say('Signed in. Here I am, and my nodes beside me.'); await rest(3.2); },
    async () => { say('Each one says whether I can connect to it, and why not.'); await go(790, 790, 1.1); await rest(1.3); await go(1030, 800, 0.8); await rest(1.5); },
    async () => { await go(...(await spot(page.locator('.me-node[data-n=host] .pill'))), 1.1); say(''); await rest(0.5); await press(); },
    async () => { await rest(0.6); say('The line lights up, and the places come alive.', 764); await until(5.4, () => window.mock.state.link === 'on'); await rest(0.8); },
    async () => { say('Every day it opens like this. Nothing is asked.', 764); await go(1000, 700, 1.4); await rest(3); },
    async () => { say('A place is two presses away, as today.', 764); await go(...(await spot(page.locator('[data-path$="garden|"] > .orb'))), 1.1); await press(); await rest(1.1); await press(); await until(1.8, () => window.browser.plane.current === 'garden|' && !window.browser.plane.moving); await rest(2.2); },
    async () => { say('And home again.', 764); await go(31, 32, 1); await press(); await until(1.6, () => window.browser.plane.current === 'home' && !window.browser.plane.moving); await rest(2.6); },
  ];
  for (const f of way) await f();
  await browser.close();
  if (wrong.length) throw new Error(wrong[0]);
  return n;
}
const counts = await Promise.all(Array.from({ length: PARTS }, (_, i) => play(i)));
if (counts.some((c) => c !== TOTAL)) throw new Error(`it has ${counts} pictures: run it again with TOTAL=${counts[0]}, and write that number here`);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', `${dir}/%05d.jpg`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
rmSync(dir, { recursive: true });
console.log(`${counts[0]} pictures, ${(counts[0] / FPS).toFixed(1)} s`);
