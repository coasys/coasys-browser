/**
 * A small window (1280x720) and a usual one (1440x900): suggestions with their buttons in sight, the box that asks what connects two
 * things, words on a short line, the hints beside the tools, and the row of a call with a long transcript.
 *
 *   PORT=… node scripts/check-small.mjs [folder for pictures]
 */
import { counter, covered, inCall, launch, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const kind = (name, more = '') => `    SHAPE\n      NAME ${name}\n      LABEL "${name.toLowerCase()}"\n${more}      PROPERTY ( NAME title, TYPE string, REQUIRED )\n      PROPERTY ( NAME note, TYPE string )\n`;
const text = `NEIGHBOURHOOD found
  NAME "Found"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE delete, VALUE place )
${kind('Task')}    SHAPE
      NAME Thread
      CONNECTS ( FROM source, TO target, WORDS label )
      RELATION ( NAME source, REQUIRED )
      RELATION ( NAME target, REQUIRED )
      PROPERTY ( NAME label, TYPE string )
  PLACES ( AT Task, PLACE ( NODE a, X -0.12, Y -0.1 ), PLACE ( NODE b, X 0.06, Y -0.1 ) )
  GROUP
    OF Task
    RECORD a ( title "Order the hedge plants", AT 2026-12-28T04:00, SAID 1 )
    RECORD b ( title "Paint the garden gate", AT 2026-12-28T04:01, SAID 1 )
${Array.from({ length: 14 }, (_, i) => `    RECORD s${i} ( title "We need to repair the broken garden gate ${i}", note "before Friday", AT 2026-12-28T04:${10 + i}, SUGGESTED new, SAID ${[1, 3, 9, 30][i % 4]} )`).join('\n')}
  GROUP
    OF Thread
    RECORD t ( source <a>, target <b>, label "has to be done long before", AT 2026-12-28T04:40 )
`;
for (const [width, height] of [[1280, 720], [1440, 900]]) {
  const name = `${width}x${height}`;
  const p = await person(await browser.newContext({ viewport: { width, height }, permissions: ['camera', 'microphone'] }), { shots: process.argv[2], name: `${name}-`, shut: true, strip: true });
  const { page } = p;
  await page.evaluate((t) => window.browser.world.hold('found', t), text);
  for (const [say, many, at] of [['few', 3, 'less'], ['many', 14, 'found']]) {
    if (many < 14) await page.evaluate(([t, n]) => window.browser.world.hold('less', t.replace('NEIGHBOURHOOD found', 'NEIGHBOURHOOD less').split('\n').filter((l) => !/RECORD s\d+/.test(l) || Number(/RECORD s(\d+)/.exec(l)[1]) < n).join('\n')), [text, many]);
    await p.go(`${at}|`, `${at}|Task`);
    await p.settle(700);
    const cards = await page.evaluate(() => [...document.querySelectorAll('.frame.near[data-suggested]')].map((f) => { const d = f.querySelector('.disc').getBoundingClientRect(); const b = [...f.querySelectorAll('[data-judge]')].map((x) => { const r = x.getBoundingClientRect(); return r.width > 20 && r.x >= d.x && r.right <= d.right && r.y >= d.y && r.bottom <= d.bottom && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === x; }); const t = f.querySelector('.t').getBoundingClientRect(); const m = f.querySelector('.judge').getBoundingClientRect(); const o = f.querySelector('.body')?.getBoundingClientRect(); return { size: f.dataset.size ?? '', b, clear: t.bottom <= m.y + 1 && (!o?.height || o.bottom <= m.y + 1), says: [...f.querySelectorAll('.k em, .maybe')].some((e) => { const r = e.getBoundingClientRect(); return /^suggested/i.test(e.textContent) && r.width > 40 && r.right <= d.right && r.x >= d.x; }) }; }));
    ok(`${name}, ${say}: each suggestion says that it is one, with Keep and Skip to be pressed without the mouse on it, and no words cut by them`, cards.length >= Math.min(many, 3) && cards.every((c) => c.b.length === 2 && c.b.every(Boolean) && c.clear && c.says), cards);
    const clash = await page.evaluate(() => { const r = [...document.querySelectorAll('.frame.near .disc')].map((e) => e.getBoundingClientRect()); return r.flatMap((a, i) => r.slice(i + 1).filter((b) => a.x < b.right - 1 && b.x < a.right - 1 && a.y < b.bottom - 1 && b.y < a.bottom - 1)).length; });
    ok(`${name}, ${say}: none lies over another, however much was said about it`, clash === 0, clash);
    await p.shot(`suggested-${say}`);
  }
  const line = await page.evaluate(() => { const w = document.querySelector('.tie-words .drawn').getBoundingClientRect(); const l = document.querySelector('.ties .drawn .line'); const m = l.getScreenCTM(); const n = l.getTotalLength(); const all = Array.from({ length: 41 }, (_, i) => l.getPointAtLength((n * i) / 40).matrixTransform(m)); return all.filter((q) => q.x < w.x || q.x > w.right || q.y < w.y || q.y > w.bottom).length / 41; });
  ok(`${name}: of a short line one sees more than half beside its words`, line >= 0.5, line);
  const box = (id) => page.evaluate((i) => { const r = [...document.querySelectorAll('.frame.near')].find((e) => e.dataset.path.endsWith(`|${i}`)).querySelector('.disc').getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom }; }, id);
  for (const [from, to] of [['a', 'b'], ['a', 's0']]) {
    const [f, t] = [await box(from), await box(to)];
    await page.mouse.move((f.x + f.r) / 2, f.y + 14);
    await page.mouse.move((f.x + f.r) / 2, f.b - 1, { steps: 3 });
    await page.mouse.down();
    await page.mouse.move((t.x + t.r) / 2, t.y + 14, { steps: 8 });
    await page.mouse.up();
    await p.settle(200);
    const q = await page.locator('.tie-ask').boundingBox();
    const hits = (c) => q.x < c.r - 1 && q.x + q.width > c.x + 1 && q.y < c.b - 1 && q.y + q.height > c.y + 1;
    ok(`${name}: the box that asks what connects ${from} and ${to} covers neither, and is all in the window`, !hits(f) && !hits(t) && q.x >= 0 && !(await page.evaluate((b) => [...document.querySelectorAll('header, .corner, [data-reach], .filter')].some((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 80 && b.x < r.right && b.x + b.width > r.x && b.y < r.bottom && b.y + b.height > r.y; }), q)) && q.y >= 88 && q.x + q.width <= width && q.y + q.height <= height, [q, f, t]);
    await p.shot(`ask-${to}`);
    await page.keyboard.press('Escape');
  }
  await p.go('hall|');
  await p.settle(500);
  const apart = () => page.evaluate(() => { const [h, t] = ['.hints', '.tools'].map((s) => document.querySelector(s).getBoundingClientRect()); return !h.width || h.right <= t.x || h.bottom <= t.y || h.y >= t.bottom; });
  ok(`${name}: the tools do not lie over the hints`, await apart());
  await p.shot('hints');
  await page.locator('.bar [data-call]').click();
  await p.settle(700);
  await page.evaluate(() => { const { world, calls } = window.browser; const { source, id } = calls.where; for (let i = 0; i < 9; i++) world.port.send(source, 'Word', 'create', { text: `Line ${i} of what was said, and it is a long one that goes on for more than one row of the box it stands in, as people talk`, on: id }); });
  await p.settle(500);
  const row = () => page.evaluate(() => ({ high: document.querySelector('.call').getBoundingClientRect().height, lines: [...document.querySelectorAll('.call [data-line]')].filter((e) => e.getClientRects().length).length }));
  const small = await row();
  ok(`${name}: a long transcript makes the row of the call no higher, and nothing lies under it`, small.high <= 66 && small.lines === 0 && !(await covered(page)).length, [small, await covered(page)]);
  await inCall(page, 'said');
  const more = await row();
  ok(`${name}: opened it has the last two lines and no more`, more.lines === 2 && more.high < height * 0.5, more);
  await p.shot('call-more');
  await inCall(page, 'said');
  await page.locator('.call [data-leave]').click();
  ok(`${name}: no errors`, !p.errors.length, p.errors);
  await page.context().close();
}
// ---- the line that says what a place is for, and a call as a window beside what else is open ----
// A place where somebody put things as high up as they go.
const HIGH = text.replace('NEIGHBOURHOOD found', 'NEIGHBOURHOOD high').replace('\n  GROUP', '\n  WHAT_FOR "Everything we have to do before the first frost comes over the garden"\n  PLACES ( AT "", PLACE ( NODE Task, X 0, Y -0.27 ), PLACE ( NODE a, X -0.1, Y -0.3 ) )\n  GROUP');
for (const [width, height] of [[1280, 720], [1440, 900]]) {
  const name = `${width}x${height}`;
  const p = await person(await browser.newContext({ viewport: { width, height }, permissions: ['camera', 'microphone'] }), { shots: process.argv[2], name: `${name}-`, shut: true });
  const { page } = p;
  const under = () => page.evaluate(() => { const o = document.querySelector('.hello'); const r = o.getBoundingClientRect(); return { seen: !o.hidden, n: document.querySelectorAll('.frame.near > .disc').length, on: [...document.querySelectorAll('.frame.near > .disc')].map((d) => d.getBoundingClientRect()).filter((d) => d.x < r.right && d.right > r.x && d.y < r.bottom && d.bottom > r.y).length }; });
  await page.evaluate((t) => window.browser.world.hold('high', t), HIGH);
  await p.go('high|');
  await p.settle(700);
  const [line, k] = [await under(), await page.evaluate(() => window.browser.plane.rest)];
  ok(`${name}: the line that says what a place is for lies over nothing`, line.seen && line.n > 1 && !line.on, line);
  await p.shot('greeting');
  await page.locator('.hello button').click();
  await p.settle(600);
  ok(`${name}: and its room is given back when it was read`, (await page.evaluate(() => window.browser.plane.rest)) >= k && !(await covered(page)).length, k);
  await p.go('hall|', 'hall|Task');
  await page.locator('.bar [data-call]').click();
  await p.settle(700);
  const size = () => page.evaluate(() => document.querySelector('.call').dataset.size);
  const names = () => page.evaluate(() => [...document.querySelectorAll('.frame.near[data-form=card]')].map((f) => { const r = f.querySelector('.cap .t').getBoundingClientRect(); const d = f.querySelector('.disc').getBoundingClientRect(); return { size: f.dataset.size ?? '', w: Math.round(d.width), says: r.width > 20 && r.height > 9 && r.y >= d.y - 1 && r.bottom <= d.bottom + 1 }; }));
  ok(`${name}: alone the call is the window somebody likes`, (await size()) === 'middle', await size());
  const at = await page.evaluate(() => { const r = [...document.querySelectorAll('.frame.near .disc')].map((e) => e.getBoundingClientRect())[0]; return [r.x + r.width / 2, r.y + 8]; });
  await page.mouse.click(...at);
  await p.settle(900);
  const beside = await names();
  ok(`${name}: with a card open beside it the call folds only where there is too little room, and each card still says its name`, (await page.locator('.inspector').isVisible()) && (await size()) === (width < 1400 ? 'small' : 'middle') && beside.length > 4 && beside.every((c) => c.says) && !(await covered(page)).length, [await size(), beside, await covered(page)]);
  await p.shot('card-and-call');
  if (width < 1400) {
    await page.locator('.call [data-do=smaller]').click();
    await p.settle(700);
    ok(`${name}: who wants the window there gets it, and the cards still have their names`, (await size()) === 'middle' && (await names()).every((c) => c.says), [await size(), await names()]);
    await p.shot('card-and-window');
    await page.evaluate(() => document.querySelector('.inspector .x, .inspector [aria-label=Close], .dock .x')?.click());
    await p.settle(600);
  }
  await page.keyboard.press('Escape');
  await p.settle(700);
  ok(`${name}: when the card is shut the window is there again`, (await size()) === 'middle', await size());
  ok(`${name}: no errors`, !p.errors.length, p.errors);
}
// ---- on a phone what is open at the bottom and the call do not lie on one another ----
{
  const p = await person(await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera', 'microphone'], hasTouch: true, isMobile: true }), { shots: process.argv[2], name: 'phone-', shut: true });
  const { page } = p;
  await p.go('hall|', 'hall|Task');
  await page.locator('.bar [data-call]').click();
  await p.settle(700);
  const is = () => page.evaluate(() => { const [c, w] = ['.call', '.askline .ask-sheet'].map((s) => document.querySelector(s)); const [a, b] = [c.getBoundingClientRect(), w.getBoundingClientRect()]; return { size: c.dataset.size, sheet: !w.hidden, over: !w.hidden && a.bottom > b.top + 1 && a.top < b.bottom - 1 }; });
  for (const size of ['middle', 'large']) {
    await page.evaluate((s) => window.browser.calls.grow(s), size);
    await p.settle(500);
    await page.locator('.bar [data-talk]').click();
    await p.settle(700);
    const open = await is();
    ok(`phone: with the talk open the call (${size}) is its strip, and lies on nothing`, open.sheet && open.size === 'small' && !open.over, open);
    await page.locator('.askline [data-do=close]').click();
    await p.settle(700);
    ok(`phone: and ${size} again when it is shut`, (await is()).size === size, await is());
  }
  await page.locator('.bar [data-talk]').click();
  await p.settle(700);
  await page.locator('.call [data-do=smaller]').click();
  await p.settle(700);
  const asked = await is();
  ok('phone: who makes the call big there gets it, and the talk is shut', !asked.sheet && asked.size !== 'small', asked);
  await page.locator('.call [data-do=more]').click();
  await page.locator('.call [data-do=devices]').click();
  await p.settle(400);
  const servers = await page.evaluate(() => {
    const s = document.querySelector('.call .ice summary');
    if (!s) return null;
    const r = s.getBoundingClientRect();
    return { text: s.textContent, inside: r.width > 40 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 };
  });
  ok('phone: the closed line names the servers and fits', servers?.text === 'STUN and TURN servers' && servers.inside, servers);
  ok('phone: no errors', !p.errors.length, p.errors);
}
await browser.close();
end();
