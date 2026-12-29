/**
 * Over what a new shared place is shared: the folded line at its name, the cards of the link languages the node knows (the
 * server one, the plain one, and a made-up one that asks for two things nobody has heard of), the server's address with its
 * check, a place made over the chosen one and joined from the other node, what is written there sealed at the server, the
 * choice kept for the next place, and what the page of a place says it is shared over.
 *
 *   PORT=… AD4M_WORLD=… LINK_BUNDLE=… node scripts/check-linklang.mjs [folder for pictures]      (the world of `people-world.mjs`)
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';

const shots = process.argv[2];
const { ok, end } = counter();
const dir = process.env.AD4M_WORLD;
const world = JSON.parse(readFileSync(`${dir}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));

// ---- the second node gets two languages it did not know: the server one, and one nobody knows ----
const server = await yc.languages.publish(process.env.LINK_BUNDLE, { name: 'server-link-language', description: 'Syncs through a link server', possibleTemplateParams: ['SERVER_URL', 'UID'], sourceCodeLink: '' });
const shared = `${dir}/shared/languages`;
const plain = readdirSync(shared).find((f) => f.endsWith('.js') && statSync(`${shared}/${f}`).size < 20_000);
writeFileSync(`${dir}/tide.js`, `${readFileSync(`${shared}/${plain}`, 'utf8')}\n// Tide pool sync: made up for a check.\n`);
const tide = await yc.languages.publish(`${dir}/tide.js`, { name: 'Tide pool sync', description: 'Carries what is written with the tides', possibleTemplateParams: ['uid', 'ROOM_COLOUR', 'TIDE_TABLE'], sourceCodeLink: '' });
await yc.runtime.addKnownLinkLanguageTemplates([server.address, tide.address]);

const browser = await launch();
const open = async (name, url, token, how = { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }) => person(await browser.newContext(how), { url, token, shots, name: `${name}-`, shut: true, one: true, strip: true });
const maker = await open('yuki', world.yuki.url, world.yuki.admin);
const { page } = maker;
const box = page.locator('.land-ask');
const line = box.locator('.linkline');
const askNew = async () => { await page.evaluate(() => window.browser.home.light(undefined)); await page.locator('.land-words [data-make="shared"]').click(); await box.locator('[data-kit=""]').click(); };
const text = async (l) => ((await l.count()) ? l.innerText() : '');
const inside = () => box.evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; });

// ---- the line, folded ----
await askNew();
ok('one line says over what, and nothing of it is opened', await poll(async () => /^Shared over: Link server \(127\.0\.0\.1:3456\) · change$/.test((await text(line)).replace(/\s+/g, ' ')), 15000) && !(await line.locator('.way').count()), await text(line));
await maker.shot('1-line');

// ---- opened ----
await line.locator('.change').click();
const ways = line.locator('.way');
ok('opened: a card for each language the node knows', (await ways.count()) === 3, await text(line));
const card = (name) => ways.filter({ hasText: name });
ok('the server one says what it means: it works when others are away, what is written is sealed, who is here and calls are not', /arrives also when the others are away/.test(await text(card('server-link-language'))) && /can not read it/.test(await text(card('server-link-language'))) && /not sealed/.test(await text(card('server-link-language'))) && /Syncs through a link server/.test(await text(card('server-link-language'))), await text(card('server-link-language')));
ok('the unknown one: its name, what it says of itself, and that nothing is known here', /Tide pool sync/.test(await text(card('Tide pool sync'))) && /Carries what is written with the tides/.test(await text(card('Tide pool sync'))) && /does not know how/.test(await text(card('Tide pool sync'))), await text(card('Tide pool sync')));
const field = line.locator('input[name=SERVER_URL]');
ok('the server one asks for an address, with the node’s own in it', (await field.inputValue()) === 'http://127.0.0.1:3456' && /Link server address/.test(await text(card('server-link-language'))), await field.inputValue());
ok('that one does not answer, and it says so', await poll(async () => /does not answer/.test(await text(card('server-link-language'))), 12000), await text(card('server-link-language')));
await field.fill(world.linkUrl);
ok('another one is typed, it answers', await poll(async () => /It answers/.test(await text(card('server-link-language'))), 12000), await text(card('server-link-language')));
ok('the line says the new one', (await text(line.locator('.head'))).includes(`Link server (${new URL(world.linkUrl).host})`), await text(line.locator('.head')));
ok('the box with all of it is whole on the screen', await poll(inside, 3000), await box.evaluate((e) => e.getBoundingClientRect().toJSON()));
await maker.shot('2-opened');
await page.evaluate(() => window.browser.look.choose('glow-light'));
await page.waitForTimeout(500);
await maker.shot('2-opened-light');
await page.evaluate(() => window.browser.look.choose('glow-dark'));

// ---- a place over it ----
await box.locator('textarea, input[name=name]').first().fill('Orchard');
await box.locator('textarea').first().press('Enter');
/** The place that was made, once it is shared and who made it stands in it: the page goes there by itself. */
const made = async (name) => {
  let p;
  await poll(async () => (p = (await yc.perspective.all()).find((x) => x.name === name && x.sharedUrl)), 90_000);
  await maker.until((n) => { const { world, plane } = window.browser; return plane.current !== world.root && !plane.moving && world.label(plane.current).name === n; }, name, 60_000);
  await maker.settle();
  return p;
};
const orchard = await made('Orchard');
const metaOf = async (client, p) => { const lang = (await client.perspective.all()).find((x) => x.uuid === p.uuid).neighbourhood.data.linkLanguage; return client.languages.meta(lang); };
const orchardMeta = orchard && await metaOf(yc, orchard);
ok('it is shared over the server one, at the address that was typed', orchardMeta?.templateSourceLanguageAddress === server.address && JSON.parse(orchardMeta.templateAppliedParams).SERVER_URL === world.linkUrl, orchardMeta);

const theirs = await mc.neighbourhood.joinFromUrl(orchard.sharedUrl);
const at = { yuki: sourceOf(world.yuki, orchard.uuid), mira: sourceOf(world.mira, theirs.uuid) };
await mc.perspective.addLinks(theirs.uuid, [{ source: 'ad4m://self', predicate: 'work://marker', target: 'literal:string:quince-and-medlar' }]);
ok('what the other one writes arrives', await poll(async () => (await yc.perspective.queryLinks(orchard.uuid, { predicate: 'work://marker' })).length === 1, 60_000));
const atServer = () => Buffer.concat(readdirSync(`${dir}/links`).map((f) => readFileSync(`${dir}/links/${f}`)));
const held = atServer();
ok('and the server holds it sealed: neither the words nor the predicate are in its files', held.length > 10_000 && !held.includes('quince-and-medlar') && !held.includes('work://marker') && !held.includes('Orchard'), [held.length, held.includes('quince-and-medlar'), held.includes('work://marker'), held.includes('Orchard')]);

const over = (w) => w.page.evaluate(() => document.querySelector('.dna-over')?.textContent ?? '');
const dna = (w, s) => w.go(`${s}|`, `${s}|/?`);
await maker.go();
await dna(maker, at.yuki);
ok('the page of the place says over what it is shared, and where', await poll(async () => (await over(maker)) === `Shared over a link server: ${new URL(world.linkUrl).host}.`, 20_000), await over(maker));
await maker.shot('3-page');
// With the rights the page asks for when one signs in (`ad4m/door.ts`): the world's own grant may not read about a language.
const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
const auth = { appName: 'check', appDesc: 'check', appDomain: 'check.localhost', appUrl: 'http://check.localhost', capabilities: [may('agent', ['READ']), may('expression', ['READ', 'CREATE']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']), may('language', ['READ', 'CREATE']), may('runtime.known_link_languages', ['READ'])] };
const requestId = await mc.agent.requestCapability(auth);
const signedIn = await mc.agent.generateJwt(requestId, await mc.agent.permitCapability(JSON.stringify({ requestId, auth })));
const mira = await open('mira', world.mira.url, signedIn);
await dna(mira, at.mira);
ok('and to the one who joined it says the same', await poll(async () => (await over(mira)) === `Shared over a link server: ${new URL(world.linkUrl).host}.`, 30_000), await over(mira));

// ---- kept for the next one ----
await maker.go();
await askNew();
ok('the next place is offered the same, folded', await poll(async () => (await text(line)).includes(`Link server (${new URL(world.linkUrl).host})`), 10_000) && !(await ways.count()), await text(line));

// ---- the one nobody knows ----
await line.locator('.change').click();
await card('Tide pool sync').locator('.pick').click();
const own = line.locator('.way.on input');
ok('it asks for its two parameters under their names, and says who asks', (await own.evaluateAll((l) => l.map((e) => e.name).join())) === 'ROOM_COLOUR,TIDE_TABLE' && (await line.locator('.way.on .param small').allInnerTexts()).every((t) => t === 'asked for by this language'), await text(line.locator('.way.on')));
ok('and not for what the page fills itself', !(await line.locator('input[name=uid]').count()));
await box.locator('textarea').first().fill('Rock pool');
await box.locator('textarea').first().press('Enter');
ok('without them nothing is made, and it says what is missing', await poll(async () => /asks for ROOM_COLOUR/.test(await text(box)), 10_000) && !(await yc.perspective.all()).some((p) => p.name === 'Rock pool'), await text(box));
await maker.shot('4-missing');
await page.keyboard.press('Escape');
await box.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
await askNew();
await line.locator('.change').click();
await line.locator('input[name=ROOM_COLOUR]').fill('teal');
await line.locator('input[name=TIDE_TABLE]').fill('neap');
await page.setViewportSize({ width: 390, height: 844 });
await maker.settle(800);
ok('on a phone it is whole on the screen too', await poll(inside, 3000), await box.evaluate((e) => e.getBoundingClientRect().toJSON()));
ok('and its button is in sight without scrolling', await box.evaluate((e) => { const [b, r] = [e.getBoundingClientRect(), e.querySelector(':scope > .go').getBoundingClientRect()]; return r.top >= b.top && r.bottom <= b.bottom; }));
await maker.shot('5-phone');
await page.setViewportSize({ width: 1440, height: 900 });
await maker.settle(500);
await box.locator('textarea').first().fill('Rock pool');
await box.locator('textarea').first().press('Enter');
const pool = await made('Rock pool');
const poolMeta = pool && await metaOf(yc, pool);
ok('a place is made over it, with what was given', poolMeta?.templateSourceLanguageAddress === tide.address && JSON.parse(poolMeta.templateAppliedParams).ROOM_COLOUR === 'teal' && JSON.parse(poolMeta.templateAppliedParams).TIDE_TABLE === 'neap', poolMeta);
await maker.go();
await dna(maker, sourceOf(world.yuki, pool.uuid));
ok('and its page says so', await poll(async () => (await over(maker)) === 'Shared over “Tide pool sync”, with ROOM_COLOUR teal, TIDE_TABLE neap.', 20_000), await over(maker));
await maker.shot('6-page-unknown');

for (const [n, w] of [['yuki', maker], ['mira', mira]]) ok(`${n}: no error on the page`, !w.errors.length, w.errors.slice(0, 3));
await browser.close();
end();
