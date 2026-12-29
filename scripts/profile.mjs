/** Where a zoom's time goes, per thread and trace event. node scripts/profile.mjs <query> <child> */
import { port } from './lib.mjs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');
const [query = '', child] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto(`http://127.0.0.1:${port()}/?${query}`);
const settle = () => page.waitForFunction(() => window.browser?.plane.settled(), null, { timeout: 60000 });
await settle(); await page.waitForTimeout(1500);
const cdp = await page.context().newCDPSession(page);
const ev = [];
cdp.on('Tracing.dataCollected', (e) => ev.push(...e.value));
await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['toplevel', 'cc', 'viz', 'gpu', 'blink', 'devtools.timeline', 'blink.user_timing', '__metadata'] } });
await page.evaluate((t) => window.browser.plane.enter(t ?? window.browser.world.links(window.browser.world.root)[0].child), child);
await settle();
const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
await cdp.send('Tracing.end'); await done;
const a = ev.find((e) => e.name === 'zoom-start').ts, b = ev.find((e) => e.name === 'zoom-end').ts;
const names = Object.fromEntries(ev.filter((e) => e.name === 'thread_name').map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
const agg = {};
for (const e of ev) if (e.ph === 'X' && e.ts >= a && e.ts <= b) {
  const t = names[`${e.pid}:${e.tid}`] ?? '?';
  const k = `${t} | ${e.name}`;
  (agg[k] ??= { n: 0, ms: 0, max: 0 }).n++;
  agg[k].ms += (e.dur ?? 0) / 1000; agg[k].max = Math.max(agg[k].max, (e.dur ?? 0) / 1000);
}
console.log(`span ${((b - a) / 1000).toFixed(0)} ms, raf frames`, await page.evaluate(() => window.browser.motions.at(-1)?.frames.map((x) => +x.toFixed(0))));
for (const [k, v] of Object.entries(agg).filter(([k]) => !/ThreadControllerImpl|RunTask|ThreadPool_|RunNormal/.test(k)).sort((x, y) => y[1].ms - x[1].ms).slice(0, 34)) console.log(v.ms.toFixed(1).padStart(8), String(v.n).padStart(5), v.max.toFixed(1).padStart(7), k);
await browser.close();
