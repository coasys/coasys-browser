/**
 * The tool bar stays at the left of the map when a call window is open together with the side panel.
 * The call stands beside it or below it. None of the three lies on another. Over the examples, at three window sizes.
 *
 *   PORT=… node scripts/check-lay.mjs [folder for pictures]
 */
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const measure = (page) => page.evaluate(() => {
  const box = (sel) => {
    const e = document.querySelector(sel);
    if (!e || e.hidden) return null;
    const s = getComputedStyle(e);
    if (s.display === 'none' || s.visibility === 'hidden') return null;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
  };
  const hit = (a, b) => Boolean(a && b && a.x < b.right - 1 && a.right > b.x + 1 && a.y < b.bottom - 1 && a.bottom > b.y + 1);
  const tools = box('.tools');
  const call = box('.call');
  const west = box('.west');
  const stage = box('.stage') ?? { x: 0, y: 0, right: innerWidth, bottom: innerHeight };
  const map = west ? west.right : stage.x;
  return {
    tools, call, west, map,
    edge: tools ? Math.round(tools.x - map) : null,
    over: { toolsCall: hit(tools, call), toolsWest: hit(tools, west), callWest: hit(call, west) },
  };
});
const errors = [];
for (const [width, height] of [[1440, 900], [2000, 1050], [1440, 600]]) {
  const p = await person(await browser.newContext({ viewport: { width, height } }), { shots: process.argv[2], name: `lay-${width}x${height}-` });
  await p.go('hall|');
  await p.settle(500);
  const talk = p.page.locator('.bar [data-talk]');
  if (await talk.count()) {
    const open = await p.page.evaluate(() => { const w = document.querySelector('.west'); return Boolean(w && !w.hidden && w.getBoundingClientRect().width > 100); });
    if (!open) await talk.click(), await p.settle(400);
  }
  // The window is there as it is in a call: the boxes are what the page draws, with no line open.
  await p.page.evaluate(() => {
    const c = document.querySelector('.call');
    if (!c) return;
    c.hidden = false;
    c.dataset.size = 'middle';
    // Empty, it would be a line at the bottom and could miss the tool bar. A tall window asks for
    // 70vh; the page's max-height is what stops it under the tool bar. A min-height would be kept instead.
    c.style.height = '70vh';
  });
  const seen = await measure(p.page);
  const name = `${width}×${height}`;
  ok(`${name}: the tool bar stays at the left of the map`, seen.edge !== null && seen.edge <= 16, { edge: seen.edge, tools: seen.tools?.x, map: seen.map });
  const clear = Boolean(seen.call && seen.tools) && (seen.call.x >= seen.tools.right - 1 || seen.call.y >= seen.tools.bottom - 1);
  ok(`${name}: the call stands beside or below the tool bar`, clear, { call: seen.call, tools: seen.tools });
  ok(`${name}: the tool bar, the call and the side panel do not overlap`, Boolean(seen.tools && seen.call && seen.west) && !seen.over.toolsCall && !seen.over.toolsWest && !seen.over.callWest, seen.over);
  if (process.argv[2]) await p.page.screenshot({ path: `${process.argv[2]}/4-${width}x${height}.png` });
  errors.push(...p.errors);
  await p.page.close();
}
ok('no mistakes on the page', !errors.length, errors);
await browser.close();
end();
