/**
 * Bringing kinds into a place, together: an empty place shared by people at two nodes, a bundle taken by one and used by the other,
 * the same taken by both at once, a field and a state added, all of it in the middle of a call too, and somebody who may only look.
 * The sets that stand in the empty place itself, the first thing written there, who is told to wait, and what an interpreted
 * call is given to know: a model that answers from a script (`fake-model.mjs`, on MODEL_PORT, else the node's port + 90).
 *
 *   PORT=… AD4M_WORLD=… node scripts/check-bundles.mjs [folder for pictures]      (the world of `people-world.mjs`)
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const { Literal, Perspective } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));

const shots = process.argv[2];
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));

// ---- new shared places with nothing in them ----
/** Made by Mira and joined by Yuki. Its name is not said in it until `named` says it. */
async function hall(name) {
  const own = await mc.perspective.add(name);
  const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
  const theirs = await yc.neighbourhood.joinFromUrl(url);
  const said = (predicate, word) => ({ source: `ad4m://obj/${own.uuid}`, predicate, target: Literal.from(word).toUrl() });
  const named = () => mc.perspective.addLinks(own.uuid, [{ source: `ad4m://obj/${own.uuid}`, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', name), said('we://uuid', own.uuid), said('we://url', url.replace('neighbourhood://', ''))]);
  return { own, theirs, named, at: { mira: sourceOf(world.mira, own.uuid), yuki: sourceOf(world.yuki, theirs.uuid) } };
}
const { own, theirs, named, at } = await hall('Empty hall');

const browser = await launch();
const open = async (name, url, token, how = { viewport: { width: 1440, height: 900 } }) => person(await browser.newContext({ ...how, permissions: ['camera', 'microphone'] }), { url, token, shots, name: `${name}-`, shut: true, one: true, strip: true });
const [mira, yuki, reader] = await Promise.all([open('mira', world.mira.url, world.mira.token), open('yuki', world.yuki.url, world.yuki.token), open('reader', world.mira.url, world.mira.read)]);
const text = (w, q) => w.page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText).join('\n'), q);
const yes = async (w) => { await w.page.waitForSelector('dialog.trust'); await w.page.locator('dialog.trust button[name=do]').click(); };
const dna = (w, s) => w.go(`${s}|`, `${s}|/?`);
const offer = (key) => `.dna-offer[data-bundle=${key}]`;
const installed = (w, key, kind) => poll(async () => (await w.page.locator(`.dna-module[data-word="@${key}"][data-kinds~=${kind}]`).count()) === 1, 20000);
/** What a node holds: its kinds by their addresses, and each flow with how often its states and steps are there. */
const holds = async (client, uuid) => {
  const p = (await client.perspective.all()).find((x) => x.uuid === uuid);
  const flows = await p.sdnaFlows();
  return { kinds: (await p.shapes()).map((s) => s.shape.targetClass ?? s.shape.toJSON().target_class).filter((c) => !c.startsWith('ad4m://')).sort(), flows, p };
};

// ---- empty: how to begin ----
const cards = (w) => w.page.locator('.emptyplace:not([hidden]) .card');
const waits = (w) => w.page.evaluate(() => [...document.querySelectorAll('.wants:not([hidden])')].map((e) => e.innerText).join(' '));
await Promise.all([mira.go(`${at.mira}|`), yuki.go(`${at.yuki}|`), reader.go(`${at.mira}|`)]);
ok('the sets stand in the empty place itself, under its name', await poll(async () => (await cards(mira).count()) === 4, 15000), await text(mira, '.emptyplace'));
ok('Coasys, State of affairs, Tasks, Notes, then all sets and only talk', (await cards(mira).evaluateAll((l) => l.map((e) => e.dataset.bundle).join())) === 'coasys,affairs,tasks,notes' && /All sets\s+Only talk for now/.test(await text(mira, '.emptyplace .more')), await text(mira, '.emptyplace'));
ok('who joined and has nothing yet is told that it waits', await poll(async () => /Waiting for what|Nothing has come/.test(await waits(yuki)), 15000), await waits(yuki));
ok('who made the place is not', (await waits(mira)) === '', await waits(mira));
await named();
ok('and nor is who has been told its name', await poll(async () => (await waits(yuki)) === '', 30000), await waits(yuki));
await mira.shot('1-empty');
await dna(reader, at.mira);
ok('who may only look sees the page, no button to change it, and why', await poll(async () => /connected to look only/.test(await text(reader, '.dna-shut')), 15000) && !(await reader.page.locator('.dna-yes, .dna [data-word^="!"]').count()) && !/You can begin/.test(await text(reader, '.dna')), await text(reader, '.dna'));
await reader.shot('1-reader');
await dna(yuki, at.yuki);
const sets = (w) => w.page.locator('.dna-offer').evaluateAll((l) => l.map((e) => e.dataset.bundle));
await mira.page.locator('.emptyplace .more button', { hasText: 'All sets' }).click();
await mira.settle();
ok('“All sets” leads to all of them', /What do you want to work with/.test(await text(mira, '.dna-begin')) && (await sets(mira)).length >= 9, await sets(mira));
ok('but the one for talking: an empty shared place has a chat and a call without it', !(await sets(mira)).includes('talk'), await sets(mira));
ok('and shows what is in one before it is taken', /title, notes, who does it, due by/i.test(await mira.page.locator(offer('tasks')).evaluate((e) => { e.querySelector('details').open = true; return e.innerText; })), await mira.page.locator(offer('tasks')).innerText());

// ---- one takes a set, the other uses it ----
await mira.page.locator(`${offer('tasks')} .dna-yes`).click();
await mira.page.waitForSelector('dialog.trust');
ok('it is asked, in the browser’s words, and says who gets it', /for everybody there.*task.*Doing/s.test(await text(mira, 'dialog.trust .sentence')), await text(mira, 'dialog.trust'));
await yes(mira);
const t0 = Date.now();
ok('it is there for who took it', await installed(mira, 'tasks', 'Task'), await text(mira, '.dna'));
ok('the other one has it on the open page, without a reload', await installed(yuki, 'tasks', 'Task'), await text(yuki, '.dna'));
console.log(`     ${Date.now() - t0} ms after the yes`);
ok('and so has who only looks', await installed(reader, 'tasks', 'Task'));
await yuki.page.locator('.dna-module[data-kinds~=Task]').click();
ok('with its icon, its colour and how it moves', (await poll(async () => (await yuki.page.locator('[data-model=Task] .dna-glyph').getAttribute('data-tint')) === 'moss', 8000)) && (await yuki.page.locator('.river text').allTextContents()).join().includes('open,doing,done'), await yuki.page.locator('.river text').allTextContents());
await Promise.all([mira.shot('2-taken'), yuki.shot('2-taken')]);
/** The box that asks for a new thing: in the middle of a place that has none, else at the tool bar. */
const ASKING = '.writer:not([hidden]), .emptyplace .asking';
const make = async (w, title) => {
  await w.page.locator(ASKING).waitFor({ timeout: 8000 }).catch(async (e) => { console.log('     ', await w.at(), await w.page.evaluate(() => [window.browser.world.links(window.browser.plane.current).map((l) => l.child), document.querySelector('.tools')?.innerText, document.querySelector('.emptyplace')?.outerHTML])); throw e; });
  console.log(`     asked ${(await w.page.locator('.emptyplace .asking').count()) ? 'in the middle' : 'at the tool bar'}`);
  await w.page.locator(ASKING).locator('textarea, input').first().fill(title);
  await w.page.locator(ASKING).locator('.go').click();
};
const kindPage = async (w, kind) => { if (await w.page.locator('.dna-back').count()) await w.page.locator('.dna-back').click(); await w.page.locator(`.dna-module[data-kinds~=${kind}]`).click(); await w.page.locator(`[data-model=${kind}] h3 button`).click(); };
/** What one can bring in is behind “Add”. */
const add = async (w) => { if (await w.page.locator('.dna-back').count()) await w.page.locator('.dna-back').click(); await w.page.locator('.dna-add').click(); };
await kindPage(yuki, 'Task');
await Promise.all([yuki.page.locator('.dna-side [data-word="!make Task"]').click(), mira.page.locator('.dna-came [data-word="!make Task"]').click()]);
await Promise.all([make(yuki, 'Sweep the kitchen'), make(mira, 'Buy soap')]);
const both = (w, s) => poll(async () => { const t = await w.tree(s, 'Task'); return /Sweep the kitchen/.test(t) && /Buy soap/.test(t); }, 20000);
ok('both make the first thing right away, and each sees both', (await both(mira, at.mira)) && (await both(yuki, at.yuki)), [await mira.tree(at.mira, 'Task'), await yuki.tree(at.yuki, 'Task')]);

// ---- both take the same at once, and one takes it twice ----
await Promise.all([dna(mira, at.mira), dna(yuki, at.yuki)]);
await Promise.all([mira, yuki].map(async (w) => { await add(w); await w.page.locator(`${offer('decisions')} .dna-yes`).click(); await w.page.waitForSelector('dialog.trust'); }));
await Promise.all([yes(mira), yes(yuki)]);
ok('two take the same at the same moment: both have it', (await installed(mira, 'decisions', 'Decision')) && (await installed(yuki, 'decisions', 'Decision')), [await text(mira, '.dna'), await text(yuki, '.dna')]);
await poll(async () => { const [a, b] = await Promise.all([holds(mc, own.uuid), holds(yc, theirs.uuid)]); return JSON.stringify([a.kinds, new Set(a.flows).size]) === JSON.stringify([b.kinds, new Set(b.flows).size]); }, 20000);
for (const [name, c, uuid, w, s] of [['mira', mc, own.uuid, mira, at.mira], ['yuki', yc, theirs.uuid, yuki, at.yuki]]) {
  const { kinds } = await holds(c, uuid);
  ok(`${name}: one of each kind at the node`, kinds.join() === 'coasys://dna/decisions/Decision,coasys://dna/decisions/Option,coasys://dna/tasks/Task', kinds);
  let said = '';
  const times = (what) => (said.match(new RegExp(`^ +${what}\\b`, 'gm')) ?? []).length;
  // Both wrote the same statements: a node has them twice, and it is one flow all the same.
  ok(`${name}: and one flow for it, each state and step once`, await poll(async () => { said = await w.page.evaluate((x) => window.browser.engine.open(x, 'Decision', 'DESCRIBE'), s); return times('FLOW') === 1 && times('STATE') === 3 && times('STEP') === 3; }, 15000), said.slice(said.indexOf('FLOW')));
}
await mira.page.evaluate((s) => void window.browser.send(s, 'Decision', 'create', { title: 'Paint it green' }), at.mira);
const idOf = async (w, s, kind, title) => new RegExp(`RECORD <?([^\\s>]+)>?(?:(?!RECORD)[\\s\\S])*${title}`).exec(await w.tree(s, kind))?.[1].replaceAll('"', '');
let green;
await poll(async () => (green = await idOf(yuki, at.yuki, 'Decision', 'Paint it green')), 20000);
const vote = async (w, s) => { await poll(async () => (await w.tree(s, green)).includes('Deciding.agree'), 20000); await w.page.evaluate(([x, id]) => void window.browser.send(x, id, 'Deciding.agree', {}), [s, green]); };
await vote(mira, at.mira);
ok('what one agrees to is not agreed yet', await poll(async () => /HAVE 1/.test(await yuki.tree(at.yuki, green)), 20000) && !/STATE agreed/.test(await yuki.tree(at.yuki, green)), await yuki.tree(at.yuki, green));
await vote(yuki, at.yuki);
ok('and with the second it is, at both nodes', (await Promise.all([[mira, at.mira], [yuki, at.yuki]].map(([w, s]) => poll(async () => /STATE agreed/.test(await w.tree(s, green)), 25000)))).every(Boolean), [await mira.tree(at.mira, green), await yuki.tree(at.yuki, green)]);
const again = await mira.page.evaluate(([s, t]) => window.browser.change(s, '', 'bring', t, true), [at.mira, await mira.page.evaluate(() => window.browser.sets.find((x) => x.key === 'tasks').bundle)]);
ok('taken once more nothing is there twice', again === '' && (await holds(mc, own.uuid)).kinds.length === 3, again);

// ---- a kind changed: a field by each at the same moment, and how it looks ----
const field = async (w, name) => { await kindPage(w, 'Task'); await w.page.locator('[data-model=Task] .md-add button').first().click(); await w.page.keyboard.type(name); };
await Promise.all([field(mira, 'cost'), field(yuki, 'tools')]);
await Promise.all([mira, yuki].map((w) => w.page.locator('.md-bar .dna-yes').click()));
const has = async (w, ...names) => poll(async () => { const t = await text(w, '.dna-side'); return names.every((n) => t.toLowerCase().includes(n)); }, 20000);
ok('each adds a field at the same moment, and none is lost', (await has(mira, 'cost', 'tools')) && (await has(yuki, 'cost', 'tools')), [await text(mira, '.dna-side'), await text(yuki, '.dna-side')]);
await poll(async () => !(await mira.page.locator('dialog.kind').count()), 5000);
await kindPage(mira, 'Task');
await mira.page.locator('.dna-side [data-word="!edit Task"]').click();
await mira.page.locator('dialog.kind [name=kind]').fill('chore');
await mira.page.locator('dialog.kind [name=whatFor]').fill('Something in the house that somebody has to do');
await mira.page.locator('dialog.kind .icons button[title=hammer]').click();
await mira.page.locator('dialog.kind .colours button[data-tint=rose]').click();
await mira.shot('3-edit');
await mira.page.locator('dialog.kind button[type=submit]').click();
await yes(mira);
ok('another name, icon, colour and sentence: the other one sees it', await poll(async () => /chore/i.test(await text(yuki, '.dna-side h3')) && (await yuki.page.locator('.dna-side .dna-glyph').getAttribute('data-tint')) === 'rose', 20000), await text(yuki, '.dna-side'));
ok('and the sentence is where a call that is interpreted looks', await poll(async () => (await (await holds(yc, theirs.uuid)).p.shapes(['coasys://dna/tasks/Task']))[0].shape.interpretationHint === 'Something in the house that somebody has to do', 15000));
ok('what was made is still there', /Buy soap/.test(await mira.tree(at.mira, 'Task')));

// ---- one more state ----
await poll(async () => !(await mira.page.locator('dialog.kind').count()), 5000);
await kindPage(mira, 'Task');
await mira.page.locator('.dna-side [data-word="!flow Task"]').click();
for (const [n, v] of [['step', 'ask for a look'], ['from', 'doing'], ['to', 'in review'], ['means', 'somebody else looks at it']]) await mira.page.locator(`dialog.kind [name=${n}]`).fill(v);
await mira.shot('4-state');
await mira.page.locator('dialog.kind button[type=submit]').click();
await yes(mira);
ok('a state is added, and the other one sees it where it belongs on the way', await poll(async () => (await yuki.page.locator('.river text').allTextContents()).join().includes('open,doing,in review,done'), 20000), await yuki.page.locator('.river text').allTextContents());
const soap = await idOf(yuki, at.yuki, 'Task', 'Buy soap');
for (const step of ['Doing.begin', 'Doing.ask for a look']) {
  await poll(async () => (await yuki.tree(at.yuki, soap)).includes(step), 20000);
  await yuki.page.evaluate(([s, id, a]) => void window.browser.send(s, id, a, {}), [at.yuki, soap, step]);
}
ok('and a thing goes there', await poll(async () => /STATE "in review"/.test(await mira.tree(at.mira, soap)), 25000), await mira.tree(at.mira, soap));

// ---- in the middle of a call ----
await dna(mira, at.mira);
await add(mira);
ok('kinds were taken and one can still call here, so “Talk” is not offered', (await poll(async () => (await sets(mira)).includes('topics'), 15000)) && !(await sets(mira)).includes('talk'), await sets(mira));
await Promise.all([mira.go(`${at.mira}|`), yuki.go(`${at.yuki}|`)]);
const callable = await poll(async () => (await mira.call()).button?.offer !== undefined || (await mira.page.locator('.bar [data-call]').count()) > 0, 15000);
if (callable) {
  await mira.page.locator('.bar [data-call]').click();
  await poll(() => mira.page.evaluate(() => Boolean(window.browser.calls.where)), 20000);
  await poll(async () => (await yuki.page.locator('.bar [data-call]').count()) > 0, 20000);
  await yuki.page.waitForTimeout(1500);
  await yuki.page.locator('.bar [data-call]').click();
  await poll(() => yuki.page.evaluate(() => Boolean(window.browser.calls.where)), 20000);
}
const inCall = () => Promise.all([mira, yuki].map((w) => w.page.evaluate(() => Boolean(window.browser.calls.where))));
ok('both are in a call', (await inCall()).every(Boolean), [await inCall(), await mira.call()]);
await mira.page.locator('.tools [data-tool=more]').click();
await mira.page.locator('.kinds-all .further').click();
await mira.settle();
ok('“More kinds” leads to the sets, not to what is here already', await poll(() => mira.page.evaluate(() => { const r = document.querySelector('.flipside .dna-more')?.getBoundingClientRect(); return Boolean(r && r.top >= 0 && r.top < innerHeight / 2); }), 4000));
await mira.shot('5-in-call');
await mira.page.locator(`${offer('topics')} .dna-yes`).click();
await yes(mira);
ok('a set taken in the call can be used by the other at once', await poll(async () => (await yuki.page.locator('.tools [data-kind=Question]').count()) === 1, 20000), await text(yuki, '.tools'));
// With the mouse a kind is in the hand first; Enter in place of a press on the ground writes it by itself.
await yuki.page.locator('.tools [data-kind=Question]').click();
await yuki.page.keyboard.press('Enter');
await make(yuki, 'Who has the key?');
ok('and what they make comes to the first', await poll(async () => /Who has the key/.test(await mira.tree(at.mira, 'Question')), 20000));
await Promise.all([mira.shot('6-in-call-after'), yuki.shot('6-in-call-after')]);
ok('the call goes on', (await inCall()).every(Boolean), await inCall());
// ---- a card in the empty place, and the first thing ----
const second = await hall('Second hall');
await second.named();
await Promise.all([mira.go(`${second.at.mira}|`), yuki.go(`${second.at.yuki}|`)]);
await poll(async () => (await cards(mira).count()) === 4 && (await cards(yuki).count()) === 4, 20000);
/** The picture as it is, and once more in a light theme. */
const both2 = async (w, name) => {
  await w.shot(name);
  if (!shots) return;
  const was = await w.page.evaluate(() => window.browser.look.chosen);
  await w.page.evaluate(() => window.browser.look.choose('glow-light'));
  await w.settle();
  await w.shot(`${name}-light`);
  await w.page.evaluate((t) => window.browser.look.choose(t), was);
  await w.settle();
};
await both2(mira, '7-cards');
// With the outline beside the map the cards stay in the room that is left.
await mira.page.evaluate(() => window.browser.open('outline'));
await mira.settle();
ok('beside the outline nothing of them lies under it', await mira.page.evaluate(() => { const west = document.querySelector('.west'); const r = west && !west.hidden ? west.getBoundingClientRect() : null; return Boolean(r) && [...document.querySelectorAll('.emptyplace .card, .emptyplace .more button')].every((c) => c.getBoundingClientRect().left >= r.right); }), await mira.page.evaluate(() => document.querySelector('.west')?.getBoundingClientRect().toJSON()));
await mira.shot('7-cards-beside');
await mira.page.evaluate(() => window.browser.open(''));
await mira.settle();
const phone = await open('phone', world.mira.url, world.mira.token, { viewport: { width: 390, height: 844 } });
await phone.go(`${second.at.mira}|`);
await poll(async () => (await cards(phone).count()) === 4, 20000);
ok('on a phone the cards and both ways past them have room', await phone.page.locator('.emptyplace').evaluate((e) => { const all = [...e.querySelectorAll('.card, .more button')].map((c) => c.getBoundingClientRect()); return all.length === 6 && all.every((r) => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight - 60) && e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1; }), await phone.page.locator('.emptyplace').evaluate((e) => [e.scrollHeight, e.clientHeight, e.getBoundingClientRect().bottom]));
await both2(phone, '7-cards');
const press = async (w, key) => { await w.page.locator(`.emptyplace .card[data-bundle=${key}]`).click(); await yes(w); };
const asked = (w) => w.page.locator('.emptyplace .edit.first');
await press(mira, 'affairs');
ok('one press and a yes: the first thing is asked for in the middle, in the words for a person', await poll(async () => /^What should be true\?$/.test((await asked(mira).locator('.what').innerText({ timeout: 500 }).catch(() => '')).trim()), 20000), await text(mira, '.emptyplace'));
ok('and only that', (await asked(mira).locator('textarea, input').count()) === 1);
await both2(mira, '8-first');
await asked(mira).locator('textarea').fill('We know who comes');
await asked(mira).locator('textarea').press('Enter');
const states = async (w, s) => [...(await w.tree(s, 'StateOfAffair')).matchAll(/We know who comes/g)].length;
ok('Enter makes it, and both have it', await poll(async () => (await states(mira, second.at.mira)) > 0 && (await states(yuki, second.at.yuki)) > 0, 20000), [await mira.tree(second.at.mira, 'StateOfAffair'), await yuki.tree(second.at.yuki, 'StateOfAffair')]);
ok('and the question is gone, for who made it and for the other', await poll(async () => !(await asked(mira).count()) && !(await cards(mira).count()) && !(await cards(yuki).count()), 8000), [await text(mira, '.emptyplace'), await text(yuki, '.emptyplace')]);

const third = await hall('Third hall');
await third.named();
await phone.go(`${third.at.mira}|`);
await poll(async () => (await cards(phone).count()) === 4, 20000);
await press(phone, 'notes');
await poll(async () => (await asked(phone).count()) === 1, 20000);
ok('and nothing of the cards is left over the bar', await phone.page.evaluate(() => !document.querySelector('.emptyplace .card') && !document.elementFromPoint(100, 30).closest('.emptyplace')));
await both2(phone, '8-first');
await asked(phone).locator('textarea').fill('The key hangs by the door');
await asked(phone).locator('textarea').press('Enter');
ok('a note can be written at once on a phone too', await poll(async () => /The key hangs by the door/.test(await phone.tree(third.at.mira, 'Note')), 20000), await phone.tree(third.at.mira, 'Note'));

const fourth = await hall('Fourth hall');
await fourth.named();
await mira.go(`${fourth.at.mira}|`);
await poll(async () => (await cards(mira).count()) === 4, 20000);
await mira.page.locator('.emptyplace .more button').nth(1).click();
ok('“Only talk for now” takes the cards away, leaves a way back, and writes nothing into the place', await poll(async () => !(await cards(mira).count()) && (await mira.page.locator('.emptyplace .yes').count()) === 1, 10000) && !(await (await mc.perspective.all()).find((p) => p.uuid === fourth.own.uuid).shapes()).length, await text(mira, '.emptyplace'));
await mira.shot('9-talk');
await mira.page.locator('.emptyplace .yes').click();
ok('which brings them back', (await cards(mira).count()) === 4);

// ---- the name of a thing, and what a call that is interpreted is given to know ----
const held = (await (await mc.perspective.all()).find((p) => p.uuid === second.own.uuid).shapes()).map((x) => x.shape.toJSON());
const marked = (list) => list.map((s) => `${s.target_class.replace(/^.*[/#]/, '')}:${s.properties.filter((p) => p.identity).map((p) => p.name).join(' ')}`).sort().join();
ok('the node holds which field is the name', marked(held) === 'StateOfAffair:title', held.map((s) => s.properties.map((p) => [p.name, p.identity])));
// The map finds what is a tree by this: a field of a kind that leads to the same kind. It is read from what the kind says.
const link = () => mira.page.evaluate((s) => window.browser.world.about(s, 'StateOfAffair')?.each?.fields.filter((f) => f.type === 'ref' && f.of === 'StateOfAffair').map((f) => [f.name, f.many]), second.at.mira);
await mira.go(`${second.at.mira}|`);
ok('State of affairs says which of its links leads to its own kind, one to many', await poll(async () => JSON.stringify(await link()) === '[["requires",true]]', 15000), await link());
const tasks = (await (await mc.perspective.all()).find((p) => p.uuid === own.uuid).shapes(['coasys://dna/tasks/Task']))[0].shape.toJSON();
ok('and keeps it when a field is added to the kind', marked([tasks]) === 'Task:title', tasks.properties.map((p) => [p.name, p.identity]));
const change = (w, s, tree) => w.page.evaluate(([x, t]) => window.browser.change(x, '', 'shape', t, true), [s, tree]);
const word = (name, ...more) => [name, more.length && typeof more[0] === 'string' ? more.shift() : null, false, more];
const made = await change(mira, second.at.mira, word('SHAPE', word('NAME', 'Plant'), word('PROPERTY', word('NAME', 'sentence'), word('TYPE', 'string'))));
const plant = async () => (await (await mc.perspective.all()).find((p) => p.uuid === second.own.uuid).shapes()).map((x) => x.shape.toJSON()).filter((s) => s.target_class.endsWith('/Plant'));
ok('a kind made by hand says it too', made === '' && await poll(async () => marked(await plant()) === 'Plant:sentence', 10000), [made, await plant()]);
// Two of one name, made by hand: they stay two.
await mira.page.evaluate((s) => void window.browser.send(s, 'StateOfAffair', 'create', { title: 'We know who comes' }), second.at.mira);
ok('two things of the same name stay two: nothing is merged and nothing refused', await poll(async () => (await states(mira, second.at.mira)) === 2 && (await states(yuki, second.at.yuki)) === 2, 20000), await mira.tree(second.at.mira, 'StateOfAffair'));

const MODEL = Number(process.env.MODEL_PORT ?? Number(new URL(world.mira.url).port) + 90);
const script = `${process.env.AD4M_WORLD}/interpret.json`;
writeFileSync(script, JSON.stringify([{ when: 'who brings the soup', say: JSON.stringify([{ class: 'StateOfAffair', title: 'we know  who comes' }, { class: 'StateOfAffair', title: 'We know who brings the soup' }]) }]));
const model = spawn(process.execPath, [new URL('./fake-model.mjs', import.meta.url).pathname, String(MODEL), script], { stdio: 'inherit' });
process.on('exit', () => model.kill());
const rpc = await new Promise((ready, no) => {
  const ws = new WebSocket(`${world.mira.url.replace('http', 'ws')}/api/v1/ws?token=${encodeURIComponent(world.mira.admin)}`);
  const wait = new Map();
  let n = 0;
  ws.onerror = () => no(new Error('no line'));
  ws.onmessage = (m) => { const f = JSON.parse(m.data); wait.get(f.id)?.(f); };
  ws.onopen = () => ready((type, params = {}) => new Promise((good, bad) => { const id = `c${++n}`; wait.set(id, (f) => (f.error ? bad(new Error(`${type}: ${f.error.message}`)) : good(f.result))); ws.send(JSON.stringify({ id, type, params })); }));
});
await poll(() => fetch(`http://127.0.0.1:${MODEL}/seen`).then((r) => r.ok, () => false), 5000);
const end2 = await rpc('ai.addEndpoint', { name: 'scripted', kind: 'OPEN_AI_COMPATIBLE', baseUrl: `http://127.0.0.1:${MODEL}`, capabilities: ['chat'] });
const added = await rpc('ai.addModel', { model: { name: 'scripted', modelType: 'LLM', endpointId: end2.id ?? end2, remoteModel: 'scripted', nativeTools: true } });
await rpc('ai.setDefaultModel', { modelType: 'LLM', id: added.id ?? added });
const state = held.find((s) => s.target_class.endsWith('/StateOfAffair')).target_class;
await mc.perspective.runInterpretation(second.own.uuid, [{ speaker: world.dids.mira, text: 'We still need to know who brings the soup.', timestamp: new Date().toISOString() }], 'ad4m://obj/heard-', [state]);
const seen = await (await fetch(`http://127.0.0.1:${MODEL}/seen`)).json();
ok('an interpreted call is given the things that are there, by their names', /We know who comes/.test(seen.at(-1)?.said ?? ''), seen.at(-1)?.said);
// What is heard is a suggestion until somebody keeps it, and the page does not list it: the node is asked.
const titles = () => mc.perspective.modelQuery(second.own.uuid, state, '{}').then((r) => r.instances.map((i) => i.title));
ok('what it hears that is new comes', await poll(async () => (await titles()).includes('We know who brings the soup'), 20000), await titles());
ok('and what is there already does not come a second time', (await titles()).length === 3, await titles());
model.kill();

// ---- a note at once: it is offered before its set is there, and the set comes with the first one ----
const fifth = await hall('Fifth hall');
await fifth.named();
await mira.go(`${fifth.at.mira}|`);
await yuki.go(`${fifth.at.yuki}|`);
const chips = (w) => w.page.locator('.tools [data-kind] .w').allInnerTexts().then((l) => l.map((s) => s.trim()).join());
const inside = (client, uuid) => client.perspective.all().then((all) => all.find((x) => x.uuid === uuid).shapes()).then((s) => s.length);
ok('an empty place has Note in the bar, and no kind', await poll(async () => (await chips(mira)) === 'Note', 20000) && (await inside(mc, fifth.own.uuid)) === 0, [await chips(mira), await inside(mc, fifth.own.uuid)]);
await mira.shot('9-note-offered');
await mira.page.locator('.tools [data-kind=Note]').click();
await mira.page.locator('.writer textarea').fill('The ladder is in the shed');
ok('pressed, one writes, and nothing is brought yet', (await inside(mc, fifth.own.uuid)) === 0);
await mira.page.keyboard.press('Enter');
await mira.page.keyboard.press('Escape');
const noted = (w, s, t) => w.tree(s, 'Note').then((x) => x.includes(t));
ok('the note is there, for both, without a question', await poll(async () => (await noted(mira, fifth.at.mira, 'The ladder is in the shed')) && (await noted(yuki, fifth.at.yuki, 'The ladder is in the shed')), 30000) && !(await mira.page.locator('dialog.trust').count()), [await mira.tree(fifth.at.mira, 'Note'), await text(mira, '.saying')]);
ok('and the bar has the one Note', await poll(async () => (await chips(mira)) === 'Note' && (await chips(yuki)) === 'Note', 15000) && (await inside(mc, fifth.own.uuid)) === 1, [await chips(mira), await chips(yuki), await inside(mc, fifth.own.uuid)]);

// At a thing that is there already, where only another set was taken.
const sixth = await hall('Sixth hall');
await sixth.named();
await mira.go(`${sixth.at.mira}|`);
await poll(async () => (await cards(mira).count()) === 4, 20000);
await press(mira, 'affairs');
await asked(mira).locator('textarea').fill('The roof holds');
await asked(mira).locator('textarea').press('Enter');
ok('another set is taken: Note is offered beside it', await poll(async () => (await chips(mira)) === 'State of affairs,Note', 20000), await chips(mira));
const goal = () => mira.page.evaluate(() => { const { world, plane, hands } = window.browser; const t = world.map(plane.current)?.things.find((x) => x.name === 'The roof holds'); if (t) hands.choosing(t.id); return Boolean(t); });
await poll(goal, 15000);
await mira.page.locator('.tools [data-kind=Note]').click();
ok('with a thing chosen, the note is written below it', await poll(async () => /below “The roof holds”/.test(await text(mira, '.writer .what')), 8000), await text(mira, '.writer'));
await mira.page.locator('.writer textarea').fill('Tiles are in the yard');
await mira.page.keyboard.press('Enter');
await mira.page.keyboard.press('Escape');
const up = () => mira.page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); const i = m?.things.findIndex((x) => x.name === 'Tiles are in the yard') ?? -1; return i < 0 || m.by[i] < 0 ? '' : m.things[m.by[i]].name; });
ok('and it hangs there', await poll(async () => (await up()) === 'The roof holds', 30000), [await up(), await text(mira, '.saying'), await mira.tree(sixth.at.mira, 'Note')]);
await mira.shot('9-note-below');
// What was written last is the chosen one once it is here, unless the person presses something else first. The panel is asked for by a call of
// the page, which is no press: so only when that has happened, or the late one takes the panel back.
const chosen = () => mira.page.evaluate(() => { const { world, hands } = window.browser; return hands.chosen ? world.label(hands.chosen).name : ''; });
ok('and it is the chosen one then', await poll(async () => (await chosen()) === 'Tiles are in the yard', 15000), await chosen());

// ---- what somebody else made of a kind behind “More” ----
await mira.page.evaluate((s) => window.browser.change(s, '', 'bring', window.browser.sets.find((x) => x.key === 'coasys').bundle, true), sixth.at.mira);
await mira.page.mouse.move(720, 450); // Nothing moves in the bar while the pointer is on it.
const barred = () => mira.page.locator('.tools [data-kind]').evaluateAll((l) => l.map((e) => e.dataset.kind));
await poll(async () => (await barred()).length === 5, 20000);
const [before, hidden] = [await barred(), ['Question', 'Position', 'AgendaItem', 'ActionItem', 'DiscussionTopic']];
const away = hidden.find((k) => !before.includes(k));
await yuki.go(`${sixth.at.yuki}|`);
await poll(async () => (await yuki.tree(sixth.at.yuki, away)).includes('create'), 30000);
await yuki.page.evaluate(([s, k]) => void window.browser.send(s, k, 'create', { [{ Question: 'text', Position: 'statement' }[k] ?? 'title']: 'Who brings the ladder?' }), [sixth.at.yuki, away]);
ok('a set was added and somebody else made a thing of a kind behind “More”: it gets a place in the bar, without a reload, and State of affairs keeps one', before[0] === 'StateOfAffair' && await poll(async () => { const now = await barred(); return now.includes(away) && now.includes('StateOfAffair'); }, 30000), [before, away, await barred()]);

// ---- the panel speaks to a person ----
const panel = async (name) => {
  await mira.page.evaluate((n) => { const { world, plane, hands } = window.browser; window.browser.map.choose(world.map(plane.current).things.find((x) => x.name === n).id); }, name);
  await poll(async () => (await text(mira, '.inspector h2')) === name, 8000);
  await mira.settle(700);
  return mira.page.evaluate(() => ({ fields: [...document.querySelectorAll('.inspector .row .what')].map((e) => e.textContent).join(' | '), values: [...document.querySelectorAll('.inspector .row .value')].map((e) => e.textContent).join(' | '), head: document.querySelector('.inspector .head').innerText }));
};
const stated = await panel('The roof holds');
ok('a field is asked in words for a person, an empty one is a quiet “add …”', stated.fields === 'How far it is | Who carries it | Why it matters | title' && stated.values === 'add … | add … | add … | The roof holds', stated);
ok('what stands inside is not listed as a field too, and nothing reads “not set”', !/requires|has to be true/i.test(stated.fields) && !/not set/i.test(`${stated.values} ${stated.head}`), stated);
await mira.shot('9-panel');
const note = await panel('Tiles are in the yard');
ok('what a note is about is said once, and can be changed there', /About/.test(note.fields) && (await text(mira, '.inspector')).split('The roof holds').length === 2, note);

for (const [n, w] of Object.entries({ mira, yuki, reader, phone })) ok(`${n}: nothing went wrong on the page`, w.errors.length === 0, w.errors);
await browser.close();
end();
