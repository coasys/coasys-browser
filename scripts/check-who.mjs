/**
 * Who takes it: beside a chosen state the faces of the people of the place, one press, and the face stands at the state on the map, in
 * the tree and in the list, for the other person at once. Over `people-world.mjs` and `world-who.mjs`.
 *
 *   PORT=… AD4M_WORLD=… node scripts/check-who.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const browser = await launch();
const open = async (n) => person(await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }), { ...world[n], one: true, shut: true, strip: true, shots: process.argv[2], name: `${n}-` });
const at = (n) => `${sourceOf(world[n], n === 'mira' ? world.who.uuid : world.who.yuki)}|`;
const [mira, yuki] = [await open('mira'), await open('yuki')];
for (const [p, n] of [[mira, 'mira'], [yuki, 'yuki']]) await p.go(at(n)), await p.until(() => window.browser.world.map(window.browser.plane.current)?.things.length >= 4, null, 20000), await p.settle(1200);
const outside = new Ad4mClient(world.mira.url, world.mira.admin);
const [ONE, TWO, THREE] = ['The map can be read', 'The tree has lines', 'Loose notes wait at the edge'];
const space = (await outside.perspective.all()).find((x) => x.uuid === world.who.uuid);
/** What the node holds as `assignee` of a state. */
const held = async (id) => (await outside.perspective.queryLinks(space.uuid, { source: `soa://${id}`, predicate: 'soa://assignee' })).map((l) => decodeURIComponent(l.data.target.replace(/^literal:(\/\/)?string:/, '')));

const id = (p, name) => p.page.evaluate((n) => { const { world, plane } = window.browser; return world.map(plane.current).things.find((t) => t.name === n)?.id; }, name);
/** A press on a thing of the map. */
async function choose(p, name) {
  // Escape with nothing chosen would leave the place.
  if (await p.page.evaluate(() => Boolean(window.browser.hands.chosen))) await p.page.keyboard.press('Escape'), await p.settle(400);
  const xy = await p.page.evaluate((n) => { const { world, plane, map } = window.browser; const i = world.map(plane.current).things.findIndex((t) => t.name === n); const s = map.spots(); const r = document.querySelector('.stage').getBoundingClientRect(); return [s.x[i] + r.x, s.y[i] + r.y]; }, name);
  await p.page.mouse.click(...xy);
  await p.settle(900);
}
const offered = (p) => p.page.evaluate(() => { const e = document.querySelector('.map-strip:not([hidden]) .takes'); return e && { word: e.querySelector('.ask')?.textContent ?? '', who: [...e.querySelectorAll('button[data-who]')].map((b) => ({ name: b.getAttribute('aria-label'), on: b.getAttribute('aria-pressed') === 'true' })) }; });
const press = (p, name) => p.page.locator(`.map-strip .takes button[data-who][aria-label="${name}"]`).click();
/** The face at a thing on the map: whose it is, and whether it stands beside that thing. */
const face = async (p, name) => { const it = await id(p, name); return p.page.evaluate((i) => { const e = [...document.querySelectorAll('.map-takes .taker')].find((x) => x.dataset.of === i && x.getClientRects().length && x.style.visibility !== 'hidden'); if (!e) return null; const { map, world, plane } = window.browser; const k = world.map(plane.current).things.findIndex((t) => t.id === i); const s = map.spots(); const r = document.querySelector('.stage').getBoundingClientRect(); const q = e.getBoundingClientRect(); const card = !s.m.box?.w[k] && [...document.querySelectorAll('.map-near > button')].find((b) => b.querySelector('b')?.textContent === world.map(plane.current).things[k].name)?.getBoundingClientRect(); const box = s.m.box?.w[k] ? [s.m.box.w[k] * s.r[k] / s.m.r[k], s.m.box.h[k] * s.r[k] / s.m.r[k]] : [s.r[k] * 2, s.r[k] * 2]; return { name: e.title, near: card ? Math.abs(q.right - card.right) <= 14 && Math.abs(q.y - card.y) <= 14 : Math.abs(q.x + q.width / 2 - r.x - s.x[k]) <= box[0] / 2 + 14 && Math.abs(q.y + q.height / 2 - r.y - s.y[k]) <= box[1] / 2 + 14 }; }, it); };
const faces = async (p, name, who) => { const f = await face(p, name); return who ? f?.name === who && f.near : f === null; };

await choose(mira, TWO);
const first = await offered(mira);
ok('beside a chosen state: “Who?” with the people of the place, my own face first, none taken', first?.word === 'Who?' && first.who[0]?.name === 'Mira Okafor' && first.who.some((w) => w.name === 'Yuki Tanaka') && !first.who.some((w) => w.on), first);
await mira.shot('1-asked');
ok('and the slip, which nobody takes, has no such thing', await (async () => { await choose(mira, 'The ladder is in the shed'); const o = await offered(mira); await choose(mira, TWO); return !o; })());
ok('nothing stands at it yet', await faces(mira, TWO, null));
await press(mira, 'Mira Okafor');
ok('one press, and my face stands at the state', await poll(() => faces(mira, TWO, 'Mira Okafor')), await face(mira, TWO));
ok('and for the other one too', await poll(() => faces(yuki, TWO, 'Mira Okafor'), 15000), await face(yuki, TWO));
ok('it is written as We writes it: the name, as text', JSON.stringify(await held('two')) === '["Mira Okafor"]', await held('two'));
ok('and beside the state it is pressed', (await offered(mira))?.who.find((w) => w.name === 'Mira Okafor')?.on, await offered(mira));
await mira.shot('2-taken');

await mira.page.locator('.map-legend .place button', { hasText: 'Tree' }).click();
await mira.settle(1500);
ok('in the tree it stands at the box', await poll(() => faces(mira, TWO, 'Mira Okafor')), await face(mira, TWO));
await mira.shot('3-tree');
await mira.page.locator('.map-legend .place button', { hasText: 'Round' }).click();
await mira.settle(1500);

// Filters.
const faded = (p) => p.page.evaluate(() => { const { world, plane } = window.browser; const out = world.siftedOut(plane.current); return world.map(plane.current).things.filter((t, i) => out && !out[i]).map((t) => t.name).sort().join('|'); });
const filter = async (p, value) => { if (!(await p.page.locator('.sift select[name=who]').isVisible())) await p.page.locator('.sift .show').click(); await p.page.locator('.sift select[name=who]').selectOption(value); await p.settle(800); };
await filter(mira, 'mine');
ok('“Mine” leaves what I have taken', await poll(async () => (await faded(mira)) === TWO), await faded(mira));
await mira.shot('4-mine');
await filter(mira, 'nobody');
ok('“Nobody has it” leaves the others', await poll(async () => { const l = (await faded(mira)).split('|'); return l.includes(ONE) && l.includes(THREE) && !l.includes(TWO); }), await faded(mira));
await mira.page.locator('.sift .clear').click();
await filter(yuki, 'mine');
ok('for the other one nothing is theirs', await poll(async () => (await faded(yuki)) === ''), await faded(yuki));
await yuki.page.locator('.sift .clear').click();

// The list.
await mira.page.locator('.bar [data-mode=list]').click();
await mira.settle(900);
const rows = () => mira.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.list-row')].map((r) => [r.querySelector('.name b')?.textContent, r.querySelector('.name .taker')?.title ?? ''])));
ok('in the list the face stands in its row, and in no other', await poll(async () => { const r = await rows(); return r[TWO] === 'Mira Okafor' && r[ONE] === ''; }), await rows());
await mira.shot('5-list');
await filter(mira, 'mine');
ok('and “Mine” leaves that row alone in the list', await poll(async () => Object.keys(await rows()).join('|') === TWO), await rows());
await mira.page.locator('.sift .clear').click();
await mira.page.locator('.bar [data-mode=data]').click();
await mira.settle(1500);

// The other one gives it to themselves, and takes it off again.
await choose(yuki, TWO);
ok('the other one sees whose it is, their own face still first', await poll(async () => { const o = await offered(yuki); return o?.who[0]?.name === 'Yuki Tanaka' && o.who.find((w) => w.name === 'Mira Okafor')?.on; }), await offered(yuki));
await press(yuki, 'Yuki Tanaka');
ok('one press takes it over, for both', await poll(async () => (await faces(yuki, TWO, 'Yuki Tanaka')) && (await faces(mira, TWO, 'Yuki Tanaka')), 15000), [await face(yuki, TWO), await face(mira, TWO)]);
await press(yuki, 'Yuki Tanaka');
ok('pressed again it is taken off, for both', await poll(async () => (await faces(yuki, TWO, null)) && (await faces(mira, TWO, null)), 15000), [await face(yuki, TWO), await face(mira, TWO)]);
ok('and the node holds no name', (await held('two')).every((v) => !v), await held('two'));

// What We, or a model, wrote: a name as it was said.
await space.mutate([{ op: 'update', id: 'soa://one', class: 'StateOfAffair', set: { assignee: 'yuki' } }, { op: 'update', id: 'soa://three', class: 'StateOfAffair', set: { assignee: 'James' } }]);
ok('a first name somebody said is that person', await poll(() => faces(mira, ONE, 'Yuki Tanaka'), 15000), await face(mira, ONE));
ok('a name of nobody here stands there too, as it was written', await poll(() => faces(mira, THREE, 'James'), 15000), await face(mira, THREE));
await choose(mira, THREE);
ok('and can be taken off', (await offered(mira))?.who.find((w) => w.name === 'James')?.on, await offered(mira));
await press(mira, 'James');
ok('then nobody has it', await poll(() => faces(mira, THREE, null), 15000), await face(mira, THREE));
await mira.shot('6-said');

// On a phone the faces stand in the window, beside the chosen one or in its sheet, and one press does the same.
const phone = await person(await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light', hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), { ...world.mira, one: true, shut: true, strip: true, shots: process.argv[2], name: 'phone-' });
await phone.go(at('mira'));
await phone.until(() => window.browser.world.map(window.browser.plane.current)?.things.length >= 4, null, 20000);
await phone.settle(1500);
await choose(phone, ONE);
const inside = () => phone.page.evaluate(() => { const b = [...document.querySelectorAll('.map-strip .takes button[data-who]')].map((e) => e.getBoundingClientRect()); return b.length >= 2 && b.every((q) => q.x >= 0 && q.right <= innerWidth && q.y >= 0 && q.bottom <= innerHeight && document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)?.closest('.takes')); });
ok('on a phone the faces are in the window and lie under nothing', await poll(inside), await offered(phone));
await phone.shot('7-phone');
// ---- a face at a thing belongs to the thing ----

/** Where the face of somebody who looks at a thing stands, once it rests. */
const looker = async (p, name) => { let was = ''; for (let i = 0; i < 60; i++) { const q = await p.page.evaluate((n) => { const e = document.querySelector(`.map-who .face[aria-label="${n}"]`); if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.x + q.width / 2), Math.round(q.y + q.height / 2)]; }, name); if (q && JSON.stringify(q) === was) return q; was = JSON.stringify(q); await p.page.waitForTimeout(250); } return null; };
const chosen = (p) => p.page.evaluate(() => { const { hands, world } = window.browser; return hands.chosen ? world.label(hands.chosen).name : ''; });
const tip = (p) => p.page.evaluate(() => { const e = document.querySelector('.map-tip'); return e && !e.hidden ? e.innerText : ''; });
const card = (p) => p.page.evaluate(() => document.querySelector('.who-card h2')?.textContent ?? '');
const shut = async (p) => { if (await card(p)) await p.page.locator('.who-card button').click(); };
const none = async (p) => { if (await chosen(p)) await p.page.keyboard.press('Escape'), await p.settle(500); };
/** Choose it, whatever is chosen by now: a press on the chosen one lets it go. */
const pick = async (p, name) => { await choose(p, name); if ((await chosen(p)) !== name) await choose(p, name); };
await pick(yuki, TWO);
for (const tree of [false, true]) {
  const how = tree ? 'tree' : 'round';
  if (tree) await mira.page.locator('.map-legend .place button', { hasText: 'Tree' }).click(), await mira.settle(1500);
  await none(mira);
  const xy = await looker(mira, 'Yuki Tanaka');
  if (xy) await mira.page.mouse.move(...xy), await mira.page.waitForTimeout(300);
  ok(`${how}: at the face of who looks there, their name stands at the pointer`, (await tip(mira)) === 'Yuki Tanaka', [xy, await tip(mira)]);
  if (xy) await mira.page.mouse.click(...xy);
  await mira.settle(900);
  ok(`${how}: and a press there chooses the thing, and opens no card`, (await chosen(mira)) === TWO && (await card(mira)) === '', [await chosen(mira), await card(mira)]);
}
await mira.page.locator('.map-legend .place button', { hasText: 'Round' }).click();
await mira.settle(1500);
await pick(mira, TWO);
const link = mira.page.locator('.inspector [data-person]', { hasText: 'Yuki Tanaka' });
ok('the panel of the chosen thing names who looks at it', await poll(async () => (await link.count()) === 1), await mira.page.locator('.inspector').innerText());
await link.click({ timeout: 3000 }).catch(() => {});
ok('and there the profile opens', await poll(async () => (await card(mira)) === 'Yuki Tanaka'), await card(mira));
await shut(mira);
const who = mira.page.locator('.map-strip .takes button[data-who][aria-label="Yuki Tanaka"]');
await who.click({ delay: 900 });
await mira.page.waitForTimeout(800);
ok('“Who?”: a face held shows the profile, and gives the thing to nobody', (await card(mira)) === 'Yuki Tanaka' && (await faces(mira, TWO, null)), [await card(mira), await face(mira, TWO)]);
await shut(mira);
await who.click({ button: 'right' });
await mira.page.waitForTimeout(600);
ok('“Who?”: the other button does the same', (await card(mira)) === 'Yuki Tanaka' && (await faces(mira, TWO, null)), await card(mira));
await shut(mira);
await who.click();
ok('“Who?”: a short press gives it to them, as before', await poll(() => faces(mira, TWO, 'Yuki Tanaka'), 15000) && (await card(mira)) === '', await face(mira, TWO));
await pick(mira, TWO);
ok('the panel names who takes it', await poll(async () => /Taken by Yuki Tanaka/.test(await mira.page.locator('.inspector').innerText())), await mira.page.locator('.inspector').innerText());
await none(mira);
await mira.settle(1200);
const taker = await mira.page.evaluate((i) => { const q = [...document.querySelectorAll('.map-takes .taker')].find((e) => e.dataset.of === i)?.getBoundingClientRect(); return q && [q.x + q.width / 2, q.y + q.height / 2]; }, await id(mira, TWO));
if (taker) await mira.page.mouse.move(...taker), await mira.page.waitForTimeout(300);
ok('at the face of who takes it, their name stands at the pointer', (await tip(mira)) === 'Yuki Tanaka', [taker, await tip(mira)]);
if (taker) await mira.page.mouse.click(...taker);
await mira.settle(900);
ok('and a press there chooses the thing', (await chosen(mira)) === TWO && (await card(mira)) === '', [await chosen(mira), await card(mira)]);

// The same by finger.
await none(phone);
const finger = await looker(phone, 'Yuki Tanaka');
if (finger) await phone.page.touchscreen.tap(...finger);
await phone.page.waitForTimeout(400);
ok('phone: a tap on the face says who it is', (await tip(phone)) === 'Yuki Tanaka', [finger, await tip(phone)]);
await phone.settle(900);
ok('phone: and chooses the thing, with no card', (await chosen(phone)) === TWO && (await card(phone)) === '', [await chosen(phone), await card(phone)]);
await phone.shot('8-phone-face');
const touch = await phone.page.context().newCDPSession(phone.page);
const own = phone.page.locator('.map-strip .takes button[data-who][aria-label="Mira Okafor"]');
const box = await own.boundingBox({ timeout: 3000 }).catch(() => null);
if (box) {
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  await phone.page.waitForTimeout(900);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
await phone.page.waitForTimeout(900);
ok('phone: a face in “Who?” held by a finger shows the profile, and takes nothing', (await card(phone)) === 'Mira Okafor' && (await faces(phone, TWO, 'Yuki Tanaka')), [box, await card(phone), await face(phone, TWO)]);
await shut(phone);
ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length && !phone.errors.length, [mira.errors, yuki.errors, phone.errors]);
await browser.close();
end();
