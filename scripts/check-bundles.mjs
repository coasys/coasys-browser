/**
 * Bringing kinds into a place, together: an empty place shared by people at two nodes, a bundle taken by one and used by the other,
 * the same taken by both at once, a field and a state added, all of it in the middle of a call too, and somebody who may only look.
 *
 *   PORT=… AD4M_WORLD=… node scripts/check-bundles.mjs [folder for pictures]      (the world of `people-world.mjs`)
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const { Perspective } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));

const shots = process.argv[2];
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));

// ---- a new shared place with nothing in it ----
const own = await mc.perspective.add('Empty hall');
const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'Empty hall' }));
const url = await mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
const theirs = await yc.neighbourhood.joinFromUrl(url);
const at = { mira: sourceOf(world.mira, own.uuid), yuki: sourceOf(world.yuki, theirs.uuid) };

const browser = await launch();
const open = async (name, url, token, how = { viewport: { width: 1440, height: 900 } }) => person(await browser.newContext({ ...how, permissions: ['camera', 'microphone'] }), { url, token, shots, name: `${name}-`, shut: true, one: true, strip: true });
const [mira, yuki, reader] = await Promise.all([open('mira', world.mira.url, world.mira.token), open('yuki', world.yuki.url, world.yuki.token), open('reader', world.mira.url, world.mira.read)]);
const text = (w, q) => w.page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText).join('\n'), q);
const yes = async (w) => { await w.page.waitForSelector('dialog.trust'); await w.page.locator('dialog.trust button[name=do]').click(); };
const dna = (w, s) => w.go(`${s}|`, `${s}|/?`);
const offer = (key) => `.dna-offer[data-bundle=${key}]`;
const installed = (w, key, kind) => poll(async () => (await w.page.locator(`.dna-group[data-group=${key}] [data-kind=${kind}]`).count()) === 1, 20000);
/** What a node holds: its kinds by their addresses, and each flow with how often its states and steps are there. */
const holds = async (client, uuid) => {
  const p = (await client.perspective.all()).find((x) => x.uuid === uuid);
  const flows = await p.sdnaFlows();
  return { kinds: (await p.shapes()).map((s) => s.shape.targetClass ?? s.shape.toJSON().target_class).filter((c) => !c.startsWith('ad4m://')).sort(), flows, p };
};

// ---- empty: how to begin ----
await Promise.all([mira.go(`${at.mira}|`), dna(yuki, at.yuki), dna(reader, at.mira)]);
ok('an empty place says that nothing is here, and how to begin', await poll(() => mira.page.locator('.emptyplace:not([hidden]) button').isVisible(), 15000), await text(mira, '.emptyplace'));
await mira.shot('1-empty');
await mira.page.locator('.emptyplace button').click();
await mira.settle();
ok('the page asks what one wants to work with, with sets to take', /What do you want to work with/.test(await text(mira, '.dna-begin')) && (await mira.page.locator('.dna-offer').count()) >= 8, await text(mira, '.dna'));
ok('and shows what is in one before it is taken', /title, notes, who, due/.test(await mira.page.locator(offer('tasks')).evaluate((e) => { e.querySelector('details').open = true; return e.innerText; })));
ok('who may only look sees the page, no button to change it, and why', /connected to look only/.test(await text(reader, '.dna-shut')) && !(await reader.page.locator('.dna-yes, .dna [data-word^="!"]').count()) && !/You can begin/.test(await text(reader, '.dna')), await text(reader, '.dna'));
await reader.shot('1-reader');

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
ok('with its icon, its colour and how it moves', (await yuki.page.locator('[data-kind=Task]').getAttribute('data-tint')) === 'moss' && /open → doing → done/.test(await text(yuki, '[data-kind=Task]')), await text(yuki, '[data-kind=Task]'));
await Promise.all([mira.shot('2-taken'), yuki.shot('2-taken')]);
const make = async (w, title) => {
  await w.page.locator('.tray .asking').waitFor({ timeout: 8000 });
  await w.page.locator('.tray .asking textarea, .tray .asking input').first().fill(title);
  await w.page.locator('.tray .asking .go').click();
};
const kindPage = async (w, kind) => { if (await w.page.locator('.dna-back').count()) await w.page.locator('.dna-back').click(); await w.page.locator(`.dna-list [data-kind=${kind}]`).click(); };
await kindPage(yuki, 'Task');
await Promise.all([yuki.page.locator('.dna-side [data-word="!make Task"]').click(), mira.page.locator('.dna-came [data-word="!make Task"]').click()]);
await Promise.all([make(yuki, 'Sweep the kitchen'), make(mira, 'Buy soap')]);
const both = (w, s) => poll(async () => { const t = await w.tree(s, 'Task'); return /Sweep the kitchen/.test(t) && /Buy soap/.test(t); }, 20000);
ok('both make the first thing right away, and each sees both', (await both(mira, at.mira)) && (await both(yuki, at.yuki)), [await mira.tree(at.mira, 'Task'), await yuki.tree(at.yuki, 'Task')]);

// ---- both take the same at once, and one takes it twice ----
await Promise.all([dna(mira, at.mira), dna(yuki, at.yuki)]);
await Promise.all([mira, yuki].map(async (w) => { await w.page.locator(`${offer('decisions')} .dna-yes`).click(); await w.page.waitForSelector('dialog.trust'); }));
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
const field = async (w, name) => { await kindPage(w, 'Task'); await w.page.locator('.dna-side [data-word="!field Task"]').click(); await w.page.locator('dialog.kind [name=field]').fill(name); await w.page.locator('dialog.kind button[type=submit]').click(); await w.page.waitForSelector('dialog.trust'); };
await Promise.all([field(mira, 'cost'), field(yuki, 'tools')]);
await Promise.all([yes(mira), yes(yuki)]);
const has = async (w, ...names) => poll(async () => { const t = await text(w, '.dna-side'); return names.every((n) => t.includes(n)); }, 20000);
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
if (await yuki.page.locator('.dna-back').count()) await yuki.page.locator('.dna-back').click();
ok('another name, icon, colour and sentence: the other one sees it', await poll(async () => /chore/i.test(await text(yuki, '[data-kind=Task]')) && (await yuki.page.locator('[data-kind=Task]').getAttribute('data-tint')) === 'rose', 20000), await text(yuki, '.dna-list'));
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
ok('a state is added, and the other one sees it where it belongs on the way', await poll(async () => /open → doing → in review → done/.test(await text(yuki, '[data-kind=Task]')), 20000), await text(yuki, '[data-kind=Task]'));
const soap = await idOf(yuki, at.yuki, 'Task', 'Buy soap');
for (const step of ['Doing.begin', 'Doing.ask for a look']) {
  await poll(async () => (await yuki.tree(at.yuki, soap)).includes(step), 20000);
  await yuki.page.evaluate(([s, id, a]) => void window.browser.send(s, id, a, {}), [at.yuki, soap, step]);
}
ok('and a thing goes there', await poll(async () => /STATE "in review"/.test(await mira.tree(at.mira, soap)), 25000), await mira.tree(at.mira, soap));

// ---- in the middle of a call ----
await dna(mira, at.mira);
await mira.page.locator(`${offer('talk')} .dna-yes`).click();
await yes(mira);
ok('with “Talk” one can call here', await poll(async () => (await installed(yuki, 'talk', 'Call')), 20000));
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
await mira.page.locator('.tray .more').click();
await mira.settle();
ok('“More kinds” leads to the sets, not to what is here already', await poll(() => mira.page.evaluate(() => { const r = document.querySelector('.frame.current .dna-more')?.getBoundingClientRect(); return Boolean(r && r.top >= 0 && r.top < innerHeight / 2); }), 4000));
await mira.shot('5-in-call');
await mira.page.locator(`${offer('topics')} .dna-yes`).click();
await yes(mira);
ok('a set taken in the call can be used by the other at once', await poll(async () => (await yuki.page.locator('.tray .kinds button[data-kind=Question]').count()) === 1, 20000), await text(yuki, '.tray'));
await yuki.page.locator('.tray .kinds button[data-kind=Question]').click();
await make(yuki, 'Who has the key?');
ok('and what they make comes to the first', await poll(async () => /Who has the key/.test(await mira.tree(at.mira, 'Question')), 20000));
await Promise.all([mira.shot('6-in-call-after'), yuki.shot('6-in-call-after')]);
ok('the call goes on', (await inCall()).every(Boolean), await inCall());
for (const [n, w] of Object.entries({ mira, yuki, reader })) ok(`${n}: nothing went wrong on the page`, w.errors.length === 0, w.errors);
await browser.close();
end();
