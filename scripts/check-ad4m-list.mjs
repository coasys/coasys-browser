/**
 * The list over a real executor (`ad4m-world.mjs start`, then `world-write.mjs` and `world-places.mjs`): 400 records of one kind, what is asked and
 * how often, the filter answered by the executor, sorting, a flow's state that it can not be asked for, a record written by another client.
 *
 *   AD4M_WORLD=… PORT=… node scripts/check-ad4m-list.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, sourceOf } from './lib.mjs';
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const outside = new Ad4mClient(world.url, world.admin);
const browser = await launch();
const p = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { url: world.url, token: world.write, shots: process.argv[2], name: 'ad4m-list-', shut: true });
const { page } = p;
const R = sourceOf(world, world.spaces.river.uuid);
const rows = () => page.locator('.frame.current .list-row[data-address]').evaluateAll((l) => l.map((r) => ({ a: r.dataset.address, at: Number(r.dataset.at), text: r.innerText.replace(/\s+/g, ' '), name: r.querySelector('b').textContent })).sort((x, y) => x.at - y.at));
const count = () => page.locator('.sift output').innerText();
const queries = () => page.evaluate(() => window.browser.traffic.sent['perspective.modelQuery'] ?? 0);
const until = (f, arg) => p.until(f, arg, 10000);
await until((s) => window.browser.world.links('home').some((l) => l.child === `${s}|`), R);
await p.go(`${R}|`, `${R}|Observation`);
await p.settle(800);
let was = await queries();
await page.evaluate(() => window.browser.mode('list'));
await until(() => document.querySelectorAll('.frame.current .list-row[data-address]').length > 15);
await p.settle(400);
ok('400 records as rows, a page of them asked for', (await count()) === '400' && (await rows()).length > 15 && (await queries()) - was <= 4, [await count(), (await queries()) - was]);
ok('columns from its shape', /clear level place/i.test((await page.locator('.list-cols').innerText()).replace(/\s+/g, ' ')), await page.locator('.list-cols').innerText());
await p.shot('river');
was = await queries();
await page.evaluate(() => { document.querySelector('.frame.current .listing').scrollTop = 38 * 300; });
await until(() => [...document.querySelectorAll('.frame.current .list-row[data-address]')].some((r) => Number(r.dataset.at) > 305));
await page.waitForTimeout(500);
ok('scrolled far down: only that page is asked for', (await rows()).length > 15 && (await queries()) - was <= 4, (await queries()) - was);
was = await queries();
await page.evaluate(() => window.browser.strip.open('heron'));
await until(() => /^\d+ of 400/.test(document.querySelector('.sift output').textContent));
ok('words are a question to the executor: 80 of 400, without reading all', (await count()) === '80 of 400' && (await rows()).every((r) => /Heron/.test(r.name)) && (await queries()) - was <= 6, [await count(), (await queries()) - was]);
await page.locator('.sift select[name=".clear"]').selectOption('false');
await until(() => /^20 of 400/.test(document.querySelector('.sift output').textContent));
ok('and a yes or no field with them', (await count()) === '20 of 400', await count());
await p.shot('sift');
await page.locator('.sift .clear').click();
await until(() => document.querySelector('.sift output').textContent === '400');
await page.locator('.frame.current .list-cols button', { hasText: /^level/i }).click();
await page.locator('.frame.current .list-cols button', { hasText: /^level/i }).click();
await page.waitForTimeout(900);
const levels = await page.locator('.frame.current .list-row[data-address] [data-col=level]').evaluateAll((l) => l.map((e) => [Number(e.parentElement.dataset.at), Number(e.textContent)]).sort((a, b) => a[0] - b[0]).map((e) => e[1]));
ok('sorted by the executor', levels.length > 15 && levels[0] === 1.2 && levels.every((x, i) => !i || x <= levels[i - 1]), levels.slice(0, 8));
await page.locator('.frame.current .list-cols button', { hasText: /^level/i }).click();
await page.waitForTimeout(700);
await page.evaluate(() => { document.querySelector('.frame.current .listing').scrollTop = 380; });
await page.waitForTimeout(500);
await page.mouse.move(600, 520);
await page.waitForTimeout(80);
const under = () => page.evaluate(() => { const r = document.elementFromPoint(600, 520).closest('.list-row'); return [r?.dataset.address, Math.round(r?.getBoundingClientRect().y)]; });
const [row, y] = await under();
const space = (await outside.perspective.all()).find((x) => x.uuid === world.spaces.river.uuid);
await space.mutate([{ op: 'create', class: 'Observation', id: 'river://observation-new', values: { title: 'Heron, the newest', level: 0.5, clear: true } }]);
ok('another client writes one: it is counted', await until(() => document.querySelector('.sift output').textContent === '401'), await count());
await page.waitForTimeout(600);
const [row2, y2] = await under();
ok('and the row under the pointer stays where it is', row === row2 && Math.abs(y - y2) <= 1, [[row, y], [row2, y2]]);
await page.evaluate(() => { document.querySelector('.frame.current .listing').scrollTop = 0; });
await page.waitForTimeout(400);
ok('it is there, at the top', (await rows())[0]?.name === 'Heron, the newest', (await rows())[0]);

// ---- a flow: the executor can not be asked for the state ----
const hall = Object.entries(world.spaces).find(([k]) => /hall/i.test(k));
if (hall) {
  const H = sourceOf(world, hall[1].uuid);
  await p.go(`${H}|`, `${H}|Task`);
  await p.settle(800);
  await page.evaluate(() => window.browser.mode('list'));
  await until(() => document.querySelectorAll('.frame.current .list-row[data-address]').length > 1);
  // Nobody has begun with any of them. The next step of a thing is offered when its row is chosen.
  await page.locator('.frame.current .list-row', { hasText: 'Soup' }).locator('.name').click();
  await until(() => [...document.querySelectorAll('.frame.current .list-acts button')].some((b) => b.dataset.act === 'begin'));
  await page.locator('.frame.current .list-acts [data-act=begin]').click();
  ok('a step taken from the list, and the state stands in the row', await until(() => [...document.querySelectorAll('.frame.current .list-row .st')].some((e) => e.textContent === 'under way')), await rows());
  const arrow = page.locator('.frame.current .list-row button.arrow').first();
  if (await arrow.count()) { const n = (await rows()).length; await arrow.click(); await page.waitForTimeout(300); ok('what hangs on it opens under it', (await rows()).length > n, await rows()); }
  const states = await page.locator('.sift select[name=state] option').allInnerTexts();
  await page.locator('.sift select[name=state]').selectOption('under way');
  await page.waitForTimeout(700);
  ok('filtered by it over what came', /^\d of \d+$/.test(await count()) && (await rows()).every((r) => /under way/.test(r.text)) && (await rows()).some((r) => r.name === 'Soup for Saturday'), [states, await count()]);
  await p.shot('state');
}
ok('no errors in the page', !p.errors.length, p.errors);
await browser.close();
outside.close();
end();
