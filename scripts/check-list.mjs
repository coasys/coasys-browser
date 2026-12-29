/**
 * A level as a list, and the filter for both ways to look at it, over the test spaces and one with 5, 60 and 3,000 things:
 * the switch and what it keeps, rows, sorting, three levels opened in place, what comes from others, writing, several at once,
 * keys, both looks, a phone. The page has to be served: `scripts/serve.sh`.
 *
 *   PORT=… node scripts/check-list.mjs [folder for pictures]
 */
import { crowd } from './crowd.mjs';
import { put } from './home-places.mjs';
import { counter, launch, lookAs, person } from './lib.mjs';
import { written } from './written.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const open = async (size, look, name, more = {}) => {
  const context = await browser.newContext({ viewport: size, ...more });
  await context.addInitScript((l) => localStorage.setItem('look', l), `glow-${look}`);
  return person(context, { shots, name, shut: true });
};
const tools = (p) => {
  const { page } = p;
  const now = '.frame.current .listing';
  return {
    mode: async (m) => { await lookAs(page, m === 'data' ? 'map' : m); await p.settle(650); },
    rows: () => page.locator(`${now} .list-row[data-address]`).evaluateAll((l) => l.map((r) => ({ a: r.dataset.address, at: Number(r.dataset.at), y: r.getBoundingClientRect().y, deep: Number(r.getAttribute('aria-level')), name: r.querySelector('b').textContent, text: r.innerText.replace(/\s+/g, ' ') })).sort((x, y) => x.y - y.y)),
    row: (a) => page.locator(`${now} .list-row[data-address="${a}"]`),
    arrow: async (a) => { await page.locator(`${now} .list-row[data-address="${a}"] button.arrow`).click(); await page.waitForTimeout(120); },
    head: async (label) => { await page.locator(`${now} .list-cols button`, { hasText: new RegExp(`^${label}`, 'i') }).first().click(); await page.waitForTimeout(120); },
    count: () => page.locator('.sift output').innerText(),
    type: async (t) => { await page.keyboard.press('f'); await page.locator('.sift input').fill(t); await page.waitForTimeout(260); },
    pick: async (name, v) => { await page.locator(`.sift select[name="${name}"]`).selectOption(v); await page.waitForTimeout(200); },
    places: () => page.evaluate(() => JSON.stringify([...document.querySelectorAll('.frame.near')].map((f) => { const r = f.querySelector('.disc').getBoundingClientRect(); return [f.dataset.path.split('/').at(-1), r.x.toFixed(1), r.y.toFixed(1), r.width.toFixed(1)]; }).sort())),
    hold: (name, n) => page.evaluate((t) => window.browser.world.hold(t[0], t[1]), [name, crowd(name, n)]),
  };
};
const BIG = { width: 1440, height: 900 };
const p = await open(BIG, 'dark', 'list-use-');
const { page } = p;
const t = tools(p);

// ---- one switch, on every level ----
const where = [];
await put(page, 12);
await p.settle(500);
for (const path of [[], ['examples|'], ['hall|'], ['hall|', 'hall|Task'], ['notes|']]) {
  await p.go(...path);
  where.push(await page.locator('.viewswitch').evaluate((b) => { const r = b.getBoundingClientRect(); return Math.round((r.x + r.width / 2) / 2); }).catch(() => 'none'));
}
ok('the switch is on every level that has things, at the same place', new Set(where).size === 1 && where[0] !== 'none', where);
await p.go('hall|', 'hall|Task');
await p.settle(500);
const before = await t.places();
await page.locator('.viewswitch [data-way=list]').click();
await page.waitForTimeout(170);
const flying = await page.locator('.turning div').count();
await p.shot('turning');
await p.settle(600);
ok('with few things each goes to its row, in one movement', flying >= 2 && (await page.locator('.turning').count()) === 0, flying);
ok('how things are arranged belongs to the canvas only', await page.locator('.rail').isHidden());
let rows = await t.rows();
ok('a row for each thing, what hangs on another one is inside it', rows.map((r) => r.a).join() === 't-soup,t-roof' && /2 at the top, 6 in all/.test(await page.locator('.list-head').first().innerText()), rows);
ok('the columns are those of its kind, then who and when', (await page.locator('.list-cols .head').allInnerTexts()).map((x) => x.trim().toLowerCase()).filter(Boolean).join() === 'name,state,due,hours,who,when', await page.locator('.list-cols .head').allInnerTexts());
for (const a of ['t-roof', 't-sail']) await t.arrow(a);
await p.act('hall', 'EMIT ( CREATE Task ( title "Tie the knots", part_of <t-hooks> ) )');
await page.waitForTimeout(300);
await t.arrow('t-hooks');
rows = await t.rows();
ok('three levels open in place', rows.map((r) => r.deep).join() === '1,1,2,2,2,3,4' && rows.at(-1).name === 'Tie the knots', rows.map((r) => [r.a, r.deep]));
await p.shot('deep');

// ---- it is kept, and nothing on the canvas moved ----
await t.mode('data');
const back = JSON.parse(await t.places());
ok('back on the canvas all stand where they stood', JSON.parse(before).every(([id, x, y, w]) => back.some((b) => b[0] === id && Math.abs(+b[1] + b[3] / 2 - x - w / 2) < 1 && Math.abs(b[2] - y) < 8)), [before, back]);
await t.mode('list');
await page.reload();
await p.settle(700);
await p.go('hall|', 'hall|Task');
ok('which way one looks at a level is kept, for me', (await page.locator('.frame.current .listing').count()) === 1);
await p.go('hall|');
ok('and for that level only', (await page.locator('.frame.current .listing').count()) === 0);

// ---- a space: a section for each kind, or one list by time ----
await t.mode('list');
ok('mixed kinds: a section for each, from the description', (await page.locator('.list-part').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')))).join() === 'task,poll,person,message,call', await page.locator('.list-part').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label'))));
await p.shot('space');
await page.locator('.sift .time').click();
await page.waitForTimeout(200);
rows = await t.rows();
ok('or all in one, the newest first', (await page.locator('.list-part').count()) === 1 && rows[0].a === 'w-2' && rows.length > 8, rows.map((r) => r.a));
await p.shot('by-time');
await page.locator('.sift .time').click();
await page.locator('.list-row', { hasText: 'Mira' }).first().waitFor();
await page.locator('.list-part[aria-label="person"] .list-row', { hasText: 'Lev' }).dblclick();
await p.settle(500);
ok('a double press goes in, as on the canvas', (await p.at()) === 'hall|h-lev', await p.at());
await page.keyboard.press('Escape');
await p.settle(500);
ok('and Esc comes back to the list', (await p.at()) === 'hall|' && (await page.locator('.frame.current .listing').count()) === 1);

// ---- 5, 60 and 3,000 things: the filter on both ----
for (const n of [5, 60, 3000]) {
  await t.hold(`crowd${n}`, n);
  await p.go(`crowd${n}|`, `crowd${n}|Job`);
  await p.settle(500);
  const stood = await t.places();
  const all = n.toLocaleString('en-GB');
  const rope = Math.ceil(n / 7).toLocaleString('en-GB');
  if (n === 3000) {
    ok('more than fits: the list is offered', /of 3,000 stand here/.test(await page.locator('.sift .offer').innerText()));
    await page.locator('.sift .offer .x').click();
    ok('once, and it never switches by itself', (await page.locator('.sift .offer').isHidden()) && (await page.locator('.frame.current .listing').count()) === 0);
  }
  await t.type('rope');
  ok(`${n}, canvas: what does not fit fades, nothing moves, and it says how many of how many`, (await t.count()) === `${rope} of ${all}` && (await t.places()) === stood && (await page.locator('.frame.near.sifted-out').count()) > 0 && (await page.locator('.frame.near:not(.sifted-out) .cap').allInnerTexts()).every((x) => /rope|to \d/.test(x)), await t.count());
  if (n === 60) await p.shot('canvas-sift');
  await t.mode('list');
  ok(`${n}, list: the same filter, what does not fit is not there`, (await t.count()) === `${rope} of ${all}` && (await t.rows()).every((r) => /rope/.test(r.name)));
  await t.pick('state', 'done');
  await t.pick('.size', 'large');
  const want = Array.from({ length: n }, (_, i) => i).filter((i) => i % 7 === 0 && i % 4 === 3 && i % 3 === 0).length;
  ok(`${n}: with a state and a choice of the kind`, (await t.count()) === `${want} of ${all}`, [await t.count(), want]);
  await page.locator('.sift .clear').click();
  await page.waitForTimeout(200);
  ok(`${n}: one press clears it`, (await t.count()) === all, await t.count());
  await t.mode('data');
  ok(`${n}: back on the canvas, all where they were, none faded`, (await t.places()) === stood && (await page.locator('.sifted-out').count()) === 0);
}
await t.mode('list');
ok('3,000 rows: only those that are seen are drawn', (await page.locator('.frame.current .list-row').count()) < 45 && Number(await page.locator('.frame.current .listing').getAttribute('aria-rowcount')) > 2000);
const scroll = await page.evaluate(async () => {
  const l = document.querySelector('.frame.current .listing');
  window.drawn = [];
  const frames = [];
  let last = 0;
  for (let i = 0; i < 90; i++) { l.scrollTop += 170; await new Promise((r) => requestAnimationFrame((x) => { if (last) frames.push(x - last); last = x; r(); })); }
  await new Promise((r) => setTimeout(r, 200));
  frames.sort((a, b) => a - b);
  return { median: frames[45], p95: frames[84], empty: l.querySelectorAll('.waits').length, rows: l.querySelectorAll('.list-row[data-address]').length };
});
ok('and they are there while one scrolls, at 60 frames a second', scroll.median < 17.5 && scroll.empty === 0 && scroll.rows > 15, scroll);
console.log(`     scrolling 3,000: ${scroll.median.toFixed(1)} ms a frame, 95 %: ${scroll.p95.toFixed(1)}`);
await page.evaluate(() => { document.querySelector('.frame.current .listing').scrollTop = 0; });
await t.head('hours');
const hours = async () => (await page.locator('.frame.current .list-row [data-col=hours]').evaluateAll((l) => l.map((e) => [e.parentElement.dataset.at, e.textContent]).sort((a, b) => a[0] - b[0]).map((e) => Number(e[1]))));
const up = await hours();
await t.head('hours');
const down = await hours();
ok('a press on a head sorts, another one turns it around', up[0] === 0 && down[0] === 38 && up.every((x, i) => !i || x >= up[i - 1]) && down.every((x, i) => !i || x <= down[i - 1]), [up.slice(0, 6), down.slice(0, 6)]);
await p.shot('sorted');
await t.head('hours');

// ---- what others write ----
await t.head('name');
await page.evaluate(() => { document.querySelector('.frame.current .listing').scrollTop = 6000; });
await page.waitForTimeout(200);
await page.mouse.move(600, 500);
const under = () => page.evaluate(() => { const r = document.elementFromPoint(600, 500).closest('.list-row'); return [r.dataset.address, Math.round(r.getBoundingClientRect().y)]; });
const was = await under();
await p.act('crowd3000', 'EMIT ( CREATE Job ( title "Job 0 before all others", hours 1 ) )');
await page.evaluate(() => window.browser.world.port.watch && 0);
await page.waitForTimeout(400);
ok('a new thing from elsewhere goes where it belongs, and the row under the pointer stays', JSON.stringify(await under()) === JSON.stringify(was) && (await t.count()) === '3,001', [was, await under(), await t.count()]);
await page.evaluate(() => { document.querySelector('.frame.current .listing').scrollTop = 0; });
await page.waitForTimeout(200);
ok('there it is, in its sorted place', (await t.rows()).slice(0, 3).some((r) => r.name === 'Job 0 before all others'), (await t.rows()).slice(0, 4).map((r) => r.name));
await p.go('crowd5|', 'crowd5|Job');
await t.mode('list');
const small = (await t.rows())[1];
await page.mouse.move(600, small.y + 12);
await page.waitForTimeout(50);
await p.act('crowd5', 'EMIT ( CREATE Job ( title "The newest", hours 1 ) )');
await page.waitForTimeout(400);
ok('also in a short list, that has nothing to scroll by', Math.abs((await t.rows()).find((r) => r.a === small.a).y - small.y) < 1.5, [small, (await t.rows()).find((r) => r.a === small.a)]);

// ---- hands and keys ----
const first = (await t.rows()).find((r) => r.name === 'The newest');
await t.row(first.a).locator('.name').click();
await page.waitForTimeout(350);
await t.row(first.a).locator('.name b').click();
await page.waitForTimeout(450);
await page.locator('.edit.in-row textarea').fill('Written in its row');
await page.keyboard.press('Enter');
await page.waitForTimeout(350);
ok('a value is written where it stands', /Written in its row/.test(await p.tree('crowd5', first.a)) && (await t.rows()).some((r) => r.name === 'Written in its row'));
await page.keyboard.press('Home');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('Shift+ArrowDown');
await page.waitForTimeout(100);
ok('arrows go from row to row, with Shift several are chosen', (await page.locator('.list-row.picked').count()) === 2 && /^2 chosen/.test(await page.locator('.frame.current .list-acts').innerText()), await page.locator('.frame.current .list-acts').innerText());
await p.shot('several');
const n = Number((await p.tree('crowd5', 'Job')).match(/COUNT (\d+)/)[1]);
await page.locator('.frame.current .list-acts [data-act="Delete"]').click();
ok('what all of them offer can be done with all, and it asks once', /Delete 2 things\?/.test(await page.locator('.frame.current .list-acts').innerText()), await page.locator('.frame.current .list-acts').innerText());
await page.locator('.frame.current .list-acts .danger').click();
await page.waitForTimeout(400);
ok('and it is done', Number((await p.tree('crowd5', 'Job')).match(/COUNT (\d+)/)[1]) === n - 2);
await page.locator('.frame.current .listing').focus();
await page.keyboard.type('rope');
await page.waitForTimeout(300);
ok('a letter in the list goes to the filter', (await page.locator('.sift input').inputValue()) === 'rope' && /^\d+ of \d+/.test(await t.count()), [await page.locator('.sift input').inputValue(), await t.count()]);
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
ok('Esc clears it, and the list has the keys again', !/of/.test(await t.count()) && await page.evaluate(() => document.activeElement?.classList.contains('listing')));
await page.keyboard.press('Home');
const [top] = await t.rows();
await page.keyboard.press('Enter');
await p.settle(500);
ok('Enter goes in', (await p.at()) === `crowd5|${top.a}`, [await p.at(), top.a]);
await page.keyboard.press('Escape');
await p.settle(500);
await t.type('rope');
await p.go('crowd5|');
await p.go('crowd5|', 'crowd5|Job');
ok('a filter is not kept: who comes back sees all', !/of/.test(await t.count()), await t.count());
ok('for who can not see it: a grid with a name, rows with their depth, heads that say how it is sorted', await page.evaluate(() => { const l = document.querySelector('.frame.current .listing'); return l.getAttribute('role') === 'treegrid' && /as a list$/.test(l.getAttribute('aria-label')) && [...l.querySelectorAll('.list-row')].every((r) => r.getAttribute('role') === 'row' && r.hasAttribute('aria-level') && [...r.children].every((c) => c.getAttribute('role') === 'gridcell')) && [...l.querySelectorAll('.head[role]')].every((h) => h.hasAttribute('aria-sort')); }));

// ---- a kind that says it is a list ----
await page.evaluate((x) => window.browser.world.hold('ledger', x), crowd('ledger', 9).replace('ARRANGE ( MODE grow,', 'ARRANGE ( SHOW list, MODE grow,').replace('NAME hours, TYPE number', 'NAME hours, TYPE number, COLUMN 1'));
await p.go('ledger|', 'ledger|Job');
ok('the kind can say that it is shown as a list at first, and which column is the first', (await page.locator('.frame.current .listing').count()) === 1 && /^name\s+hours\s+state/i.test((await page.locator('.frame.current .list-cols').innerText()).trim()), await page.locator('.frame.current .list-cols').innerText());
await t.mode('data');
await p.go('ledger|');
await p.go('ledger|', 'ledger|Job');
ok('and I can say otherwise', (await page.locator('.frame.current .listing').count()) === 0);

// ---- home ----
await put(page, 12);
await p.go();
await p.settle(400);
const land = await t.places();
await t.mode('list');
ok('home: the two sides of the line are two sections', (await page.locator('.frame.current .list-part').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')))).join() === 'Only you,Shared with others');
await p.shot('home');
await t.type('coas');
ok('the same field', (await t.count()) === '1 of 13' && (await t.rows()).map((r) => r.name).join() === 'Coasys', await t.count());
await page.keyboard.press('Escape');
const drag = async (name, to) => { const [a, b] = [await page.locator('.frame.current .list-row', { hasText: name }).boundingBox(), await page.locator(`.frame.current .list-part[data-section=${to}] .list-body`).boundingBox()]; await page.mouse.move(a.x + 80, a.y + 15); await page.mouse.down(); await page.mouse.move(a.x + 120, a.y + 60, { steps: 4 }); await page.mouse.move(b.x + 200, b.y + 40, { steps: 8 }); await page.waitForTimeout(60); await p.shot(`home-drag-${to}`); await page.mouse.up(); await page.waitForTimeout(300); };
await drag('Notebook', 'out');
ok('a row pulled into the other section asks, as the line does', /“Notebook” can not be shared from here/.test(await page.locator('dialog.land-question').innerText()));
await page.locator('[data-back]').click();
await drag('Coasys', 'mine');
ok('both ways', /can not become only yours/.test(await page.locator('dialog.land-question').innerText()));
await page.locator('[data-back]').click();
await page.waitForTimeout(500);
await t.mode('data');
ok('and back on the land all are where they were', (await t.places()) === land, [land.slice(0, 160), (await t.places()).slice(0, 160)]);
await t.type('garden');
ok('on the land what does not fit fades too', (await page.locator('.frame.near.sifted-out').count()) === 12 && (await t.count()) === '1 of 13', await t.count());
await p.shot('home-sift');
await page.keyboard.press('Escape');
ok('no errors in the page', !p.errors.length, p.errors);

// ---- to be read in both looks, and on a phone ----
for (const [size, name] of [[BIG, 'd'], [{ width: 390, height: 844 }, 'm']]) for (const look of ['dark', 'light']) {
  const q = await open(size, look, `list-${name}-${look}-`, name === 'm' ? { hasTouch: true, isMobile: true } : {});
  const u = tools(q);
  await put(q.page, 12);
  await u.hold('crowd', 200);
  const bad = [];
  for (const path of [[], ['hall|'], ['hall|', 'hall|Task'], ['crowd|', 'crowd|Job']]) {
    await q.go(...path);
    if (name === 'm') await lookAs(q.page, 'list'), await q.settle(600);
    else await u.mode('list');
    if (path.length === 2) await u.row(path[0] === 'hall|' ? 't-roof' : 'j0').click(), await q.page.waitForTimeout(350);
    if (path[0] === 'crowd|') await q.page.evaluate(() => window.browser.strip.open('rope')), await q.page.waitForTimeout(400);
    if (path[0] === 'crowd|') { const seen = await q.page.evaluate(() => ['.sift output', '.sift .clear'].every((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.width > 0 && r.right <= document.querySelector('.sift .box').getBoundingClientRect().right && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(s); })); if (!seen) bad.push('how many of how many is not seen'); }
    const w = await written(q.page);
    bad.push(...w.filter((x) => x.size < 10.9 || (!x.off && x.contrast < (x.size >= 24 ? 3 : 4.5))).map((x) => ({ path: path.at(-1), ...x })));
    if (!(await q.page.evaluate(() => { const l = document.querySelector('.frame.current .listing'); return l.scrollWidth <= l.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }))) bad.push([path, 'too wide']);
    await q.shot(`${path.at(-1)?.replace(/\W+/g, '-') ?? 'home'}`);
  }
  ok(`${name}, ${look}: all of it can be read, and nothing is wider than the window`, !bad.length, bad.slice(0, 5));
  if (name === 'm' && look === 'dark') {
    await q.go('hall|');
    await u.row('t-roof').locator('.go').tap();
    await q.settle(600);
    ok('phone: the arrow at the end of a row goes in', (await q.at()) === 'hall|t-roof', await q.at());
  }
  ok(`${name}, ${look}: no errors`, !q.errors.length, q.errors);
  await q.page.context().close();
}
await browser.close();
end();
