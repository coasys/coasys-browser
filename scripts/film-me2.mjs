/** The film of the second mock-up, by steps: node scripts/film-me2.mjs <page> <out.mp4>. Some browsers run beside each other, each plays all of it and draws its part. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { chromium } from './lib.mjs';
import { begin, FPS } from './play-me2.mjs';
const [at, out] = process.argv.slice(2);
const DT = 1000 / FPS, PARTS = 6;
/** So many pictures the way below has. It says so itself when that is another number now. */
const TOTAL = Number(process.env.TOTAL ?? 1659);
const dir = mkdtempSync('/tmp/me2-film-');
async function play(part) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--disable-gpu'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(String(e).slice(0, 200)));
  await begin(page, at, '');
  let n = 0, hand = [980, 480], ring = 0, words = '', shown = 0, next = '';
  const frame = async () => {
    await page.clock.runFor(DT);
    if (next !== words) { shown = Math.max(0, shown - 0.14); if (!shown) words = next; } else if (words) shown = Math.min(1, shown + 0.1);
    ring = Math.max(0, ring - 0.06);
    await page.evaluate(([dt, h, s, r]) => window.filmStep(dt, h, s, r), [DT, hand, [words, shown, 72], ring]);
    if (Math.min(PARTS - 1, Math.floor((n * PARTS) / TOTAL)) === part) await page.screenshot({ path: `${dir}/${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 95 });
    n++;
  };
  const rest = async (s) => { for (let i = 0; i < Math.round(s * FPS); i++) await frame(); };
  const go = async (x, y, s = 1) => {
    const [a, b] = hand;
    const steps = Math.round(s * FPS);
    for (let i = 1; i <= steps; i++) { const t = i / steps; const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; hand = [a + (x - a) * e, b + (y - b) * e]; await page.mouse.move(...hand); await frame(); }
  };
  const to = async (l, s = 1) => { const r = await l.boundingBox(); if (!r) throw new Error(`not there: ${l}`); await go(r.x + r.width / 2, r.y + r.height / 2, s); };
  const press = async () => { ring = 1; await page.mouse.down(); await rest(0.07); await page.mouse.up(); };
  const say = (t) => { next = t; };
  const is = async (f, a) => { if (!(await page.evaluate(f, a))) throw new Error(`not so at picture ${n}: ${f} ${a ?? ''}`); };
  const state = (k, v) => is(([x, y]) => window.mock.state[x] === y, [k, v]);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const orb = (id) => page.locator(`[data-path$="${id}|"] > .orb`);
  const way = [
    async () => { say('Home. I stand on the line, my device beside me.'); await rest(3.4); },
    async () => { say('Above it is what I share, below it what is only mine.'); await go(470, 640, 1.2); await rest(2); },
    async () => { say('Into a shared place: my land goes down.'); await to(orb('garden'), 1); await press(); await rest(0.9); await press(); await rest(1.6); await state('base', 'out'); },
    async () => { say('I am at the upper right now, with my device.'); await rest(1.4); await go(1230, 120, 1.1); await rest(1.6); },
    async () => { say('Resting there brings my side up, as a glance.'); await go(1400, 34, 0.8); await rest(2); await state('lift', 'glance'); await go(1000, 700, 1.1); await rest(1); await state('lift', 'glance'); await go(720, 750, 0.7); await rest(1.2); },
    async () => { say('Away from it, and it goes.'); await go(640, 330, 0.8); await rest(1.6); await state('lift', ''); },
    async () => { say('Pressing opens all of it: me, my devices, my private places.'); await go(1400, 30, 1); await press(); await rest(3.4); await state('lift', 'full'); },
    async () => { say('Pressing me: my Coasys ID.'); await to(page.locator('.sh-me > .ring'), 0.9); await press(); await rest(2.8); await state('open', 'me'); },
    async () => { say('What needs the master key is done on the phone.'); await to(page.locator('.srow', { hasText: 'Laptop' }).getByRole('button', { name: 'Remove on your phone' }), 0.9); await press(); await rest(3); await to(button('Close'), 0.8); await press(); await rest(0.4); },
    async () => { say('And back to where I was.'); await to(page.locator('.sh-out .pill'), 0.9); await press(); await rest(1.2); await go(110, 100, 0.6); await press(); await rest(1.8); await state('lift', ''); await state('base', 'out'); },
    async () => { say('Home again: my land comes back, and I with it.'); await go(31, 30, 0.9); await press(); await rest(2.4); await state('base', 'home'); },
    async () => { say('Into a place of my own: my land comes up and fills the picture.'); await to(orb('recipes'), 1); await press(); await rest(0.8); await press(); await rest(2); await state('base', 'mine'); },
    async () => { say('It says whose it is, and where it lies.'); await go(190, 92, 0.9); await rest(1.8); },
    async () => { say('And out.'); await go(31, 30, 0.8); await press(); await rest(2.8); await state('base', 'home'); },
  ];
  for (const f of way) await f();
  await browser.close();
  if (wrong.length) throw new Error(wrong[0]);
  return n;
}
const counts = await Promise.all(Array.from({ length: PARTS }, (_, i) => play(i)));
if (counts.some((c) => c !== TOTAL)) { rmSync(dir, { recursive: true }); throw new Error(`it has ${counts} pictures: run it again with TOTAL=${counts[0]}, and write that number here`); }
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', `${dir}/%05d.jpg`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
rmSync(dir, { recursive: true });
console.log(`${counts[0]} pictures, ${(counts[0] / FPS).toFixed(1)} s`);
