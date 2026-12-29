/**
 * The same three spaces from a throwaway executor (`world-places.mjs`), as far as AD4M can hold them: what they say of
 * themselves, steps as proposals, signatures as the executor judged them, and places kept in We's `Placement`, moved by two
 * people at once.
 *
 *   AD4M_WORLD=… PORT=… node scripts/check-ad4m-places.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf, uuidOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const outside = new Ad4mClient(world.url, world.admin);
const [N, H, S, C] = ['notes', 'hall', 'shelf', 'canvas'].map((n) => sourceOf(world, world.spaces[n].uuid));
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const browser = await launch();
const two = async () => browser.newContext({ viewport: { width: 1600, height: 900 } });
const a = await person(await two(), { ...world, token: world.write, shots: process.argv[2] });
const kinds = async () => (await a.page.locator('.tools:not([hidden]) [data-kind] .w').allInnerTexts()).map((s) => s.trim().toLowerCase());
const sentences = async () => (await a.page.locator('.flipside :is(.dna-said p, .dna-said li, .dna-row1, .dna-about p)').allTextContents()).map((s) => s.replace(/\s+/g, ' ').trim());
const said = (s) => a.until((t) => [...document.querySelectorAll('.flipside :is(.dna-said p, .dna-said li, .dna-row1, .dna-about p)')].some((e) => e.textContent.replace(/\s+/g, ' ').includes(t)), s);

// ---- the three places ----
await a.go(`${N}|`);
await a.until(() => document.querySelectorAll('.tools [data-kind]').length === 2);
ok('notes: private, two kinds to make', (await kinds()).join() === 'note,subject' && (await a.page.locator('.frame.current').getAttribute('data-look')) === 'closed', await kinds());
await a.shot('01-notes');
await a.go(`${H}|`);
await a.until(() => document.querySelectorAll('.tools [data-kind]').length === 5);
ok('the group: shared, five kinds, and a chat by the interface its shape names', (await kinds()).length === 5 && (await a.page.locator('.frame.current').getAttribute('data-look')) === 'ring' && (await a.says()).kinds.join() === 'Word', [await kinds(), await a.says()]);
await a.shot('02-hall');
await a.go(`${S}|`);
await a.until(() => document.querySelectorAll('.frame.near').length === 3);
const shelf = await kinds();
console.log(`     the library, for somebody with a token that may write: ${shelf.join(', ') || (await a.page.locator('.tools-note').innerText())}`);
await a.shot('03-shelf');

// ---- what they say of themselves ----
await a.go(`${H}|`, `${H}|/?`, `${H}|/?Task`);
ok('the sentences of the shapes and flows are there', (await said('Something one of us does for all of us.')) && (await said('waiting → under way → finished')), await sentences());
await a.shot('04-dna');
await a.go(`${H}|`, `${H}|/?`, `${H}|/?Task%3EWork`.replace('%3E', '>'));
ok('and how many have to agree to a step', await said('2 people have to say so'), await sentences());
await a.go(`${H}|`, `${H}|/?`);
ok('what AD4M can not say is named as missing', await said('Not said here: what this space is for'), await sentences());

// ---- a step is a proposal, signed ----
const T = `${H}|${enc('hall://t-ladder')}`;
await a.go(`${H}|`, `${H}|Task`, T);
const steps = () => a.page.evaluate(() => [...document.querySelectorAll('.frame.current [data-step], .over .rim button')].map((b) => b.textContent.trim()));
ok('the next steps come from the flow', await a.until(() => [...document.querySelectorAll('.frame.current [data-step], .over .rim button')].some((b) => b.textContent.trim() === 'begin')), await steps());
await a.shot('05-steps');
await a.page.evaluate(() => [...document.querySelectorAll('.frame.current [data-step], .over .rim button')].find((b) => b.textContent.trim() === 'begin').click());
const tree = (s, id) => a.tree(s, id);
ok('one is taken: the executor works out the state', await poll(async () => /STATE "under way"/.test(await tree(H, 'hall://t-ladder')), 15000), (await tree(H, 'hall://t-ladder')).slice(0, 900));
await a.until(() => [...document.querySelectorAll('.frame.current [data-step], .over .rim button')].some((b) => /say it is done/.test(b.textContent)));
await a.page.evaluate(() => [...document.querySelectorAll('.frame.current [data-step], .over .rim button')].find((b) => /say it is done/.test(b.textContent))?.click());
ok('one that needs two waits, with one vote', await poll(async () => /VOTE\n +TO finished/.test(await tree(H, 'hall://t-ladder')) && /STATE "under way"/.test(await tree(H, 'hall://t-ladder')), 15000), (await tree(H, 'hall://t-ladder')).slice(-900));
await a.settle(600);
await a.shot('06-one-of-two');

// ---- the back of a card ----
await a.go(`${H}|`, `${H}|Task`);
await a.settle(500);
const card = (id) => `document.querySelector('.frame[data-path="${['home', `${H}|`, `${H}|Task`, id].join('/')}"]')`;
await a.page.evaluate(`${card(`${H}|${enc('hall://t-tiles')}`)}.querySelector('.turn').click()`);
ok('its signature is what the executor says of its links', await poll(async () => /signed, and checked/.test(await a.page.evaluate(`${card(`${H}|${enc('hall://t-tiles')}`)}.querySelector('.back')?.innerText ?? ''`))), await a.page.evaluate(`${card(`${H}|${enc('hall://t-tiles')}`)}.querySelector('.back')?.innerText ?? ''`));
await a.settle(500);
await a.shot('07-back');

// ---- where things stand ----
await a.page.evaluate(() => window.browser.panel.open || document.querySelector('.bar [data-about]').click());
await a.settle(400);
ok('without a shape for it, places are only for me, and that is said', /kept on this device/.test(await a.page.locator('.about').innerText()), await a.page.locator('.about').innerText());
// Both windows have the same room from here on: then a place that is free in one is free in the other.
await a.page.locator('.bar [data-about]').click();
const task = (n) => `${C}|${enc(`hall://${n}`)}`;
await a.go(`${C}|`);
await a.settle(600);
const b = await person(await two(), { ...world, token: world.write, shots: process.argv[2], name: 'second-' });
await b.go(`${C}|`);
await b.settle(600);
const put = (p, id, x, y) => p.page.evaluate(([l, i, x, y]) => { const { plane, world } = window.browser; return plane.ease(() => world.move(l, i, [x * world.field.w, y * world.field.h])); }, [`${C}|`, id, x, y]);
/** A place is a part of the width and height: on We's canvas that is 900 by 450. */
const at = (p, id) => p.page.evaluate((i) => { const l = window.browser.plane.where(i); const { w, h } = window.browser.world.field; return l && [Math.round((l.x / w) * 100), Math.round((l.y / h) * 100)].join(); }, id);
await put(a, `${C}|Task`, 0.3, 0.1);
/** Where it was let go, or right beside who stood there: nobody makes room. */
const near = (got, x, y) => { const [u, v] = String(got).split(',').map(Number); return Math.hypot(u - x, v - y) < 30; };
const mine = (await at(a, `${C}|Task`)).split(',').map(Number);
ok('a place is a record of We\'s Placement', await poll(async () => JSON.parse(JSON.stringify(await outside.perspective.modelQuery(uuidOf(C), 'we://Placement', '{}'))).instances.some((r) => Math.abs(Number(r.x) / 9 - mine[0]) < 0.6 && Math.abs(Number(r.y) / 4.5 - mine[1]) < 0.6), 10000), JSON.stringify(await outside.perspective.modelQuery(uuidOf(C), 'we://Placement', '{}')));
ok('and the other window has it there', await poll(async () => (await at(b, `${C}|Task`)) === mine.join(), 10000) && near(mine.join(), 30, 10), await at(b, `${C}|Task`));
await put(b, `${C}|Task`, -0.2, 0.2);
ok('moved by the other, it moves here: one record, not two', (await poll(async () => (await at(a, `${C}|Task`)) === (await at(b, `${C}|Task`)), 10000)) && near(await at(a, `${C}|Task`), -20, 20) && (await outside.perspective.modelQuery(uuidOf(C), 'we://Placement', '{}')).instances.length === 1, [await at(a, `${C}|Task`), (await outside.perspective.modelQuery(uuidOf(C), 'we://Placement', '{}')).instances]);
await a.settle(300);
await a.shot('08-placed');
await b.shot('08-placed');

// ---- 60 things, one moved, 20 more from somebody else ----
const space = await outside.perspective.byUUID(uuidOf(C));
const many = (from, n) => space.mutate(Array.from({ length: n }, (_, i) => ({ op: 'create', class: 'hall://Person', id: `hall://m${from + i}`, values: { name: `Member ${from + i}` } })));
await many(0, 56);
await a.go(`${C}|`, `${C}|Person`);
await a.page.evaluate((l) => window.browser.world.setArrange(l, { ROOM: 100 }), `${C}|Person`);
// As many as this screen can show, and one circle for the others.
await a.until((l) => window.browser.world.links(l).length > 25, `${C}|Person`, 15000);
await a.settle(900);
const m = `${C}|${enc('hall://m50')}`;
await a.page.evaluate(([l, i]) => { const { plane, world } = window.browser; return plane.ease(() => world.move(l, i, [0.3 * world.field.w, 0.18 * world.field.h])); }, [`${C}|Person`, m]);
await a.settle(600);
const spots = () => a.page.evaluate((l) => Object.fromEntries(window.browser.world.links(l).map((x) => [x.child, [x.x / window.browser.world.field.w, x.y / window.browser.world.field.h, x.d / window.browser.world.field.w, (x.d * (x.r ?? 1)) / window.browser.world.field.h]])), `${C}|Person`);
const before = await spots();
await many(56, 20);
await a.until((l) => { const { world } = window.browser; return world.label(l).kind === '80'; }, `${C}|Person`, 15000);
await a.settle(1200);
const after = await spots();
const left = await a.page.evaluate((l) => window.browser.world.left(l).folded, `${C}|Person`);
const same = Object.keys(before).filter((k) => k.includes('@') || after[k]);
const far = same.filter((k) => after[k]).map((k) => Math.hypot(after[k][0] - before[k][0], after[k][1] - before[k][1]));
const clash = Object.values(after).flatMap((p, i, l) => l.slice(i + 1).filter((q) => Math.abs(p[0] - q[0]) < (p[2] + q[2]) / 2 - 1e-6 && Math.abs(p[1] - q[1]) < (p[3] + q[3]) / 2 - 1e-6));
ok('one of them moved, 20 more from another client: the moved one stands, nobody else moved or went, nothing overlaps, and who has no room is counted', near(after[m].slice(0, 2).map((v) => v * 100).join(), 30, 18) && Math.hypot(after[m][0] - before[m][0], after[m][1] - before[m][1]) < 1e-9 && same.length === Object.keys(before).length && Math.max(...far) < 1e-9 && clash.length === 0 && Object.keys(after).length + left >= Object.keys(before).length + 20 - 1, [after[m], Math.max(...far), clash.length, Object.keys(before).length, Object.keys(after).length, left]);
console.log(`     the furthest of the others moved ${(Math.max(...far) / after[m][2]).toFixed(2)} of a card`);
await a.shot('09-many');
ok('no errors in the pages', a.errors.length + b.errors.length === 0, [...a.errors, ...b.errors]);
await browser.close();
outside.close();
end();
