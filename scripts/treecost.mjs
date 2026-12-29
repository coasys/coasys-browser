/** What data as trees costs the tree canvas: opening it, and one change. Apart from drawing, and with it. */
import { port } from './lib.mjs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto(`http://127.0.0.1:${port()}/?at=coasys|%23canvas`);
await page.waitForFunction(() => window.browser?.plane.settled());
await page.waitForTimeout(1500);
const med = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const r = await page.evaluate(async () => {
  const { engine, world, treeCost } = window.browser;
  const loads = [], parts = { text: [], json: [] };
  for (let i = 0; i < 20; i++) {
    const t0 = performance.now();
    const texts = ['DiscussionTopic', 'Position', 'Question', 'ActionItem', 'Relationship'].map((s) => engine.openJson('coasys', s));
    const t1 = performance.now();
    texts.forEach((t) => JSON.parse(t));
    parts.text.push(t1 - t0);
    parts.json.push(performance.now() - t1);
    loads.push(performance.now() - t0);
  }
  const change = [], drawn = [];
  for (let i = 0; i < 20; i++) {
    const t0 = performance.now();
    world.disturb();
    change.push(treeCost.change);
    await new Promise((f) => requestAnimationFrame(() => setTimeout(f)));
    drawn.push(performance.now() - t0);
    await new Promise((f) => setTimeout(f, 120));
  }
  return { first: treeCost.load, records: treeCost.records, loads, parts, change, drawn, start: world.loaded };
});
console.log(`all trees of the page read at the start: ${r.start.nodes} nodes in ${r.start.ms.toFixed(0)} ms`);
console.log(`canvas, first load: ${r.records} records and links, open + convert ${r.first.toFixed(1)} ms`);
console.log(`the same again, median of 20: ${med(r.loads).toFixed(1)} ms (engine to text ${med(r.parts.text).toFixed(1)}, text to objects ${med(r.parts.json).toFixed(1)})`);
console.log(`one change, tree part, median of 20: ${med(r.change).toFixed(2)} ms; until the next frame is drawn, all views of the page: ${med(r.drawn).toFixed(0)} ms`);
await browser.close();
