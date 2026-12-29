/** A film of the space turning over, as it is seen, at its own pace: node scripts/record-flip.mjs <out.mp4>   A place of made-up things (`street.mjs`), 1440x900, dark. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { launch, person } from './lib.mjs';
import { street } from './street.mjs';
const [out] = process.argv.slice(2);
const dir = mkdtempSync('/tmp/flip-film-');
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
const w = await person(context, { shut: true, one: true });
const { page } = w;
await page.evaluate((t) => { localStorage.setItem('been-in', JSON.stringify(['street|'])); window.browser.world.hold('street', t); }, street('street', 260));
await w.go('street|');
await w.settle(1200);
await page.locator('.hello button').click({ timeout: 2000 }).catch(() => {});
// Under a script the pointer is not seen: this one goes with it.
await page.evaluate(() => {
  const e = document.createElement('div');
  e.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;width:22px;height:22px;transition:scale .12s';
  e.innerHTML = '<svg viewBox="0 0 16 16" width="22" height="22"><path d="M2 1.5 13.5 7 8.3 8.6 6 14z" style="fill:#fff;stroke:#111;stroke-width:1"/></svg>';
  document.body.append(e);
  addEventListener('pointermove', (m) => (e.style.translate = `${m.clientX}px ${m.clientY}px`), true);
  addEventListener('pointerdown', () => { e.style.scale = '0.75'; setTimeout(() => (e.style.scale = ''), 140); }, true);
});
const move = async (x, y, ms = 500) => { await page.mouse.move(x, y, { steps: Math.round(ms / 16) }); };
const middle = async (q) => { const b = await page.locator(q).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const press = async (q) => { await move(...(await middle(q))); await page.waitForTimeout(120); await page.mouse.down(); await page.mouse.up(); };
await page.mouse.move(820, 520);
await page.mouse.wheel(0, -240);
await w.settle(1000);

const cdp = await context.newCDPSession(page);
const frames = [];
/** When the turns were, by the clock of the pictures. */
await page.evaluate(() => { window.turns = []; let was = false; const look = () => { const on = window.browser.flip.turning; if (on !== was) window.turns.push((performance.timeOrigin + performance.now()) / 1000); was = on; requestAnimationFrame(look); }; look(); });
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => { frames.push({ data, at: metadata.timestamp }); void cdp.send('Page.screencastFrameAck', { sessionId }); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 });
await page.waitForTimeout(900);
await press('.bar [data-dna]');
await page.waitForTimeout(1900);
await press('.flipside .dna-module[data-kinds~=Task]');
await page.waitForTimeout(1500);
await press('.bar [data-dna]');
await page.waitForTimeout(1500);
await move(980, 420);
await press('.bar [data-dna]');
await page.waitForTimeout(1200);
await page.keyboard.press('Escape');
await page.waitForTimeout(1600);
await cdp.send('Page.stopScreencast');
const turns = await page.evaluate(() => window.turns);
await browser.close();
for (let i = 0; i + 1 < turns.length; i += 2) { const at = frames.map((f) => f.at).filter((t) => t >= turns[i] && t <= turns[i + 1]); console.log(`a turn of ${Math.round((turns[i + 1] - turns[i]) * 1000)} ms: ${at.length} pictures, the longest apart ${Math.round(Math.max(...at.slice(1).map((t, k) => t - at[k])) * 1000)} ms`); }
const list = frames.map((f, i) => { const name = `${dir}/${String(i).padStart(5, '0')}.jpg`; writeFileSync(name, Buffer.from(f.data, 'base64')); return `file '${name}'\nduration ${Math.max(0.001, (frames[i + 1]?.at ?? f.at + 0.4) - f.at).toFixed(4)}`; });
writeFileSync(`${dir}/list.txt`, `${list.join('\n')}\nfile '${dir}/${String(frames.length - 1).padStart(5, '0')}.jpg'\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'fps=60,scale=1440:900', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
rmSync(dir, { recursive: true });
console.log(`${frames.length} pictures in ${(frames.at(-1).at - frames[0].at).toFixed(1)} s`);
