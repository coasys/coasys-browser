/**
 * Sharing from the home, on a throwaway executor (`ad4m-world.mjs start`): a private place pulled over the line, what the
 * question says, what the node does, the same place on the other side after it; a new shared place; joining and leaving;
 * and what a space made with We says about itself.
 *
 *   AD4M_WORLD=… PORT=… node scripts/check-share.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll } from './lib.mjs';
import { createRequire } from 'node:module';
const { SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const outside = new Ad4mClient(world.url, world.admin);
const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
const token = async (more) => {
  const auth = { appName: 'Coasys Browser', appDesc: 'Home', appDomain: 'browser.coasys.org', capabilities: [may('agent', ['READ']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']), ...more] };
  const requestId = await outside.agent.requestCapability(auth);
  return outside.agent.generateJwt(requestId, await outside.agent.permitCapability(JSON.stringify({ requestId, auth })));
};

// ---- a space as We makes it: a record about itself ----
const we = (name) => `we://${name}`;
const field = (name, path, type = 'string') => ({ path: we(path), name, datatype: `http://www.w3.org/2001/XMLSchema#${type}`, max_count: 1, writable: true, setter: [{ action: 'setSingleTarget', source: 'this', predicate: we(path), target: 'value' }] });
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const flag = { source: 'this', predicate: RDF, target: we('Space') };
const Space = SHACLShape.fromJSON({ target_class: we('Space'), properties: [{ path: RDF, name: 'flag', has_value: we('Space'), min_count: 1, max_count: 1 }, field('name', 'name'), field('description', 'description'), field('avatar', 'image'), field('hue', 'hue', 'decimal')], constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] });
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
const made = await outside.perspective.add('Kitchen garden');
await made.registerShapes([Space]);
await made.mutate([{ op: 'create', class: 'Space', id: 'we://space/1', values: { name: 'Kitchen garden', description: 'What grows where, and who waters it.', hue: 45, avatar: PNG } }]);

const browser = await launch();
const open = async (t, name) => person(await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }), { url: world.url, token: t, shots: process.argv[2], name, shut: true });
const p = await open(await token([may('language', ['READ', 'CREATE']), may('runtime.known_link_languages', ['READ'])]), 'share-');
const { page } = p;
const seen = (name) => page.evaluate((n) => { const { world } = window.browser; const s = world.land.stays.map((x) => world.seen(x.id)).find((x) => x.name === n); if (!s) return undefined; const r = window.browser.plane.element(['home', s.id]).querySelector('.orb').getBoundingClientRect(); return { ...s, x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, name);
await p.until(() => window.browser.world.land?.stays.length > 5, null, 15000);
await p.settle(800);
await p.until(() => { const { world } = window.browser; return world.land.stays.some((x) => world.seen(x.id).picture); }, null, 8000);
const garden = await seen('Kitchen garden');
ok('a space says about itself what We wrote there: a sentence, a colour, a picture', garden.whatFor === 'What grows where, and who waters it.' && garden.hue === 45 && garden.picture === PNG && garden.kind === 'private', garden);
const river = await seen('River Watch');
ok('one that says nothing has nothing said of it, and no picture', river.whatFor === '' && !river.picture && river.kind === 'shared', river);
console.log(`     River Watch: ${JSON.stringify({ people: river.people, state: river.state, order: river.order })}`);
await p.shot('home');
ok('the ways to have a place, each on its side', (await page.locator('.land-words [data-make]').allInnerTexts()).join() === 'Join with a link,New shared place,New place, only me', await page.locator('.land-words [data-make]').allInnerTexts());
const asked = await page.evaluate(() => window.browser.traffic.sent);
console.log(`     asked for ${await page.evaluate(() => window.browser.world.land.stays.length - 1)} places: ${Object.entries(asked).map(([k, v]) => `${v} ${k}`).join(', ')}`);

// ---- pulled over the line ----
const state = async (uuid) => (await outside.perspective.all()).find((x) => x.uuid === uuid);
const dialog = page.locator('dialog.land-question');
const drag = async (from, x, y) => { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move((from.x + x) / 2, (from.y + y) / 2, { steps: 8 }); await page.mouse.move(x, y, { steps: 8 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(500); };
await drag(garden, 640, 400);
ok('the browser asks, and says what goes out, that it can not be taken back, and that it takes three steps', /Share “Kitchen garden” with other people\?/.test(await dialog.innerText()) && /can not take that back/.test(await dialog.innerText()) && /three steps/.test(await dialog.innerText()), await dialog.innerText().catch(() => ''));
await p.shot('asks');
ok('nothing is shared by the drag', !(await state(made.uuid)).sharedUrl);
await page.locator('[data-back]').click();
await page.waitForTimeout(600);
const back = await seen('Kitchen garden');
ok('"No": it is where it was, and private', Math.hypot(back.x - garden.x, back.y - garden.y) < 1 && !(await state(made.uuid)).sharedUrl, [garden.x, back.x]);
await drag(back, 640, 400);
await page.locator('dialog.land-question .fill').click();
await page.waitForTimeout(150);
const going = await seen('Kitchen garden');
ok('while the node is at it, it says so and is still drawn as asked about', going.state === 'sharing' || going.kind === 'shared', going);
await p.shot('sharing');
ok('then it is shared', await poll(async () => Boolean((await state(made.uuid))?.sharedUrl), 90000), (await seen('Kitchen garden'))?.note);
await p.until(() => { const { world } = window.browser; return world.land.stays.map((x) => world.seen(x.id)).some((x) => x.name === 'Kitchen garden' && x.kind === 'shared'); }, null, 10000);
await page.waitForTimeout(1500);
const now = await seen('Kitchen garden');
ok('and stands beyond the line, where it was let go', now.side === 'out' && Math.hypot(now.x - 640, now.y - 400) < 160 && now.address === (await state(made.uuid)).sharedUrl, now);
ok('its card has the link', /Copy the link/.test(await page.locator('.land-card').innerText()), await page.locator('.land-card').innerText());
await p.shot('shared');
ok('its content is there as before', (await outside.perspective.modelQuery(made.uuid, 'Space', JSON.stringify({ limit: 1 }))).instances?.[0]?.name === 'Kitchen garden');

// ---- a new one, shared at once; a new one for me; one joined with a link ----
const make = async (name, text, kit = '') => { await page.evaluate(() => window.browser.home.light(undefined)); await page.locator(`.land-words [data-make="${name}"]`).click(); if (name !== 'join') await page.locator(`.land-ask [data-kit="${kit}"]`).click(); await page.locator('.land-ask :is(textarea, input)').first().fill(text); await page.keyboard.press('Enter'); };
await make('shared', 'Street party');
ok('a new shared place is made, shared, and stands beyond the line', await p.until(() => { const { world } = window.browser; return world.land.stays.map((x) => world.seen(x.id)).some((x) => x.name === 'Street party' && x.kind === 'shared'); }, null, 60000), await page.evaluate(() => window.browser.world.making()));
await p.settle(500);
await make('create', 'Diary');
ok('a new place for me stands on my ground', await p.until(() => { const { world } = window.browser; return world.land.stays.map((x) => world.seen(x.id)).some((x) => x.name === 'Diary' && x.side === 'mine'); }, null, 15000));
// With something to begin with: what a kit brings, on the side it is for.
await page.evaluate(() => window.browser.home.light(undefined));
const kits = async (name) => { await page.locator(`.land-words [data-make="${name}"]`).click(); await p.shot(`kits-${name}`); if (!(await page.locator('.land-ask').evaluate((e) => { const r = e.getBoundingClientRect(); return r.y >= 60 && r.bottom <= innerHeight; }))) return 'not whole on the screen'; const all = (await page.locator('.land-ask .kit b').allInnerTexts()).join(); await page.keyboard.press('Escape'); return all; };
const both = [await kits('create'), await kits('shared')];
await page.setViewportSize({ width: 1100, height: 640 });
await p.settle(400);
const low = [await kits('create'), await kits('shared')];
ok('also in a low window all of them are on the screen', low.join() === both.join(), low);
await page.setViewportSize({ width: 1440, height: 900 });
await p.settle(400);
ok('a new place can begin with a kit, each on its side', both.join(' | ') === 'Empty place,Notes,Library | Empty place,Working group,Coasys' && (await page.locator('.land-ask').count()) === 0, both);
await make('create', 'My thoughts', 'notes');
ok('begun with a kit it stands on my ground', await p.until(() => { const { world } = window.browser; return world.land.stays.map((x) => world.seen(x.id)).some((x) => x.name === 'My thoughts' && x.side === 'mine'); }, null, 15000));
await page.waitForTimeout(1500);
const kinds = (await (await outside.perspective.all()).find((x) => x.name === 'My thoughts').shapes()).map((x) => x.name);
ok('and has its kinds', kinds.includes('Note') && kinds.includes('Subject'), kinds);
await make('shared', 'Hall crew', 'hall');
ok('one for several is shared, and stands beyond the line', await p.until(() => { const { world } = window.browser; return world.land.stays.map((x) => world.seen(x.id)).some((x) => x.name === 'Hall crew' && x.kind === 'shared' && x.side === 'out'); }, null, 60000), await page.evaluate(() => window.browser.world.making()));
await p.settle(500);
await make('join', 'neighbourhood://nothing-is-there');
ok('a link that leads nowhere says so where it was asked', await p.until(() => document.querySelector('.land-words .making.no'), null, 60000), await page.locator('.land-words').innerText());
await p.shot('refused');
await page.locator('.land-words .making button').click();

// ---- leaving ----
const party = await seen('Street party');
await page.evaluate((i) => window.browser.home.light(i), party.id);
await page.locator('.land-card button', { hasText: 'Leave' }).click();
ok('leaving asks, and says what stays', /Leave “Street party”\?/.test(await dialog.innerText()) && /others keep the place/.test(await dialog.innerText()), await dialog.innerText());
await dialog.locator('.danger').click();
ok('and it is gone from here', await p.until(() => !window.browser.world.land.stays.some((x) => window.browser.world.seen(x.id).name === 'Street party'), null, 15000));
ok('no errors in the page', !p.errors.length, p.errors);
await page.context().close();

// ---- a session that may not share ----
const less = await open(await token([]), 'less-');
await less.until(() => window.browser.world.land?.stays.length > 5, null, 15000);
await less.settle(700);
ok('a session without the right to make a language: sharing is not offered', !(await less.page.locator('.land-words [data-make]').allInnerTexts()).includes('New shared place') && (await less.page.evaluate(() => { const { world } = window.browser; return !world.carried(world.land.stays.find((s) => s.side === 'mine').id, 'share'); })));
await browser.close();
outside.close();
end();
