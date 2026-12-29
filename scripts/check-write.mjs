/**
 * Writing, talking and calling in spaces, over a throwaway executor with the spaces of `world-write.mjs`.
 * A second page is the second person's window; a client with the world's own credential looks at the
 * executor from outside.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-write.mjs [folder for pictures]
 *
 * The one map for all, as everybody has it: a kind is not a level, a new thing comes from its chip in the tray,
 * and a field is a row beside the map.
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf, uuidOf } from './lib.mjs';
// Before launch(), so the old-bar init script is not installed.
process.env.WAYS ??= 'one';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const outside = new Ad4mClient(world.url, world.admin);
const [W, D, Q, R] = ['workshop', 'declared', 'quiet', 'river'].map((n) => sourceOf(world, world.spaces[n].uuid));
const N = `${sourceOf(world, 'node')}|`;
const rows = async (source, cls, where) => JSON.parse(JSON.stringify(await outside.perspective.modelQuery(uuidOf(source), `work://${cls}`, JSON.stringify(where ? { where } : {})))).instances;
const ROOF = 'work:%2F%2Froof';
// The answers that are played here are those to a write: the page asks other things over the same line.
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

const browser = await launch();
const [one, two] = [await browser.newContext({ viewport: { width: 1600, height: 900 } }), await browser.newContext({ viewport: { width: 1600, height: 900 } })];
/** The second person's camera shows red, so that the first can tell whose picture arrives. */
await two.addInitScript(() => {
  navigator.mediaDevices.getUserMedia = async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 320, height: 240 });
    const g = c.getContext('2d');
    setInterval(() => { g.fillStyle = `rgb(${220 + Math.random() * 20},0,0)`; g.fillRect(0, 0, 320, 240); }, 60);
    const sound = new AudioContext();
    const out = sound.createMediaStreamDestination();
    const tone = sound.createOscillator();
    tone.connect(out);
    tone.start();
    return new MediaStream([...c.captureStream(15).getTracks(), ...out.stream.getTracks()]);
  };
});
const a = await person(one, { ...world, token: world.write, query: 'why=1', shots });
const b = await person(two, { ...world, token: world.write, query: 'why=1', shots, name: 'second-' });

/** What the map of a place holds, once it has been drawn. */
const mapOf = (p, id) => p.page.evaluate((i) => { const m = window.browser.world.map(i); return m && { n: m.things.length, names: m.things.map((x) => x.name), kinds: m.things.map((x) => x.kind), ids: m.things.map((x) => x.id) }; }, id);
const trayText = (p) => p.page.locator('.tray .kinds button').allInnerTexts().then((s) => s.map((x) => x.trim().toLowerCase()));
/** The things of one kind are lit on the space's map. */
const lit = (p) => p.page.evaluate(() => { const { world, plane } = window.browser; const out = world.siftedOut(plane.current); const m = world.map(plane.current); return out && m ? m.things.filter((_, i) => !out[i]).map((x) => x.kind) : undefined; });
/** A kind's chip asks for the new thing over the tray. There is no empty circle for it. */
const askNew = async (p, kind) => { await p.page.locator('.tray .kinds button', { hasText: new RegExp(`^${kind}$`, 'i') }).click(); await p.page.waitForSelector('.tray .asking textarea, .tray .asking input', { timeout: 4000 }); await p.settle(80); };
/** Be on a record, with what is known of it beside the map. */
const show = async (p, id) => {
  if ((await p.at()) !== id) { await p.page.evaluate((i) => window.browser.plane.enter(i), id); await p.settle(); }
  if (!(await p.page.locator('.inspector .row, .about .row').count())) { await p.page.evaluate((i) => window.browser.hands.choosing(i), id); await p.settle(250); }
  await p.until(() => document.querySelectorAll('.inspector .row, .about .row').length > 0, null, 8000);
};
/** A field is a row beside the map. On the place itself that row is in About; a circle that is still drawn is pressed where it stands. */
const openField = async (p, field) => {
  const sel = `.dock:not([hidden]) :is(.inspector, .about) .row[data-field$="/.${field}"] button.value`;
  let row = p.page.locator(sel);
  if (!(await row.count())) {
    const about = p.page.locator('.bar [data-about]');
    if ((await about.count()) && !(await p.page.locator('.dock:not([hidden]) .about').count())) await about.click();
    await p.until((name) => Boolean(document.querySelector(`.dock:not([hidden]) :is(.inspector, .about) .row[data-field$="/.${name}"] button.value`)), field, 4000);
    row = p.page.locator(sel);
  }
  if (await row.count()) {
    const button = row.first();
    await button.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await button.click();
    const opened = p.page.locator(`.dock:not([hidden]) .row[data-field$="/.${field}"].writing .edit`);
    await opened.waitFor({ state: 'visible', timeout: 4000 });
    const input = opened.locator('input, textarea');
    if (await input.count()) await input.click();
  } else await p.tap(`${await p.at()}/.${field}`);
  await p.page.waitForSelector('.edit textarea, .edit input, .edit .picks button', { timeout: 4000 });
  await p.settle(80);
};
const editBox = (p) => p.page.locator('.inspector .edit, .about .edit, .tray .asking, .over .edit').last();
/** Delete or Remove: on the inspector when the map has chosen the thing, otherwise on the rim. */
const actNamed = async (p, word) => {
  const there = p.page.locator(`.inspector [data-act="${word}"], .rim [data-act="${word}"]`).first();
  if (await there.count()) await there.click();
  else await p.page.locator('.rim button', { hasText: word }).click();
};

// ---- 1 and 2: records, on the one map ----

await a.shot('01-level-0');
await a.go(`${W}|`);
// Few things are shown as they are, and every kind that can be made is in the tray, used or not.
await a.until(() => document.querySelectorAll('.tray .kinds button').length === 6, null, 20000);
await a.until((i) => (window.browser.world.map(i)?.things.length ?? 0) > 1, `${W}|`, 20000);
const spaceMap = await mapOf(a, `${W}|`);
ok('a space shows what is in it, and its shapes in the tray, the unused ones too, where one can write', (await trayText(a)).sort().join() === 'call,comment,message,person,step,topic' && spaceMap.names.includes('Mira') && spaceMap.names.includes('The roof before winter'), spaceMap);
ok('and they are drawn', await a.until(() => { const m = window.browser.world.map(window.browser.plane.current); return Boolean(m && m.things.length > 1 && document.querySelectorAll('.map-near [data-id]').length > 0 && document.querySelectorAll('.frame.near').length === 0); }));
await a.settle();
await a.shot('02-space-with-chat');
await a.go(`${W}|`, `${W}|Topic`);
// A kind is not a level: the space stays, only topics are lit, and the chip is the only way to make one.
const onlyTopics = await lit(a);
// A kind is not its own level, so the tray still lists every kind of the space. The Topic chip is the way to make one, and there is no empty circle beside the topics.
ok('something new comes from the tray', (await a.at()) === `${W}|` && (await trayText(a)).includes('topic') && !(await a.circles(`${W}|Topic`)).some((c) => c.tone) && (await a.page.locator('.frame.near').count()) === 0, { at: await a.at(), tray: await trayText(a), lit: onlyTopics });
await a.shot('03-group-empty-circle');
await askNew(a, 'topic');
ok('a press opens it for writing, with no form', (await a.page.locator('.tray .asking textarea, .edit textarea').count()) === 1 && (await a.page.locator('form:visible').count()) === 0);
await a.page.keyboard.press('Enter');
ok('what is needed is asked for in the circle, and nothing is sent', /needed/.test(await a.page.locator('.edit .note').textContent()) && a.writes() === 0, await a.page.locator('.edit').innerText());
await a.page.keyboard.type('A shed for');
await a.shot('04-writing-in-the-circle');
await a.page.keyboard.press('Escape');
ok('Esc closes it and stays on the level', (await a.at()) === `${W}|` && (await a.page.locator('.edit').count()) === 0);
await askNew(a, 'topic');
ok('what was typed is still there', (await a.page.locator('.tray .asking textarea, .edit textarea').first().inputValue()) === 'A shed for');
await a.type('A shed for the bicycles');
await a.page.keyboard.press('Escape');
await a.page.waitForTimeout(400);
ok('Esc for a box that closed by itself just now does not lead out of the place', (await a.at()) === `${W}|`, await a.at());
ok('create: the executor has it', await poll(async () => (await rows(W, 'Topic')).some((r) => r.title === 'A shed for the bicycles')));
ok('and it is a circle without a reload', await a.until((g) => window.browser.world.map(g)?.things.some((t) => t.name === 'A shed for the bicycles'), `${W}|`));
const shed = (await mapOf(a, `${W}|`)).ids[(await mapOf(a, `${W}|`)).names.findIndex((n) => n.startsWith('A shed'))];
await show(a, shed);
await a.shot('05-new-record');
const emptyNames = await a.page.locator('.inspector .row').evaluateAll((rows) => rows.filter((r) => r.querySelector('.value.none')).map((r) => r.dataset.field.split('/.').pop()).sort().join());
ok('its empty fields are empty circles', emptyNames === 'notes,owner,people,state,urgent,weight', emptyNames);
const id = decodeURIComponent(shed.split('|')[1]);
const field = async (name) => (await rows(W, 'Topic', { id }))[0]?.[name];
await openField(a, 'title');
await a.type('A shed for four bicycles');
ok('a text is written where it stands', await poll(async () => (await field('title')) === 'A shed for four bicycles'));
await a.settle();
ok('and one is back at the record', (await a.at()) === shed, await a.at());
await openField(a, 'state');
await a.shot('06-choice');
await a.page.locator('.edit button', { hasText: 'agreed' }).click();
ok('a choice is picked', await poll(async () => (await field('state')) === 'agreed'));
await a.settle();
await openField(a, 'urgent');
await a.page.locator('.edit button', { hasText: 'yes' }).click();
ok('a yes or no', await poll(async () => String(await field('urgent')) === 'true'), await field('urgent'));
await a.settle();
await openField(a, 'weight');
await a.type('heavy');
ok('a number that is none is refused in its circle, before the socket', /not a number/.test(await a.page.locator('.edit .note').textContent()), await a.page.locator('.edit').innerText());
await a.shot('07-refused-at-once');
await a.type('4.5');
ok('a number', await poll(async () => Number(await field('weight')) === 4.5), await field('weight'));
await a.settle();
await openField(a, 'owner');
await a.page.locator('.edit button', { hasText: 'Tomas' }).click();
ok('a reference is picked by its name', await poll(async () => String(await field('owner')).includes('tomas')), await field('owner'));
await a.settle();
await outside.perspective.byUUID(uuidOf(W)).then((s) => s.mutate(Array.from({ length: 60 }, (_, i) => ({ op: 'create', class: 'Person', id: `work://p${i}`, values: { name: `Person ${i}` } }))));
ok('picked, the list is shut and stays so', !(await a.page.locator('.frame .edit').count()));
const sheet = () => a.page.evaluate(() => { const el = [...document.querySelectorAll('.paper')].find((e) => e.getBoundingClientRect().width > 20) || document.querySelector('.inspector'); const r = el.getBoundingClientRect(); return [r.x, r.y, r.width].map(Math.round).join(); });
const stood = await sheet();
await a.page.waitForTimeout(1500);
ok('the sheet stays where it is while others write', (await sheet()) === stood, [stood, await sheet()]);
await openField(a, 'people');
ok('what is not among the newest fifty can be found by its name', await a.until(() => /more: write to find them/.test(document.querySelector('.edit .note').textContent)) && (await a.page.locator('.edit input').fill('mir'), await a.until(() => [...document.querySelectorAll('.edit .picks button')].map((b) => b.textContent).join() === 'Mira')), await a.page.locator('.edit').innerText());
await a.page.locator('.edit input').fill('');
for (const name of ['Mira', 'Tomas']) {
  await a.page.locator('.edit input').fill(name);
  await a.page.locator('.edit .picks button', { hasText: name }).click();
}
await a.shot('08-picking-many');
await a.page.locator('.edit button', { hasText: 'Keep' }).click();
ok('and many', await poll(async () => (await field('people'))?.length === 2), await field('people'));
await a.settle();
await openField(a, 'weight');
await a.page.keyboard.press('Control+A');
await a.page.keyboard.press('Delete');
await a.page.keyboard.press('Enter');
ok('an emptied field is taken away', await poll(async () => (await field('weight')) == null), await field('weight'));
await a.settle();
const before = a.writes();
await openField(a, 'title');
await a.page.keyboard.press('Enter');
await a.settle();
ok('a field that was not changed sends nothing', a.writes() === before);


await actNamed(a, 'Delete');
await a.page.waitForTimeout(150);
await a.shot('09-delete-asks');
ok('delete asks first, by its name, in the circle', /Delete “A shed for four bicycles”/.test(await editBox(a).innerText()));
await editBox(a).locator('button', { hasText: 'No' }).click();
ok('and "no" sends nothing', a.writes() === before && (await rows(W, 'Topic', { id })).length === 1);
await actNamed(a, 'Delete');
await editBox(a).locator('button.danger').click();
ok('delete: the executor no longer has it', await poll(async () => (await rows(W, 'Topic', { id })).length === 0));
ok('and one is in the group it was in', await a.until((g) => window.browser.plane.current === g, `${W}|`), await a.at());
await a.settle();

// ---- refused by the executor ----
await a.go(`${W}|`, `${W}|Topic`, `${W}|${ROOF}`);
await show(a, `${W}|${ROOF}`);
// The answer of the executor is played here: a real one needs two writes in the same instant.
await a.page.evaluate(() => { const { rpc } = window.node; const call = rpc.call.bind(rpc); rpc.call = (t, p) => { if (t !== 'perspective.mutate') return call(t, p); rpc.call = call; return Promise.reject({ code: 409, message: 'op 0: somebody else changed it at the same time' }); }; });
await openField(a, 'notes');
await a.type('Three tiles are loose.');
await a.settle(300);
const notesId = `${W}|${ROOF}/.notes`;
const notes = await a.page.evaluate((i) => ({ ...window.browser.world.label(i), row: document.querySelector(`.inspector .row[data-field="${i}"] .note, .about .row[data-field="${i}"] .note`)?.textContent ?? '' }), notesId);
ok('a refusal that comes later stands in the circle it was written in', notes.tone === 'refused' && /somebody else changed it/.test(notes.kind) && /somebody else changed it/.test(notes.row), notes);
await a.shot('10-refused-later');
await openField(a, 'notes');
ok('with what was typed', (await a.page.locator('.edit textarea').inputValue()) === 'Three tiles are loose.');
await a.type('Three tiles are loose.');
ok('and can be sent again', await poll(async () => (await rows(W, 'Topic', { id: 'work://roof' }))[0].notes === 'Three tiles are loose.'));
await a.settle();

// ---- a view that deletes ----
await outside.perspective.byUUID(uuidOf(W)).then((s) => s.mutate([{ op: 'create', class: 'Topic', id: 'work://old', values: { title: 'An old one' } }]));
await a.until((g) => window.browser.world.links(g).length, `${W}|work:%2F%2Fold`);
await a.until((s) => !/PENDING/.test(window.browser.engine.open(s, 'work://old')), W);
const questions = [];
let yes = false;
const asks = (d) => { questions.push(d.message()); void (yes ? d.accept() : d.dismiss()); };
a.page.on('dialog', asks);
const kept = await a.act(W, 'EMIT ( DELETE work://old )');
ok('DELETE from a view is asked about by the host, and "no" sends nothing', /KIND cancelled/.test(kept) && /^Delete “An old one”/.test(questions[0]) && (await rows(W, 'Topic', { id: 'work://old' })).length === 1, [kept, questions]);
yes = true;
await a.act(W, 'EMIT ( DELETE work://old )');
ok('and "yes" does it', await poll(async () => (await rows(W, 'Topic', { id: 'work://old' })).length === 0), questions);
a.page.off('dialog', asks);

// ---- the line breaks before the answer ----
await a.go(`${W}|`, `${W}|Topic`);
const breaks = () => a.page.evaluate(() => { const { rpc } = window.node; const call = rpc.call.bind(rpc); rpc.call = (t, p) => { if (t !== 'perspective.mutate') return call(t, p); rpc.call = call; const r = call(t, p); setTimeout(() => rpc.cut()); return r; }; });
const titled = async (title) => (await rows(W, 'Topic', { title })).length;
await breaks();
await askNew(a, 'topic');
await a.type('Lost and found');
ok('a line that breaks before the answer: not known if it was saved', await a.until(() => /not known if this was saved/.test(document.querySelector('.tray .note')?.textContent ?? '')), await a.page.locator('.tray').innerText());
await a.settle(1200);
await a.shot('10b-not-known');
ok('it was, this time', await poll(async () => (await titled('Lost and found')) === 1), await titled('Lost and found'));
await askNew(a, 'topic');
await a.page.keyboard.press('Enter');
ok('the same sent again is the same one: no second record, and the note goes', (await a.until(() => !document.querySelector('.tray .note'))) && (await titled('Lost and found')) === 1, [await titled('Lost and found'), await mapOf(a, `${W}|`)]);
await a.settle();
// The view for records, over the same line. A kind is kept as a level only while it is that view.
await a.page.evaluate((id) => window.browser.world.setMode(id, 'view'), `${W}|Topic`);
await a.go(`${W}|`, `${W}|Topic`);
await a.page.evaluate(() => window.browser.plane.refresh());
await a.settle(700);
const form = a.page.locator('.frame.current [data-action="create"]');
const typedIn = () => form.locator('we-input[name="title"]').evaluate((e) => e.value);
await breaks();
await form.locator('we-input[name="title"] input').fill('From the form');
await form.locator('we-button').click();
ok('a form keeps what was typed until it is known to be saved', (await a.until(() => document.querySelector('.frame.current [data-last="unknown"]'))) && (await typedIn()) === 'From the form', await typedIn());
await a.page.waitForTimeout(1500);
await form.locator('we-button').click();
ok('sent again it is saved once, and the form is empty', (await a.until(() => document.querySelector('.frame.current [data-last="done"]'))) && (await titled('From the form')) === 1 && (await typedIn()) === '', [await titled('From the form'), await typedIn()]);
await a.page.evaluate((id) => { const { world, plane } = window.browser; world.setMode(id, 'data'); plane.refresh(); }, `${W}|Topic`);
await a.go(`${W}|`);

// ---- nothing that was not offered ----
const sent = a.writes();
const forced = await Promise.all([
  a.act(W, 'EMIT ( OP act ( ARG "work://roof", ARG "nothing", ARG ( OBJECT ) ) )'),
  a.act(W, 'EMIT ( OP act ( ARG "work://roof", ARG edit, ARG ( OBJECT ( ENTRY ( NAME secret, VALUE "x" ) ) ) ) )'),
  a.act(W, 'EMIT ( OP act ( ARG "work://roof", ARG edit, ARG ( OBJECT ( ENTRY ( NAME type, VALUE "work://Person" ) ) ) ) )'),
  a.act(W, 'EMIT ( OP act ( ARG "work://not-there", ARG delete, ARG ( OBJECT ) ) )'),
  a.act(W, 'EMIT ( OP act ( ARG Topic, ARG delete, ARG ( OBJECT ) ) )'),
  a.act(W, 'EMIT ( OP act ( ARG "work://roof", ARG edit, ARG ( OBJECT ( ENTRY ( NAME state, VALUE "melted" ) ) ) ) )'),
  a.act(W, 'EMIT ( CREATE Nothing ( title "x" ) )'),
  a.act(W, 'EMIT ( PUBLISH x )'),
]);
ok('what the CAN does not hold is refused, eight ways', forced.every((f) => f.startsWith('REFUSAL')), forced);
await a.page.waitForTimeout(200);
ok('and none of it reached the socket', a.writes() === sent, a.wire.slice(-3));

// ---- 3: talking ----
// Straight to a record of a space nobody was in: what comes while the camera moves may move the circles.
await a.go(`${Q}|`, `${Q}|Topic`, `${Q}|${ROOF}`);
await a.settle(900);
const off = await a.page.evaluate(() => {
  const { world, plane } = window.browser;
  const disc = document.querySelector('.frame.current .disc');
  let x; let w;
  if (disc) { const r = disc.getBoundingClientRect(); x = r.x; w = r.width; }
  else {
    const m = world.map(plane.current);
    const s = plane.seen(plane.currentPath);
    const S = plane.span * s.k;
    const i = m.tops[0] ?? 0;
    x = s.x + m.x[i] * S - 1; w = 2;
  }
  const [west, dock] = ['.west', '.dock'].map((sel) => document.querySelector(`${sel}:not([hidden])`)?.offsetWidth ?? 0);
  return Math.round(Math.abs(x + w / 2 - (innerWidth + west - dock) / 2));
});
ok('the camera is on the circle one is in', off < 4, off);
const seen = {};
for (const [name, path] of Object.entries({
  'level 0': [], 'the node': [N], 'the list of perspectives': [N, `${N}Perspective`], 'one perspective of the list': [N, `${N}Perspective`, `${N}Perspective%2F${uuidOf(W)}`],
  'workshop': [`${W}|`], 'workshop, the topics': [`${W}|`, `${W}|Topic`], 'workshop, a topic': [`${W}|`, `${W}|Topic`, `${W}|${ROOF}`], 'workshop, a message': [`${W}|`, `${W}|Message`, `${W}|work:%2F%2Fhello`],
  'declared': [`${D}|`], 'declared, a topic': [`${D}|`, `${D}|Topic`, `${D}|${ROOF}`],
  'quiet': [`${Q}|`], 'quiet, a topic': [`${Q}|`, `${Q}|Topic`, `${Q}|${ROOF}`], 'river': [`${R}|`],
})) {
  await a.go(...path);
  await a.settle(250);
  seen[name] = await a.says();
  if (/a topic/.test(name)) await a.shot(`11-chat-${name.replace(/\W+/g, '-')}`);
}
console.log(Object.entries(seen).map(([k, v]) => `     ${k.padEnd(30)} ${v.shown ? v.kinds.join(', ') : '-'}   (${v.why})`).join('\n'));
const kinds = (n) => (seen[n].shown ? seen[n].kinds.join() : '');
ok('a chat in the space and on its records, by the form of the shapes', kinds('workshop') === 'Message' && kinds('workshop, the topics') === 'Message' && kinds('workshop, a topic').startsWith('Comment,Message') && kinds('workshop, a message') === 'Message', seen);
ok('the form alone can not tell a step from a comment', kinds('workshop, a topic') === 'Comment,Message,Step');
ok('where the shapes say which are messages, only those are', kinds('declared') === 'Message' && kinds('declared, a topic') === 'Comment,Message');
// On the one map a kind is not a level, so the topics stay on the space and keep its chat. A place of one's own still has none.
ok('none on the node, on the list of perspectives, on a group, or where no shape takes a line', ['level 0', 'the node', 'the list of perspectives', 'one perspective of the list', 'quiet', 'quiet, a topic'].every((n) => !seen[n].shown), Object.entries(seen).filter(([, v]) => v.shown).map(([k]) => k));
// A shared place has a chat always. What it needs for that comes in with the first message, and nothing before it (`check-talk.mjs`).
ok('a shared space whose kinds take no line has a chat all the same, and no kind for it yet', seen.river.shown && !seen.river.kinds.length, seen.river);

await a.go(`${D}|`, `${D}|Topic`, `${D}|${ROOF}`);
await b.go(`${D}|`, `${D}|Topic`, `${D}|${ROOF}`);
const shows = (p, t) => p.until((t) => document.querySelector('.side [data-lines]')?.innerText.includes(t), t);
await a.say('Who has a long ladder?');
let t0 = Date.now();
ok('a line of the first window is in the second', await shows(b, 'Who has a long ladder?'));
console.log(`     after ${Date.now() - t0} ms`);
await b.say('I do. Saturday?');
t0 = Date.now();
ok('and the other way', await shows(a, 'I do. Saturday?'));
console.log(`     after ${Date.now() - t0} ms`);
ok('it is a record of the shape, tied to the topic', (await rows(D, 'Comment', { topic: 'work://roof' })).map((r) => r.text).sort().join('|') === 'I can bring a ladder.|I do. Saturday?|Who has a long ladder?', await rows(D, 'Comment'));
ok('the field is empty again', (await a.page.locator('.side we-input input').inputValue()) === '');
await a.settle();
await a.shot('12-two-windows');
await b.shot('12-two-windows');
await a.page.evaluate(() => { const { rpc } = window.node; const call = rpc.call.bind(rpc); rpc.call = (t, p) => { if (t !== 'perspective.mutate') return call(t, p); rpc.call = call; return Promise.reject({ code: 403, message: 'not a member any more' }); }; });
await a.say('Lost words');
ok('a refused line says so and comes back into the field', (await a.until(() => /not a member any more/.test(document.querySelector('.side [data-refused]')?.textContent ?? ''))) && (await a.page.locator('.side we-input input').inputValue()) === 'Lost words');
await a.shot('13-chat-refused');
await a.page.locator('.side we-input input').fill('');
await a.page.locator('.bar [data-talk]').click();
await a.settle();
ok('shut, it leaves a button and gives the room back', (await a.page.locator('.bar [data-talk]').isVisible()) && !(await a.says()).shown);
await a.page.locator('.bar [data-talk]').click();
await a.settle();
await a.page.evaluate(() => window.node.rpc.cut());
await a.page.waitForTimeout(1500);
await a.say('After the line broke');
ok('the line for writing comes back by itself', await shows(b, 'After the line broke'));

// ---- 4: calling ----
await a.go(`${W}|`);
await a.settle(300);
ok('no call where no shape says it is one', (await a.call()).button === null && /says it is a call/.test((await a.call()).why), await a.call());
await a.go(`${Q}|`);
ok('nor in a space of one\'s own', (await a.call()).button === null);
await a.go(`${D}|`);
ok('a call where the shape is one and the space can carry it', await a.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call'; }), await a.call());
await a.page.evaluate(() => { const { rpc } = window.node; const call = rpc.call.bind(rpc); window.asked = []; rpc.call = (t, p) => { if (t !== 'perspective.mutate') return call(t, p); window.asked.push(t); rpc.call = call; return new Promise((_, no) => setTimeout(() => no({ code: 403, message: 'no calls today' }), 300)); }; });
await a.page.locator('.bar [data-call]').click();
ok('a call that is refused is no call: nobody sits in it alone, and it says why', (await a.until(() => /no calls today/.test(document.querySelector('.saying').textContent))) && (await a.page.locator('.call video').count()) === 0 && (await a.call()).button.label === 'Call' && (await rows(D, 'Call')).length === 0, [await a.page.locator('.saying').innerText(), await a.call()]);
await a.page.locator('.bar [data-call]').click();
ok('starting one makes its record, with me in it', await poll(async () => (await rows(D, 'Call')).some((c) => c.started && !c.ended && c.present?.length === 1)), await rows(D, 'Call'));
await b.go(`${D}|`);
ok('the other window is offered to join', await b.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label.startsWith('Join'); }), await b.call());
await b.shot('14-join');
await b.page.locator('.bar [data-call]').click();
const red = () => { const v = [...document.querySelectorAll('.call video')].find((v) => v.dataset.id !== 'own'); if (!v?.videoWidth) return false; const c = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }); const g = c.getContext('2d'); g.drawImage(v, 0, 0, 8, 8); const [r, gr] = g.getImageData(4, 4, 1, 1).data; return r > 150 && gr < 80; };
ok('the first sees the second\'s picture', await a.until(red, null, 15000));
ok('and hears it: a live track that carries sound', await a.page.evaluate(async () => { const v = [...document.querySelectorAll('.call video')].find((v) => v.dataset.id !== 'own'); const x = new AudioContext(); const n = x.createAnalyser(); x.createMediaStreamSource(v.srcObject).connect(n); await x.resume(); const d = new Uint8Array(n.fftSize); for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 100)); n.getByteTimeDomainData(d); if (Math.max(...d) - Math.min(...d) > 20) return true; } return false; }));
await a.settle();
await a.shot('15-in-a-call');
await b.shot('15-in-a-call');
await a.go(`${D}|`, `${D}|Topic`);
ok('the call stays while one goes elsewhere', (await a.page.locator('.call video').count()) === 2);
await b.page.locator('.call [data-leave]').click();
ok('one leaves, the other stays', (await a.until(() => document.querySelectorAll('.call video').length === 1, null, 10000)) && (await rows(D, 'Call')).every((c) => !c.ended));
await a.page.locator('.call [data-leave]').click();
ok('the last one out ends it', await poll(async () => (await rows(D, 'Call')).every((c) => c.ended)), await rows(D, 'Call'));
await a.go(`${D}|`);
ok('and a new one is offered', await a.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call'; }), await a.call());

// ---- a view of a template writes through the same CAN ----
const T = sourceOf(world, world.spaces.tools.uuid);
await a.go(`${T}|`);
await a.page.evaluate((i) => { window.browser.world.setMode(i, 'view'); window.browser.plane.refresh(); }, `${T}|`);
await a.settle(900);
const loans = async () => (await outside.perspective.modelQuery(uuidOf(T), 'tool://Loan', '{}')).instances.length;
const had = await loans();
await a.page.locator('.frame.current .rect').getByText('Borrow', { exact: true }).first().click();
ok('a ported template writes: a tool is borrowed', await poll(async () => (await loans()) === had + 1), [had, await loans(), await a.page.locator('.saying').innerText()]);

// ---- somebody who may only read ----
const c = await person(one, { ...world, token: world.token, query: 'why=1' });
await c.go(`${D}|`, `${D}|Topic`, `${D}|${ROOF}`);
await show(c, `${D}|${ROOF}`);
// They read what the others say, and there is nothing to write with.
ok('a reader is offered nothing: no empty circle, no rim, no field in the chat, no call', (await c.page.locator('.inspector .row, .about .row').count()) > 0 && (await c.page.locator('.inspector button.value, .about button.value, .inspector [data-act="Delete"], .tray .kinds button').count()) === 0 && (await c.page.locator('.rim').count()) === 0 && (await c.says()).shown && !(await c.says()).kinds.length && (await c.page.locator('.west > .side we-input').count()) === 0 && (await c.call()).button === null, [await c.says(), await c.page.locator('.inspector, .tray').allInnerTexts()]);
const no = await c.act(D, 'EMIT ( OP act ( ARG "work://roof", ARG delete, ARG ( OBJECT ) ) )');
ok('and a write forced past the tree is refused before the socket', /read-only.*needs perspective:UPDATE/.test(no) && c.writes() === 0, no);

// ---- somebody whose rights the page can not find out: the executor words its refusals another way ----
const blind = await browser.newContext({ viewport: { width: 1600, height: 900 } });
await blind.routeWebSocket(/api\/v1\/ws/, (ws) => { const real = ws.connectToServer(); real.onMessage((m) => ws.send(String(m).replaceAll('you have capabilities', 'this grant has'))); });
const u = await person(blind, { ...world, token: world.write });
await u.go(`${D}|`, `${D}|Topic`, `${D}|${ROOF}`);
await show(u, `${D}|${ROOF}`);
ok('what a session may do is not known: nothing is offered that writes, and it says why', (await u.page.locator('.inspector .row, .about .row').count()) > 0 && (await u.page.locator('.inspector button.value, .about button.value, .inspector [data-act="Delete"], .tray .kinds button').count()) === 0 && (await u.page.locator('.rim').count()) === 0 && /could not be found out/.test(await u.page.locator('.ad4m > .why').innerText()), [await u.page.locator('.inspector, .tray').allInnerTexts(), await u.page.locator('.ad4m > .why').innerText()]);
const never = await u.act(D, 'EMIT ( OP act ( ARG "work://roof", ARG delete, ARG ( OBJECT ) ) )');
ok('nor sent', /could not be found out/.test(never) && u.writes() === 0, never);
await u.shot('18-not-known');

// ---- the settings of the node, for its operator ----
const o = await person(one, { ...world, token: world.admin, shots });
const S = `${N}Settings%2F-`;
const config = () => JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/config.json`, 'utf8'));
await o.go(N, `${N}Settings`, S);
await show(o, S);
await o.shot('16-node-settings');
await openField(o, 'mcp_port');
await o.type('15001');
ok('a setting of the node is written where it stands', await poll(async () => config().mcp_port === 15001), config());
await o.settle();
await openField(o, 'local_ai_device');
ok('a setting with a few choices is picked, not typed', (await o.page.locator('.edit .picks button').allInnerTexts()).join() === 'cpu,cuda,metal,vulkan,rocm,–', await o.page.locator('.edit').innerText());
await o.page.keyboard.press('Escape');
await o.settle();
await openField(o, 'mcp_port');
await o.type('99999');
ok('one the executor refuses says why, in its circle', await o.until((i) => /99999|u16/.test(window.browser.world.label(i).kind ?? '') && window.browser.world.label(i).tone === 'refused', `${S}/.mcp_port`), await o.page.evaluate((i) => ({ label: window.browser.world.label(i), row: document.querySelector(`.row[data-field="${i}"]`)?.innerText ?? '' }), `${S}/.mcp_port`));
await o.settle();
await o.shot('17-setting-refused');
// What the record offers: its circles. A flag of the start is in About as a fact, and is not one of them.
const held = (await o.circles(S)).map((x) => x.name);
ok('what a flag of its start holds is not offered', !held.some((n) => /^(Port|App data path|Sfu bind addr)$/i.test(n)), held);
await o.go();
ok('at the start the ways to have a place stand on the land', (await o.page.locator('.land-words [data-make]').allInnerTexts()).join() === 'Join with a link,New shared place,New place, only me', await o.page.locator('.land-words [data-make]').allInnerTexts());
await o.page.locator('.land-words [data-make=create]').click();
await o.page.locator('.land-ask [data-kit=""]').click();
await o.type('Made at level 0');
const pressed = Date.now();
// A node can take its time: then the page says that it is being made, all the while.
ok('a new space that is not there yet is said to be coming', await o.until(() => window.browser.world.links('home').some((l) => window.browser.world.label(l.child).name === 'Made at level 0') || /Made at level 0/.test(document.querySelector('.making:not([hidden])')?.textContent ?? ''), undefined, 1500));
ok('it is made, and has a place', await o.until(() => window.browser.world.links('home').some((l) => window.browser.world.label(l.child).name === 'Made at level 0'), undefined, 60000));
console.log(`     after ${Date.now() - pressed} ms`);
await o.settle();
const made = (await o.circles('home')).find((x) => x.name === 'Made at level 0').id.split('|')[0];
await o.go(N, `${N}Perspective`, `${N}Perspective%2F${uuidOf(made)}`);
await show(o, `${N}Perspective%2F${uuidOf(made)}`);
await openField(o, 'name');
await o.type('Renamed in place');
ok('and renamed where its name stands', await poll(async () => (await outside.perspective.all()).some((p) => p.name === 'Renamed in place')));
await o.settle();
await actNamed(o, 'Remove');
await editBox(o).locator('button.danger').click();
ok('and removed after a question', await poll(async () => !(await outside.perspective.all()).some((p) => p.uuid === uuidOf(made))));

ok('no errors in the pages', [...a.errors, ...b.errors, ...c.errors, ...u.errors, ...o.errors].length === 0, [...a.errors, ...b.errors, ...c.errors, ...u.errors, ...o.errors]);
const named = {};
for (const w of a.wire) named[w.type] = (named[w.type] ?? 0) + 1;
console.log(`     over the line, first window: ${Object.entries(named).map(([k, v]) => `${v} ${k}`).join(', ')}`);
await browser.close();
outside.close();
end();
