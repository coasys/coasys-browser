/**
 * A link to one thing: copied at a chosen thing, it leads somebody in the place there with that thing chosen; somebody who is not in
 * it is asked to join first; without a sign-in it is remembered through it. And after a reload one stands where one was, with the
 * same thing chosen. Over `people-world.mjs` and `world-who.mjs`.
 *
 *   PORT=… AD4M_WORLD=… node scripts/check-link.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { Ad4mClient, base, counter, launch, onThisPage, person, poll, sourceOf } from './lib.mjs';
const { Perspective } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const browser = await launch();
const shots = process.argv[2];
const open = async (n) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  return person(context, { ...world[n], one: true, shut: true, strip: true, shots, name: `${n}-` });
};
const [ONE, TWO] = ['The map can be read', 'The tree has lines'];
const at = (n) => `${sourceOf(world[n], n === 'mira' ? world.who.uuid : world.who.yuki)}|`;
/** Where one is, and what is chosen: in words. */
const stands = (p) => p.page.evaluate(() => { const b = window.browser; if (!b) return null; const { world, plane, hands } = b; return { level: plane.current, home: plane.current === world.root, mode: world.modeOf(plane.current), chosen: hands.chosen ? world.label(hands.chosen).name : '', panel: document.querySelector('.inspector:not([hidden]) h2')?.textContent ?? '' }; });
const there = (p, chosen, ms = 40000) => poll(async () => { const s = await stands(p); return s && !s.home && s.chosen === chosen && s.panel === chosen; }, ms);
/** A new load of the page in the same tab. */
// The empty page between two loads has no store, and the script of the checks that writes into it says so.
const own = (errors) => errors.filter((e) => !/Access is denied for this document/.test(e));
const load = async (p, url) => { await p.page.goto('about:blank'); await p.page.goto(url); await p.page.waitForFunction(() => window.browser, null, { timeout: 30000 }); };
const things = (p) => p.until(() => window.browser.world.map(window.browser.plane.current)?.things.length >= 4, null, 30000);

const mira = await open('mira');
await mira.go(at('mira'));
await things(mira);
await mira.settle(1500);
const choose = async (p, name) => { await p.page.evaluate((n) => { const { world, plane, map, hands } = window.browser; const t = world.map(plane.current).things.find((x) => x.name === n); map.show(t.id); hands.choosing(t.id); }, name); await p.settle(900); };
await choose(mira, TWO);
const copy = mira.page.locator('.inspector button[data-link]');
ok('beside a chosen thing: “Copy link”', await copy.isVisible().catch(() => false) && (await copy.innerText()) === 'Copy link');
await copy.click().catch(() => {});
const copied = await mira.page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
const link = onThisPage(copied);
const url = (() => { try { return new URL(link); } catch { return undefined; } })();
const held = new URLSearchParams(url?.hash.slice(1) ?? '');
ok('it is a link to the app, with the place and the thing and no token', copied.startsWith('https://app.coasys.app/#') && !url.search && [...held.keys()].sort().join() === 'thing,to' && held.get('to').startsWith('neighbourhood://') && held.get('thing') === 'soa://two' && ![world.mira.token, world.mira.admin].some((t) => t && link.includes(t)), link);
ok('and it says who can use it', await mira.until(() => /copied.*can join/i.test(document.querySelector('.saying:not([hidden])')?.innerText ?? '')), await mira.page.locator('.saying').innerText());

// Somebody who is in the place, at another node.
const yuki = await open('yuki');
await load(yuki, link || base);
ok('opened by somebody in the place, it leads there with the thing chosen', await there(yuki, TWO), await stands(yuki));
ok('and the link is gone from the address bar', !(await yuki.page.evaluate(() => location.hash.includes('thing='))));
await yuki.shot('1-led');
await load(mira, `${base}/`);
await poll(async () => (await stands(mira))?.home, 10000);
await mira.page.evaluate((h) => { location.hash = h; }, url?.hash ?? '');
ok('put into the address bar of the open page, it leads there too', await there(mira, TWO), await stands(mira));

// After a reload one stands where one was.
await things(yuki);
await choose(yuki, ONE);
const place = (await stands(yuki)).level;
await yuki.page.reload();
await yuki.page.waitForFunction(() => window.browser, null, { timeout: 30000 });
ok('after a reload one is in the same place, with the same thing chosen', await there(yuki, ONE) && (await stands(yuki)).level === place, await stands(yuki));
await yuki.page.locator('.viewswitch [data-way=list]').click();
await yuki.settle(900);
await yuki.page.reload();
await yuki.page.waitForFunction(() => window.browser, null, { timeout: 30000 });
ok('and in the list, when one was in the list', await poll(async () => { const s = await stands(yuki); return s && !s.home && s.mode === 'list'; }, 30000), await stands(yuki));
await yuki.settle(500);
await yuki.page.locator('.viewswitch [data-way=map]').click();
await yuki.settle(500);
await yuki.page.evaluate((n) => { const { plane, world } = window.browser; return plane.enter(world.map(plane.current).things.find((x) => x.name === n).id); }, ONE);
await yuki.settle(1300);
await yuki.page.locator('.viewswitch [data-way="view:record"]').click();
await yuki.settle(700);
const open_ = () => yuki.page.evaluate(() => [window.browser.plane.current, window.browser.map.viewing ?? '', (document.querySelector('.map-place[data-held] .live')?.innerText ?? '').length > 20].join());
const withRecord = await open_();
await yuki.page.reload();
await yuki.page.waitForFunction(() => window.browser, null, { timeout: 30000 });
ok('and with the record open, when that was open', /,record,true$/.test(withRecord) && (await poll(async () => (await open_()) === withRecord, 30000)), [withRecord, await open_()]);
await load(yuki, `${base}/`);
await yuki.page.waitForTimeout(4000);
ok('a page that is opened anew, and not reloaded, begins at home', (await stands(yuki))?.home, await stands(yuki));

// Somebody who is not in it.
const tomas = await open('tomas');
const outside = new Ad4mClient(world.tomas.url, world.tomas.token);
const shared = held.get('to');
const recordOpen = async () => (await outside.perspective.all()).some((x) => x.sharedUrl === shared);
ok('who is not in the place is not in it', !(await recordOpen()));
await load(tomas, link || base);
const asked = () => tomas.page.locator('dialog.goto[open]');
ok('the link asks to join first', await asked().waitFor({ timeout: 30000 }).then(() => true, () => false));
await tomas.shot('2-asked');
await asked().locator('button.no').click().catch(() => {});
await tomas.page.waitForTimeout(2000);
ok('“Not now” joins nothing', !(await recordOpen()) && (await stands(tomas))?.home, await stands(tomas));
await load(tomas, `${base}/`);
await tomas.page.waitForTimeout(3000);
ok('and it is not asked again', !(await asked().count()));
await load(tomas, link || base);
await asked().waitFor({ timeout: 30000 }).catch(() => {});
await asked().locator('button.yes').click().catch(() => {});
ok('“Join” joins and leads there, chosen', await there(tomas, TWO, 120000), [await stands(tomas), await tomas.page.locator('.saying').innerText().catch(() => '')]);
ok('and now they are in it', await recordOpen());
await tomas.shot('3-joined');

// Without a sign-in.
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(link || base);
ok('without a sign-in the sign-in opens, and says that the link is waiting', await page.waitForFunction(() => /link/i.test(document.querySelector('.ad4m dialog[open] .waiting')?.innerText ?? ''), null, { timeout: 20000 }).then(() => true, () => false), await page.evaluate(() => document.querySelector('.saying')?.innerText));
await page.screenshot({ path: shots ? `${shots}/anon-4.png` : undefined });
ok('the link is out of the address bar and kept for the tab', await page.evaluate(() => !location.hash && JSON.parse(sessionStorage.getItem('goto') ?? 'null')?.thing === 'soa://two'));
// The sign-in: in the build of the checks by an address and a token.
await page.goto('about:blank');
await page.goto(`${base}/#ad4m=${world.yuki.url}&token=${world.yuki.token}`);
await page.waitForFunction(() => window.browser, null, { timeout: 30000 });
ok('after the sign-in it leads there', await there({ page }, TWO), await stands({ page }));
await load({ page }, `${base}/#${new URLSearchParams({ to: shared ?? '', thing: 'soa://nothing' })}`);
ok('a thing that is not there: it says so, in the place', await page.waitForFunction(() => /not here/.test(document.querySelector('.saying:not([hidden])')?.innerText ?? ''), null, { timeout: 60000 }).then(() => true, () => false) && !(await stands({ page }))?.home, [await stands({ page }), await page.evaluate(() => document.querySelector('.saying')?.innerText)]);
// ---- to the place itself: what “Invite” copies ----

const invited = `${base}/#${new URLSearchParams({ to: shared ?? '' })}`;
await load(mira, `${base}/`);
await mira.go(at('mira'));
await mira.page.locator('.bar [data-invite]').click();
const given = await mira.page.locator('.bar-ask input').inputValue();
ok('“Invite” gives a link to the app, with the place alone', given.startsWith('https://app.coasys.app/#') && onThisPage(given) === invited, given);
await load(yuki, onThisPage(given) || base);
const inPlace = async (p) => { const s = await stands(p); return Boolean(s && !s.home && !s.chosen); };
ok('who is in it goes there, and is not asked', await poll(() => inPlace(yuki), 40000) && !(await yuki.page.locator('dialog.goto[open]').count()), await stands(yuki));

// A place nobody but Mira is in yet: by the link, and by pasting it.
const mc = new Ad4mClient(world.mira.url, world.mira.admin);
const fresh = async (name) => {
  const own = await mc.perspective.add(name);
  const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  return mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
};
const isIn = async (to) => (await outside.perspective.all()).some((x) => x.sharedUrl === to);
const toPlace = (to) => `${base}/#${new URLSearchParams({ to })}`;
const [walk, paste] = [await fresh('Night walk'), await fresh('Tool shed')];
await load(tomas, toPlace(walk));
await asked().waitFor({ timeout: 30000 }).catch(() => {});
const words = await asked().innerText().catch(() => '');
ok('who is not in it is asked, about the place and about nothing that was sent', /leads into a place/.test(words) && /you are in it/.test(words) && !/was sent/.test(words), words);
await tomas.shot('4-asked-place');
await asked().locator('button.yes').click().catch(() => {});
ok('“Join” joins and leads into the place', await poll(() => isIn(walk), 120000) && await poll(() => inPlace(tomas), 120000), [await stands(tomas), await tomas.page.locator('.saying').innerText().catch(() => '')]);
await load(tomas, `${base}/`);
await poll(async () => (await stands(tomas))?.home, 10000);
await tomas.page.locator('.land-words [data-make="join"]').click();
await tomas.page.locator('.land-ask :is(textarea, input)').first().fill(` https://app.coasys.app/#${new URLSearchParams({ to: paste })} `);
await tomas.page.keyboard.press('Enter');
ok('the whole link pasted into “Join with a link” joins too', await poll(() => isIn(paste), 120000), await tomas.page.locator('.land-words').innerText());

// Without a sign-in a link to a place is kept as well.
const bare = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await bare.goto(invited);
ok('without a sign-in it is kept for the tab', await bare.waitForFunction(() => !location.hash && JSON.parse(sessionStorage.getItem('goto') ?? 'null')?.to, null, { timeout: 20000 }).then(() => true, () => false));
await bare.goto('about:blank');
await bare.goto(`${base}/#ad4m=${world.yuki.url}&token=${world.yuki.token}`);
await bare.waitForFunction(() => window.browser, null, { timeout: 30000 });
ok('and followed after the sign-in', await poll(() => inPlace({ page: bare }), 40000), await stands({ page: bare }));

ok('no mistakes on the pages', ![mira, yuki, tomas].some((p) => own(p.errors).length) && !own(errors).length, [mira.errors, yuki.errors, tomas.errors, errors]);
await browser.close();
end();
