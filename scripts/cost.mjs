/**
 * What a frame of a zoom costs, by Chrome's own trace: script, style, layout, paint and so on, in ms of processor time for
 * each 60th of a second a zoom lasts. Dropped frames say how busy the machine was; this says how much the page asks for.
 *
 *   PORT=… node scripts/cost.mjs [--rounds=2] [--top=0] [--long] [--css=…] [--js=…] "name=level > level;child,child" …
 *
 * A case is the way to a level by ids, and the children to go into and out of (all of them when there is none).
 * `--top=20` adds the dearest single events. `--css` and `--js` are put into the page first: to switch a suspect off.
 */
import { port } from './lib.mjs';
import { createRequire } from 'node:module';
import { loadavg } from 'node:os';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');
const args = process.argv.slice(2);
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const rounds = Number(opt('rounds', 2));
const cases = args.filter((a) => !a.startsWith('--')).map((a) => { const [, name, way, kids = ''] = /^([^=]*)=([^;]*);?(.*)$/.exec(a); return { name, way: way.split(' > ').filter(Boolean), kids: kids.split(',').filter(Boolean) }; });

/** Which part of the work an event of the page's main thread is. */
const PART = { UpdateLayoutTree: 'style', Layout: 'layout', PrePaint: 'prepaint', Paint: 'paint', Layerize: 'layerize', Commit: 'commit', FunctionCall: 'script', FireAnimationFrame: 'script', EvaluateScript: 'script', TimerFire: 'script', RunMicrotasks: 'script', EventDispatch: 'script', HitTest: 'layout', ParseHTML: 'script', MinorGC: 'gc', MajorGC: 'gc', 'V8.GC': 'gc' };
const PARTS = ['script', 'style', 'layout', 'prepaint', 'paint', 'layerize', 'commit', 'gc', 'rest'];

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
console.log(`${'per frame, ms'.padEnd(26)} ${[...PARTS, 'MAIN', 'compositor', 'raster', 'gpu'].map((p) => p.padStart(8)).join('')}   >16ms  dropped  layers  load`);
for (const { name, way, kids } of cases) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(`http://127.0.0.1:${port()}/?${opt('query', '')}`);
  const settle = () => page.waitForFunction(() => window.browser?.plane.settled(), null, { timeout: 60000 });
  await settle();
  if (opt('css')) await page.addStyleTag({ content: opt('css') });
  if (opt('js')) await page.evaluate(opt('js'));
  await page.waitForTimeout(1500);
  if (way.length) { await page.evaluate((w) => window.browser.plane.go(w), way); await settle(); await page.waitForTimeout(1200); }
  const targets = kids.length ? kids : await page.evaluate(() => window.browser.world.links(window.browser.plane.current).map((l) => l.child));
  const cdp = await page.context().newCDPSession(page);
  // Once over, so that what is made for the first time is not counted.
  const over = async (n) => { for (let r = 0; r < n; r++) for (const t of targets) { await page.evaluate((x) => window.browser.plane.enter(x), t); await settle(); await page.waitForTimeout(450); await page.evaluate(() => window.browser.plane.out()); await settle(); await page.waitForTimeout(450); } };
  await over(1);
  const ev = [];
  cdp.on('Tracing.dataCollected', (e) => ev.push(...e.value));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordUntilFull', traceBufferSizeInKb: 800000, includedCategories: ['toplevel', 'cc', 'viz', 'gpu', 'blink', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'v8.gc', '__metadata'] } });
  await page.evaluate(() => (window.browser.motions.length = 0));
  await over(rounds);
  const motions = await page.evaluate(() => window.browser.motions.map((m) => m.frames));
  const layers = await new Promise((ok) => { cdp.once('LayerTree.layerTreeDidChange', (e) => ok(e.layers?.length ?? 0)); void cdp.send('LayerTree.enable'); setTimeout(() => ok(0), 1500); });
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end');
  await done;
  const marks = ev.filter((e) => e.name === 'zoom-start' || e.name === 'zoom-end').sort((a, b) => a.ts - b.ts);
  const pid = marks[0].pid;
  const spans = [];
  for (const m of marks) m.name === 'zoom-start' ? spans.push([m.ts, 0]) : spans.length && (spans.at(-1)[1] ||= m.ts);
  const inside = (ts) => spans.some(([a, b]) => ts >= a && ts <= b);
  const frames = spans.reduce((s, [a, b]) => s + (b - a), 0) / 1000 / (1000 / 60);
  const thread = Object.fromEntries(ev.filter((e) => e.name === 'thread_name').map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
  const by = {};
  const add = (k, ms) => (by[k] = (by[k] ?? 0) + ms);
  const top = {};
  let long = 0;
  const longs = [];
  const lines = {};
  for (const e of ev) if (e.ph === 'X' && (inside(e.ts) || (e.pid === pid && spans.some(([, b]) => e.ts > b && e.ts < b + 250_000)))) (lines[`${e.pid}:${e.tid}`] ??= []).push(e);
  for (const [id, list] of Object.entries(lines)) {
    const what = thread[id] ?? '';
    const main = what === 'CrRendererMain' && list[0].pid === pid;
    const other = /^Compositor$/.test(what) && list[0].pid === pid ? 'compositor' : /TileWorker|ThreadPool/.test(what) && list[0].pid === pid ? 'raster' : /CrGpuMain|VizCompositor/.test(what) ? 'gpu' : undefined;
    if (!main && !other) continue;
    list.sort((a, b) => a.ts - b.ts || (b.dur ?? 0) - (a.dur ?? 0));
    let began = false;
    const open = [];
    const close = (e) => { const self = (e.tdur ?? e.dur ?? 0) / 1000 - e.kids; const part = main ? (PART[e.name] ?? open.findLast((o) => PART[o.name]) ?.name) : other; const p = main ? (PART[part] ?? PART[e.name] ?? 'rest') : other; add(p, self); if (main) add('MAIN', self); if (main) { const l = longs.at(-1); if (l && e.ts >= l.ts && e.ts < l.ts + l.dur) { (l.parts ??= {})[p] = (l.parts[p] ?? 0) + self; if (e.name === 'UpdateLayoutTree') (l.styled ??= []).push(e.args?.elementCount ?? e.args?.beginData?.elementCount ?? '?'); } } const t = `${what} ${e.name}${e.name === 'FunctionCall' ? ` ${e.args?.data?.functionName ?? ''}:${e.args?.data?.lineNumber ?? ''}` : ''}`; (top[t] ??= { n: 0, ms: 0 }).n++; top[t].ms += self; };
    for (const e of list) {
      e.kids = 0;
      while (open.length && open.at(-1).ts + (open.at(-1).dur ?? 0) <= e.ts) close(open.pop());
      if (!open.length) began = inside(e.ts);
      if (!began) continue;
      if (open.length) open.at(-1).kids += (e.tdur ?? e.dur ?? 0) / 1000;
      else if (main && (e.tdur ?? e.dur ?? 0) > 16000) long++, longs.push(e);
      open.push(e);
    }
    while (open.length) close(open.pop());
  }
  const all = motions.flat();
  const dropped = all.reduce((s, ms) => s + Math.max(0, Math.round(ms / (1000 / 60)) - 1), 0);
  console.log(`${name.padEnd(26)} ${[...PARTS, 'MAIN', 'compositor', 'raster', 'gpu'].map((p) => ((by[p] ?? 0) / frames).toFixed(2).padStart(8)).join('')}  ${String(long).padStart(5)}  ${((100 * dropped) / Math.max(1, all.length + dropped)).toFixed(1).padStart(5)} %  ${String(layers).padStart(5)}  ${loadavg()[0].toFixed(1)}   (${frames.toFixed(0)} frames, ${spans.length} zooms)`);
  for (const [k, v] of Object.entries(top).sort((a, b) => b[1].ms - a[1].ms).slice(0, Number(opt('top', 0)))) console.log(`      ${(v.ms / frames).toFixed(2).padStart(7)} ${String(v.n).padStart(6)}  ${k}`);
  // Where in its zoom each long task lies, and what it is made of.
  if (args.includes('--long')) for (const l of longs) { const i = spans.findIndex(([a, b]) => l.ts >= a && l.ts <= b); const [a, b] = spans[i]; console.log(`      zoom ${String(i).padStart(2)} (${i % 2 ? 'out' : 'in '} ${targets[(i >> 1) % targets.length]})  at ${String(Math.round((100 * (l.ts - a)) / (b - a))).padStart(3)} % of ${Math.round((b - a) / 1000)} ms  ${(l.tdur / 1000).toFixed(0).padStart(4)} ms: ${Object.entries(l.parts ?? {}).filter(([, v]) => v > 1).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')}${l.styled ? `  elements restyled ${l.styled.join('+')}` : ''}`); }
  await page.close();
}
await browser.close();
