/** The movements of the second mock-up as strips of five steps: PORT=… node scripts/strips-me2.mjs <folder> */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { base, chromium } from './lib.mjs';
import { begin } from './play-me2.mjs';
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const G = ['home', 'garden|'], R = ['home', 'recipes|'];
/** What it begins with, what is done, and after how many ms each picture is. */
const MOVES = [
  ['2-into-shared', [], ['go', G], [0, 260, 430, 600, 980]],
  ['3-into-private', [], ['go', R], [0, 260, 430, 600, 980]],
  ['4-press', [['go', G]], ['setLift', 'half'], [0, 120, 230, 340, 720]],
  ['4-sinks', [['go', G], ['setLift', 'half']], ['setLift', ''], [0, 120, 230, 340, 720]],
  ['5-my-places', [['go', G], ['setLift', 'half']], ['setLift', 'full'], [0, 120, 230, 340, 720]],
];
const dir = mkdtempSync('/tmp/me2-strip-');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--disable-gpu'] });
await Promise.all(MOVES.flatMap((m) => [['', { width: 1440, height: 900 }], ['-phone', { width: 390, height: 844 }]].map(async ([tail, viewport]) => {
  const [name, before, move, times] = m;
  const page = await (await browser.newContext({ viewport })).newPage();
  page.on('pageerror', (e) => console.log(name, String(e).slice(0, 300)));
  await begin(page, `${base}/`, '', { words: false });
  const STEP = 10;
  const run = async (ms) => { for (let t = 0; t < ms; t += STEP) { await page.clock.runFor(STEP); await page.evaluate((d) => window.filmStep(d, [0, 0], ['', 0, 0], 0), STEP); } };
  for (const [w, a] of before) { await page.evaluate(([x, y]) => void window.mock[x](y), [w, a]); await run(1500); }
  const files = [];
  let now = 0;
  await page.evaluate(([x, y]) => void window.mock[x](y), move);
  for (const t of times) {
    if (!t) await page.evaluate(() => window.filmStep(0, [0, 0], ['', 0, 0], 0));
    await run(t - now);
    now = t;
    files.push(`${dir}/${name}${tail}-${t}.png`);
    await page.screenshot({ path: files.at(-1) });
  }
  execFileSync('magick', ['montage', ...files, '-tile', tail ? '5x1' : '5x1', '-geometry', tail ? '390x844+8+8' : '720x450+6+6', '-background', '#3a3d66', `PNG24:${out}/${name}-steps${tail}.png`]);
})));
await browser.close();
rmSync(dir, { recursive: true });
