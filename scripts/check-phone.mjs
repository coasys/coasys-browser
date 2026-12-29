/**
 * A shared place on a phone: its name can be read in the bar, the button to invite lies under nothing, and the colours beside a chosen
 * thing cover neither a card nor a name. Two nodes, so that somebody else is here.
 *
 *   PORT=… AD4M_WORLD=… node scripts/check-phone.mjs [folder for pictures]      (the world of `people-world.mjs`)
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const { Literal, Perspective } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));
const shots = process.argv[2];
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));
const NAME = 'Garden party';
const own = await mc.perspective.add(NAME);
const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: NAME }));
const url = await mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
const said = (predicate, word) => ({ source: `ad4m://obj/${own.uuid}`, predicate, target: Literal.from(word).toUrl() });
await mc.perspective.addLinks(own.uuid, [{ source: `ad4m://obj/${own.uuid}`, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', NAME), said('we://uuid', own.uuid), said('we://url', url.replace('neighbourhood://', ''))]);
const theirs = await yc.neighbourhood.joinFromUrl(url);

const browser = await launch();
const at = { mira: sourceOf(world.mira, own.uuid), yuki: sourceOf(world.yuki, theirs.uuid) };
const open = async (name, how) => person(await browser.newContext(how), { url: world[name].url, token: world[name].token, shots, name: `${name}-`, shut: true, one: true, strip: true });
const phone = await open('mira', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const other = await open('yuki', { viewport: { width: 1440, height: 900 } });
const { page } = phone;
await Promise.all([phone.go(`${at.mira}|`), other.go(`${at.yuki}|`)]);
/** Both themes. */
const both = async (name) => {
  await phone.shot(`${name}-dark`);
  if (!shots) return;
  await page.evaluate(() => window.browser.look.choose('glow-light'));
  await page.waitForTimeout(500);
  await phone.shot(`${name}-light`);
  await page.evaluate(() => window.browser.look.choose('system'));
  await page.waitForTimeout(300);
};

await poll(async () => (await page.locator('.emptyplace:not([hidden]) .card').count()) === 4, 30000);
await page.locator('.emptyplace .card[data-bundle=affairs]').click();
await page.locator('dialog.trust button[name=do]').click();
const first = page.locator('.emptyplace .edit.first textarea');
await first.fill('We have a garden party');
await first.press('Enter');
const things = () => page.evaluate(() => window.browser.world.map(window.browser.plane.current)?.things.map((t) => t.name) ?? []);
await poll(async () => (await things()).length === 1, 20000);
for (const words of ['There is music', 'The garden is ready', 'Everybody has eaten']) {
  await page.evaluate(() => { const { world, plane, map } = window.browser; map.choose(world.map(plane.current).things.find((t) => t.name === 'We have a garden party').id); });
  await page.locator('.inspector .quick').click();
  await page.locator('.writer textarea').fill(words);
  await page.locator('.writer [data-key=Esc]').tap();
  await poll(async () => (await things()).includes(words), 20000);
}
// What was written last is chosen a moment after it came.
await poll(() => page.evaluate(() => Boolean(window.browser.hands.chosen)), 4000);
await page.waitForTimeout(600);
await page.evaluate(() => window.browser.hands.choosing());
await poll(() => page.evaluate(() => Boolean(document.querySelector('.whohere:not([hidden]) button'))), 20000);
await phone.settle(1500);
await both('p-place');

const name = await page.evaluate(() => { const b = document.querySelector('.bar [data-here] span'); return b && { text: b.textContent, cut: b.scrollWidth > b.clientWidth + 1, wide: Math.round(b.getBoundingClientRect().width) }; });
ok('the bar says the whole name of the place', name?.text === NAME && !name.cut, name);
ok('and nothing of the bar is outside of the window', await page.evaluate(() => [...document.querySelectorAll('.bar button, .bar we-button')].filter((e) => e.getClientRects().length).every((e) => e.getBoundingClientRect().right <= innerWidth + 0.5)));
const invite = () => page.evaluate(() => {
  const b = document.querySelector('.bar [data-invite]');
  if (!b) return 'no button';
  const r = b.getBoundingClientRect();
  return [0.1, 0.5, 0.9].flatMap((x) => [0.15, 0.5, 0.85].map((y) => document.elementFromPoint(r.x + r.width * x, r.y + r.height * y))).filter((e) => e !== b && !b.contains(e)).map((e) => e?.closest('[class]')?.className ?? String(e));
});
ok('the row at the bottom shows all it has, Undo too', await page.evaluate(() => [...document.querySelectorAll('.tools button')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })), await page.evaluate(() => [...document.querySelectorAll('.tools button')].map((b) => [b.title, Math.round(b.getBoundingClientRect().right)])));
ok('the button to invite lies under nothing', (await invite()).length === 0, await invite());
// The sign of how it is shared, then Invite, then the chat.
const order = () => page.evaluate(() => ['[data-how]', '[data-invite]', '[data-talk]', '[data-about]'].map((s) => { const r = document.querySelector(`.bar ${s}`)?.getBoundingClientRect(); return r ? [s, Math.round(r.left), Math.round(r.right), Math.round(r.height), innerWidth] : [s]; }));
const row = await order();
ok('at the right: the sign, Invite, the chat, About, one after the other in one line', row.every((x, i) => x.length === 5 && x[2] <= x[4] + 0.5 && (!i || x[1] >= row[i - 1][2] - 0.5)), row);
await page.locator('.bar [data-invite]').click();
ok('the link hangs under the bar, within the window', await page.evaluate(() => { const b = document.querySelector('.bar-ask'); const r = b?.getBoundingClientRect(); return Boolean(r) && r.left >= 0 && r.right <= innerWidth && r.top >= document.querySelector('.bar').getBoundingClientRect().bottom; }));
await both('p-invite');
await page.locator('.bar [data-invite]').click();
ok('a second press puts it away', (await page.locator('.bar-ask').count()) === 0);

await page.evaluate(() => { const { world, plane, map } = window.browser; map.choose(world.map(plane.current).things.find((t) => t.name === 'The garden is ready').id); });
await phone.settle(1800);
await both('p-chosen');
const covered = await page.evaluate(() => {
  const strip = document.querySelector('.map-strip');
  if (!strip || strip.hidden) return 'no colours';
  const s = strip.getBoundingClientRect();
  const hits = (r) => Math.min(r.right, s.right) - Math.max(r.x, s.x) > 2 && Math.min(r.bottom, s.bottom) - Math.max(r.y, s.y) > 2;
  const { map } = window.browser;
  const host = document.querySelector('.stage').getBoundingClientRect();
  return [...[...document.querySelectorAll('.map-near button')].filter((e) => hits(e.getBoundingClientRect())).map((e) => e.innerText.replace(/\s+/g, ' ')), ...[...map.said].filter(([, b]) => hits({ x: b[0] + host.x, y: b[1] + host.y, right: b[2] + host.x, bottom: b[3] + host.y })).map(([id]) => id.split('|')[1])];
});
ok('the colours cover no card and no name', Array.isArray(covered) && !covered.length, covered);
ok('no mistakes on the page', !phone.errors.length, phone.errors);
await browser.close();
end();
