/**
 * Zoom in and out of every circle and report frame times.
 *
 *   node scripts/measure.mjs [--url=http://127.0.0.1:4177/] [--case=name=query ...] [--rounds=2] [--soft] [--headed]
 *
 * With AD4M_WORLD (see `ad4m-world.mjs`) the page is connected to that executor. A case is then
 * `--case=name=river|Observation;query`: the level to be at, by the name of the space; `level 0` is `;`.
 *
 * `--write` connects as somebody who may write: empty circles, the rim and the chat are there.
 *
 * Two sources: the page's requestAnimationFrame deltas (main thread), and Chrome's own trace of what
 * the compositor showed or dropped (PipelineReporter). The browser's renderer is printed with them.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { sourceOf } from './lib.mjs';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');

const args = process.argv.slice(2);
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const url = opt('url', `http://127.0.0.1:${process.env.PORT ?? 4177}/`);
const rounds = Number(opt('rounds', 2));
const soft = args.includes('--soft');
const size = opt('size', '1600x900').split('x').map(Number);
const cases = args.filter((a) => a.startsWith('--case=')).map((a) => a.slice(7)).map((c) => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]);
const out = new URL('../measure-out/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  headless: !args.includes('--headed'),
  args: soft ? ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
});
const cdp0 = await browser.newBrowserCDPSession();
const info = await cdp0.send('SystemInfo.getInfo').catch(() => null);
const probe = await browser.newPage();
const renderer = await probe.evaluate(() => {
  const g = document.createElement('canvas').getContext('webgl');
  const e = g?.getExtension('WEBGL_debug_renderer_info');
  return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'no WebGL';
});
await probe.close();
const f = info?.gpu?.featureStatus ?? {};
const head = { browser: browser.version(), headless: !args.includes('--headed'), renderer, gpu_compositing: f.gpu_compositing, rasterization: f.rasterization, viewport: size.join('x'), software: soft || /swiftshader|llvmpipe/i.test(renderer) };
console.log(JSON.stringify(head));

const q = (s, p) => s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0;
const sum = (frames, hz) => {
  const s = [...frames].sort((a, b) => a - b);
  return { n: s.length, median: q(s, 0.5), p95: q(s, 0.95), worst: s.at(-1) ?? 0, dropped: s.reduce((a, ms) => a + Math.max(0, Math.round(ms / hz) - 1), 0) };
};
const rows = [];
const world = process.env.AD4M_WORLD ? JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8')) : null;
for (const [name, asked] of cases) {
  const [place, query] = world ? asked.split(';') : ['', asked];
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(`${url}?${query}${world ? `#ad4m=${world.url}&token=${args.includes('--write') ? world.write : world.token}` : ''}`);
  const settle = () => page.waitForFunction(() => window.browser?.plane.settled(), null, { timeout: 60000 });
  await settle();
  await page.waitForTimeout(1500);
  if (world) {
    const [space, group] = place.split('|');
    const uuid = world.spaces[space] && sourceOf(world, world.spaces[space].uuid);
    if (uuid) await page.evaluate(([u, g]) => window.browser.plane.go(['home', `${u}|`, ...(g ? [`${u}|${g}`] : [])]), [uuid, group]);
    // The space of a template is shown through it, and entered from the start.
    if (args.includes('--template')) await page.evaluate((u) => window.browser.plane.go(['home', `${u}|`]).then(() => window.browser.world.setMode(`${u}|`, 'view')).then(() => window.browser.plane.go(['home'])), sourceOf(world, world.spaces.tools.uuid));
    await settle();
    await page.waitForTimeout(1500);
  }
  let targets = await page.evaluate(() => window.browser.world.links(window.browser.plane.current).map((l) => l.child));
  if (world && !place) targets = targets.filter((t) => Object.values(world.spaces).some((s) => t.startsWith(sourceOf(world, s.uuid))));
  const cdp = await page.context().newCDPSession(page);
  const events = [];
  cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['cc', 'benchmark', 'blink.user_timing', 'disabled-by-default-devtools.timeline.frame'] } });
  await page.evaluate(() => (window.browser.motions.length = 0));
  const counts = [];
  for (let r = 0; r < rounds; r++)
    for (const id of targets) {
      await page.evaluate((t) => window.browser.plane.enter(t), id);
      await settle();
      counts.push(await page.evaluate(() => window.browser.plane.counts().live));
      await page.waitForTimeout(650);
      await page.evaluate(() => window.browser.plane.out());
      await settle();
      await page.waitForTimeout(650);
    }
  // Always against 60 Hz, which is what this browser draws at: the page's own guess can be wrong under load.
  const hz = 1000 / 60;
  const motions = await page.evaluate(() => window.browser.motions);
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end');
  await done;
  // What the compositor did with each frame while a zoom ran.
  const marks = events.filter((e) => e.name === 'zoom-start' || e.name === 'zoom-end').sort((a, b) => a.ts - b.ts);
  const spans = [];
  for (const m of marks) m.name === 'zoom-start' ? spans.push([m.ts, 0]) : spans.length && (spans.at(-1)[1] ||= m.ts);
  const shown = { presented: 0, partial: 0, dropped: 0 };
  for (const e of events) {
    const st = e.args?.chrome_frame_reporter?.state ?? e.args?.frame_reporter?.state;
    if (!st || !spans.some(([a, b]) => e.ts >= a && e.ts <= b)) continue;
    if (/PRESENTED_ALL/.test(st)) shown.presented++;
    else if (/PARTIAL/.test(st)) shown.partial++;
    else if (/DROPPED/.test(st)) shown.dropped++;
  }
  const group = (label, ms) => {
    const s = sum(ms.flatMap((m) => m.frames), hz);
    const tails = ms.map((m) => Math.max(...m.after)).sort((a, b) => a - b);
    const arrival = { median: q(tails, 0.5), worst: tails.at(-1) ?? 0 };
    rows.push({ case: name, zoom: label, ...s, arrival });
    console.log(`${name.padEnd(22)} ${label.padEnd(16)} frames ${String(s.n).padStart(4)}  median ${s.median.toFixed(1)}  p95 ${s.p95.toFixed(1)}  worst ${s.worst.toFixed(1)}  dropped ${s.dropped} (${((100 * s.dropped) / Math.max(1, s.n + s.dropped)).toFixed(1)} %)  arrival hitch median ${arrival.median.toFixed(0)} worst ${arrival.worst.toFixed(0)}`);
  };
  group('all in', motions.filter((m) => targets.includes(m.to)));
  group('all out', motions.filter((m) => !targets.includes(m.to)));
  for (const t of targets.length <= 9 && args.includes('--each') ? targets : targets.filter((t) => /canvas/.test(t))) group(t, motions.filter((m) => m.to === t || m.from === t));
  console.log(`${' '.repeat(22)} compositor: ${JSON.stringify(shown)}  live ${Math.min(...counts)}-${Math.max(...counts)}  interval ${hz.toFixed(2)} ms  DOM ${await page.evaluate(() => document.querySelectorAll('*').length)}${errors.length ? `  ERRORS ${errors.length}: ${errors[0]}` : ''}`);
  rows.at(-1).compositor = shown;
  const costs = await page.evaluate(() => window.browser.engineCosts?.() ?? {});
  for (const [view, c] of Object.entries(costs)) if (c.flushes > 3) console.log(`${' '.repeat(22)} engine ${view.padEnd(24)} ${c.flushes} changes, each ${(c.ms / c.flushes).toFixed(2)} ms (worst ${c.worst.toFixed(1)}) + ${(c.applyMs / c.flushes).toFixed(2)} ms page, ${c.nodes} nodes, ${c.evals} expressions`);
  rows.at(-1).engine = costs;
  await page.close();
}
writeFileSync(`${out}${opt('name', 'measure')}.json`, JSON.stringify({ ...head, at: new Date().toISOString(), rows }, null, 1));
await browser.close();
