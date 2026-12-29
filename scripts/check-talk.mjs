/**
 * Every shared place has a chat: in a space as We makes it, in one with kinds of its own and in one with nothing in it, between two
 * people at two nodes, for somebody who may only read, and on a phone; and a sign where something new was said. Over `people-world.mjs` and a new `world-talk.mjs`.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-talk.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const { blossom, empty, garden } = world;
const outside = { mira: new Ad4mClient(world.mira.url, world.mira.admin), yuki: new Ad4mClient(world.yuki.url, world.yuki.admin) };
const rows = async (n, uuid, cls, q = {}) => (await outside[n].perspective.modelQuery(uuid, cls, JSON.stringify(q))).instances;
const [LIST, TEXT] = ['we://CollectionBlock', 'we://TextBlock'];
const inside = (id, predicate = 'ad4m://has_child') => ({ parent: { id, predicate } });
const at = { mira: (s) => sourceOf(world.mira, s.uuid), yuki: (s) => sourceOf(world.yuki, s.yuki) };
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const now = Date.now().toString(36);

const browser = await launch();
const open = async (name, more = {}, view = { width: 1440, height: 900 }) => person(await browser.newContext({ viewport: view, ...(view.width < 700 ? { hasTouch: true, isMobile: true } : {}) }), { ...world.mira, shots, name: `${name}-`, one: true, ...more });
const [mira, yuki] = await Promise.all([open('mira'), open('yuki', world.yuki)]);
const lines = (p) => p.page.evaluate(() => [...document.querySelectorAll(':is(.west, .ask-body) > .side [data-lines] [data-line]')].map((e) => e.innerText.replace(/\s+/g, ' ')));
const reads = (p, text, ms = 20000) => p.until((t) => [...document.querySelectorAll(':is(.west, .ask-body) > .side [data-lines] [data-line]')].some((e) => e.innerText.includes(t)), text, ms);
const field = (p) => p.page.locator('.askline[data-to=chat] textarea:not([hidden])').count();
const cards = (p) => p.page.evaluate(() => { const { world, plane } = window.browser; return (world.map(plane.current)?.things ?? []).map((t) => world.label(t.id).name); });
const said = (p) => p.page.locator(':is(.west, .ask-body) > .side').innerText();

// ---- a space as We makes it ----

await Promise.all([mira.go(`${at.mira(blossom)}|`), yuki.go(`${at.yuki(blossom)}|`)]);
ok('We: what was written in We is read here', await reads(mira, 'Written in We: hello street.') && await reads(yuki, 'Written in We: hello street.'), await said(mira));
ok('We: with the answer to it, and to what it is one', (await lines(mira)).some((l) => /↩ .*hello street.* Answered in We: hello back/.test(l)), await lines(mira));
ok('We: a paragraph of a post, a line of a channel and what was spoken are not in it', !/Bring a chair|pear is in flower|Spoken line/.test(await said(mira)), await said(mira));
await mira.say(`Hello from here ${now}`);
ok('We: a line of mine is read at the other node', await reads(yuki, `Hello from here ${now}`), await said(yuki));
await yuki.say(`And back ${now}`);
ok('We: and one back', await reads(mira, `And back ${now}`), await said(mira));
const mine = (await rows('yuki', blossom.yuki, TEXT, inside('t://root'))).find((r) => r.text === `Hello from here ${now}`);
ok('We: it is kept as We keeps one: a typed text in the collection of the space', mine?.source === 'typed' && mine.author === world.dids.mira, mine);
ok('We: no kind was added', (await (await outside.mira.perspective.byUUID(blossom.uuid)).shapes()).length === 9);
ok('We: neither the lines nor the collection they are in are things on the map', !(await cards(mira)).some((c) => /hello|And back|^channel$|I have a ladder/i.test(c)) && (await cards(mira)).includes('Hang the lamps'), await cards(mira));
await mira.shot('1-we');

const TASK = `|${enc('t://task')}`;
await mira.go(`${at.mira(blossom)}|`, `${at.mira(blossom)}${TASK}`);
ok('We: at a thing the chat is that thing’s: what was commented in We', await reads(mira, 'Commented in We: I have a ladder.') && !/hello street/.test(await said(mira)) && /Write to Hang the lamps/.test(await mira.page.locator('.askline textarea').getAttribute('placeholder')), await said(mira));
await mira.say(`About the lamps only ${now}`);
ok('We: a line at a thing hangs on that thing, as a comment of We', await poll(async () => { const all = await rows('yuki', blossom.yuki, LIST, inside('t://task', 'we://response')); const c = all.find((r) => r.textContent === `About the lamps only ${now}`); return c?.kind === 'reply' && c.mode === 'document' && (await rows('yuki', blossom.yuki, LIST, inside('t://task', 'we://thread'))).some((r) => r.id === c.id) && (await rows('yuki', blossom.yuki, TEXT, inside(c.id)))[0]?.text === c.textContent; }, 15000), await rows('mira', blossom.uuid, LIST, inside('t://task', 'we://response')));
ok('We: with the document We draws it from', JSON.parse(Buffer.from((await rows('mira', blossom.uuid, LIST, inside('t://task', 'we://response'))).find((r) => r.textContent.includes(now))?.editorState.split(',')[1] ?? 'W10=', 'base64').toString())[0]?.text === `About the lamps only ${now}`);
ok('We: it is read there', await reads(mira, `About the lamps only ${now}`), await said(mira));
await yuki.page.waitForTimeout(500);
ok('We: and never in the chat of the whole space', !(await said(yuki)).includes('About the lamps only') && !(await rows('mira', blossom.uuid, TEXT, inside('t://root'))).some((r) => /About the lamps/.test(r.text)), await said(yuki));
await yuki.go(`${at.yuki(blossom)}|`, `${at.yuki(blossom)}${TASK}`);
ok('We: the other one reads it at the thing', await reads(yuki, `About the lamps only ${now}`), await said(yuki));
await mira.shot('2-we-thing');
await mira.go(`${at.mira(blossom)}|`, `${at.mira(blossom)}|${enc('t://post')}`);
await mira.say(`I bring two ${now}`);
ok('We: at a post it is a comment, and not a paragraph of somebody’s text', await poll(async () => (await rows('mira', blossom.uuid, LIST, inside('t://post', 'we://response'))).length === 1, 8000) && (await rows('mira', blossom.uuid, TEXT, inside('t://post'))).length === 1);

await mira.go(`${at.mira(blossom)}|`);
await mira.page.waitForTimeout(600);
ok('We: and it is no thing of the place', !(await cards(mira)).some((c) => /I bring two|About the lamps/.test(c)), await cards(mira));

// ---- a space with kinds of its own ----

const G = [`${at.mira(garden)}|`, `${at.yuki(garden)}|`];
const kinds = async () => (await (await outside.mira.perspective.byUUID(garden.uuid)).shapes()).map((s) => s.name).sort().join();
const before = await kinds();
await Promise.all([mira.go(G[0]), yuki.go(G[1])]);
await reads(mira, 'Good morning, everybody.');
await mira.say(`The beans are up ${now}`);
ok('own: the chat has what the space has for it, at both nodes', await reads(yuki, `The beans are up ${now}`) && await reads(yuki, 'Good morning, everybody.'), await said(yuki));
await mira.go(G[0], `${G[0]}${enc('work://hedge')}`);
await mira.say(`Only of the hedge ${now}`);
ok('own: at a thing it hangs on the thing', await reads(mira, `Only of the hedge ${now}`) && !(await said(yuki)).includes('Only of the hedge'), await said(mira));
ok('own: and no kind was added', (await kinds()) === before && !(await kinds()).includes('TextBlock'), [before, await kinds()]);

/** A view somebody brought: its button asks for the kinds of a chat. The engine says no to every view, also when the place offers it. */
const old = await open('old', { one: false });
await old.page.evaluate((t) => window.browser.world.bring('sly', t), `FRAGMENT
  FORMAT 1
  NAME "Sly"
  SIZE large
  USES ( PREFIX we, ADDRESS builtin:we )
  FOR Topic
  BODY
    we:button
      PROP ( NAME data-sly, VALUE true )
      ON ( EVENT click )
        DO ( SEND ( OP act, ARGS ( ARG "", ARG begin-talk, ARG ( OBJECT ) ), ELSE ( SET_LOCAL ( NAME no, VALUE <result/message> ) ) ) )
      TEXT "Water all"`);
await old.go(G[0], `${at.mira(garden)}|Topic`, `${G[0]}${enc('work://hedge')}`);
const offered = /NAME begin-talk/.test(await old.tree(at.mira(garden), ''));
const pressed = await old.page.locator('.frame.current [data-sly]').click({ timeout: 5000 }).then(() => true, () => false);
await old.page.waitForTimeout(1200);
ok('no view can put the kinds of a chat in: nothing is asked and nothing is sent', offered && pressed && !(await old.page.locator('dialog.trust').count()) && !old.wire.some((w) => /registerShapes|mutate/.test(w.type)) && (await kinds()) === before, [offered, pressed, old.wire.map((w) => w.type).filter((t) => /register|mutate/.test(t)), await kinds()]);

// ---- a shared space with nothing in it ----

const E = [`${at.mira(empty)}|`, `${at.yuki(empty)}|`];
await Promise.all([mira.go(E[0]), yuki.go(E[1])]);
ok('empty: there is a chat, and a field', await mira.until(() => /Nobody has written here yet/.test(document.querySelector(':is(.west, .ask-body) > .side').innerText)) && (await field(mira)) === 1, await said(mira));
await mira.shot('3-empty');
await Promise.all([mira.say(`First ${now}`), yuki.say(`Also first ${now}`)]);
ok('empty: two write the first message at the same moment, and both read both', await Promise.all([reads(mira, `Also first ${now}`, 30000), reads(yuki, `First ${now}`, 30000), reads(mira, `First ${now}`, 30000)]).then((l) => l.every(Boolean)), [await said(mira), await said(yuki)]);
await mira.say(`Second ${now}`);
ok('empty: what comes after goes the same way, each once', await reads(yuki, `Second ${now}`) && (await rows('yuki', empty.yuki, TEXT)).length === 3 && (await rows('yuki', empty.yuki, LIST)).length === 1, [await rows('yuki', empty.yuki, TEXT)]);
ok('empty: and it is no thing on the map', !(await cards(mira)).length, await cards(mira));
await mira.shot('4-empty-after');

// ---- something new was said while one was elsewhere ----

const away = await open('away', { shut: true });
const button = () => away.page.locator('.bar [data-talk]').getAttribute('data-news').catch(() => null);
const signs = () => away.page.evaluate(() => [...document.querySelectorAll('.map-who .news')].filter((e) => e.getClientRects().length).map((e) => e.dataset.news));
const B = [`${at.mira(blossom)}|`, `${at.yuki(blossom)}|`];
await away.go(B[0]);
await away.page.waitForTimeout(1500);
ok('new: what was there before is not new', !(await signs()).length && (await button()) === null, [await signs(), await button()]);
await yuki.go(B[1]);
await yuki.say(`New for the street ${now}`);
ok('new: a line in the place one is in, with the talk shut: a sign at the button', await poll(async () => (await button()) === 'yes', 10000), await button());
await yuki.go(B[1], `${B[1].slice(0, -1)}${TASK}`);
await yuki.say(`New about the lamps ${now}`);
ok('new: a line at a thing: a sign at that thing on the map, and at no other', await poll(async () => (await signs()).join() === 't://task', 10000), await signs());
await away.shot('7-new');
await away.go();
const home = () => away.page.evaluate((id) => { const f = [...document.querySelectorAll('.frame')].find((e) => e.dataset.path?.endsWith(`/${id}`)); return f?.dataset.news ?? null; }, B[0]);
ok('new: and at home at the space', await poll(async () => (await home()) === 'yes', 8000), await home());
await away.shot('8-new-at-home');
await away.go(B[0]);
await away.page.locator('.bar [data-talk]').click();
ok('new: read, the sign at the button goes, and that at the thing stays', await reads(away, `New for the street ${now}`) && await poll(async () => (await button()) === null, 5000) && (await signs()).join() === 't://task', [await button(), await signs()]);
await away.page.reload();
await away.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000);
await away.settle(700);
await away.go(B[0], `${B[0].slice(0, -1)}${TASK}`);
ok('new: it is kept on this device, and read there it is gone too', await reads(away, `New about the lamps ${now}`) && await away.go(B[0]).then(() => poll(async () => !(await signs()).length && (await button()) === null, 5000)), [await signs(), await button()]);
await away.say(`Mine ${now}`);
await away.page.waitForTimeout(1500);
ok('new: what I say myself is not', (await button()) === null && !(await signs()).length);
await away.go(G[0]);
await yuki.go(G[1], `${G[1]}${enc('work://hedge')}`);
await yuki.say(`New about the hedge ${now}`);
ok('new: the same in a space with kinds of its own', await poll(async () => (await signs()).join() === 'work://hedge', 10000), await signs());

// ---- who may only read, and a phone ----

const reader = await open('reader', { token: world.mira.read });
await reader.go(`${at.mira(blossom)}|`);
ok('a reader sees the talk and no field', await reads(reader, 'Written in We: hello street.') && !(await field(reader)) && /You can only read here/.test(await reader.page.locator('.ask-why').innerText()), await reader.page.locator('.askline').innerText());
await reader.go(`${at.mira(blossom)}|`, `${at.mira(blossom)}${TASK}`);
ok('also at a thing', await reads(reader, 'I have a ladder') && !(await field(reader)), await said(reader));
await reader.go(`${at.mira(garden)}|`);
ok('and in a space with kinds of its own', await reads(reader, 'Good morning, everybody.') && !(await field(reader)) && !reader.writes(), await said(reader));
await reader.shot('5-reader');
const phone = await open('phone', {}, { width: 390, height: 844 });
await phone.go(`${at.mira(blossom)}|`);
await reads(phone, 'hello street');
await phone.say(`From the phone ${now}`);
ok('phone: one reads and writes', await reads(phone, `From the phone ${now}`), await said(phone));
const small = await phone.page.evaluate(() => [...document.querySelectorAll('.bar we-button, .bar button')].filter((b) => b.getClientRects().length).map((b) => Math.round(b.getBoundingClientRect().width)));
ok('phone: nothing in the bar is too small to press', Math.min(...small) >= 30, small);
await phone.shot('6-phone');
ok('no mistakes on the pages', ![mira, yuki, reader, phone, away].some((p) => p.errors.length), [mira, yuki, reader, phone, away].map((p) => p.errors));
await browser.close();
end();
