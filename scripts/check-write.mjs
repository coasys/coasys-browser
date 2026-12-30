/**
 * Writing, talking and calling in spaces, over a throwaway executor with the spaces of `world-write.mjs`.
 * A second page is the second person's window; a client with the world's own credential looks at the
 * executor from outside.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-write.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, choose, counter, launch, person, poll, sourceOf, uuidOf, WORDS } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const outside = new Ad4mClient(world.url, world.admin);
const [W, D, Q, R] = ['workshop', 'declared', 'quiet', 'river'].map((n) => sourceOf(world, world.spaces[n].uuid));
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

// ---- 1 and 2: records, in their circles ----

await a.shot('01-level-0');
await a.go(`${W}|`);
// Few things are shown as they are, and every kind that can be made is in the tray, used or not.
await a.until(() => document.querySelectorAll('.tools [data-kind]').length === 5);
/** All there are: five stand in the bar, and every one behind More. */
const allKinds = async () => { await a.page.locator('.tools [data-tool=more]').click(); const all = (await a.page.locator('.kinds-all [data-kind] .w').allInnerTexts()).map((s) => s.trim().toLowerCase()).sort().join(); await a.page.locator('.tools [data-tool=more]').click(); return all; };
// The tray is there before it is known how many things there are.
await a.until((i) => window.browser.world.links(i).length > 1, `${W}|`);
ok('a space shows what is in it, and its shapes in the tray, the unused ones too, where one can write', (await allKinds()) === 'call,comment,message,note,person,step,topic' && (await a.circles(`${W}|`)).some((c) => c.name === 'People') && (await a.circles(`${W}|`)).some((c) => c.form === 'card'), await a.circles(`${W}|`));
ok('and they are drawn', await a.until(() => document.querySelectorAll('.frame.current ~ .frame.near').length === window.browser.world.links(window.browser.plane.current).length));
await a.settle();
await a.shot('02-space-with-chat');
await a.go(`${W}|`, `${W}|Topic`);
// Where a place says what can be in it the tray makes it, and there is no second way in the group.
const empty = { id: `${W}|Topic/+create` };
ok('something new comes from the tray, and a note is offered beside it', (await a.page.locator('.tools [data-kind] .w').allInnerTexts()).map((s) => s.trim().toLowerCase()).join() === 'topic,note' && !(await a.circles(`${W}|Topic`)).some((c) => c.tone), await a.circles(`${W}|Topic`));
await a.shot('03-group-empty-circle');
await a.tap(empty.id);
ok('a press opens it for writing, with no form', (await a.page.locator('.edit textarea').count()) === 1 && (await a.page.locator('form:visible:not(.ask-row)').count()) === 0);
await a.page.keyboard.press('Enter');
ok('what is needed is asked for in the circle, and nothing is sent', /needed/.test(await a.page.locator('.edit .note').textContent()) && a.writes() === 0, await a.page.locator('.edit').innerText());
await a.page.keyboard.type('A shed for');
await a.shot('04-writing-in-the-circle');
// A press elsewhere takes the box away: what was typed waits for the next one.
await a.tap(empty.id);
ok('what was typed is still there after a press elsewhere', (await a.page.locator('.edit textarea').inputValue()) === 'A shed for', await a.page.locator('.edit textarea').inputValue());
await a.type('A shed for the bicycles');
await a.page.keyboard.press('Escape');
await a.page.waitForTimeout(400);
ok('Esc for a box that closed by itself just now does not lead out of the place', (await a.at()) === `${W}|Topic`, await a.at());
ok('create: the executor has it', await poll(async () => (await rows(W, 'Topic')).some((r) => r.title === 'A shed for the bicycles')));
ok('and it is a circle without a reload', await a.until((g) => window.browser.world.links(g).some((l) => window.browser.world.label(l.child).name === 'A shed for the bicycles'), `${W}|Topic`));
const shed = (await a.circles(`${W}|Topic`)).find((c) => c.name.startsWith('A shed')).id;
await a.go(`${W}|`, `${W}|Topic`, shed);
await a.shot('05-new-record');
ok('its empty fields are empty circles', (await a.circles(shed)).filter((c) => c.tone === 'empty').map((c) => c.name).join() === 'notes,owner,people,state,urgent,weight', await a.circles(shed));
const id = decodeURIComponent(shed.split('|')[1]);
const field = async (name) => (await rows(W, 'Topic', { id }))[0]?.[name];
await a.tap(`${shed}/.title`);
await a.type('A shed for four bicycles');
ok('a text is written where it stands', await poll(async () => (await field('title')) === 'A shed for four bicycles'));
await a.settle();
ok('and one is back at the record', (await a.at()) === shed, await a.at());
await a.tap(`${shed}/.state`);
await a.shot('06-choice');
await a.page.locator('.edit button', { hasText: 'agreed' }).click();
ok('a choice is picked', await poll(async () => (await field('state')) === 'agreed'));
await a.settle();
await a.tap(`${shed}/.urgent`);
await a.page.locator('.edit button', { hasText: 'yes' }).click();
ok('a yes or no', await poll(async () => String(await field('urgent')) === 'true'), await field('urgent'));
await a.settle();
await a.tap(`${shed}/.weight`);
await a.type('heavy');
ok('a number that is none is refused in its circle, before the socket', /not a number/.test(await a.page.locator('.edit .note').textContent()), await a.page.locator('.edit').innerText());
await a.shot('07-refused-at-once');
await a.type('4.5');
ok('a number', await poll(async () => Number(await field('weight')) === 4.5), await field('weight'));
await a.settle();
await a.tap(`${shed}/.owner`);
await a.page.locator('.edit button', { hasText: 'Tomas' }).click();
ok('a reference is picked by its name', await poll(async () => String(await field('owner')).includes('tomas')), await field('owner'));
await a.settle();
await outside.perspective.byUUID(uuidOf(W)).then((s) => s.mutate(Array.from({ length: 60 }, (_, i) => ({ op: 'create', class: 'Person', id: `work://p${i}`, values: { name: `Person ${i}` } }))));
ok('picked, the list is shut and stays so', !(await a.page.locator('.frame .edit').count()));
const sheet = () => a.page.evaluate(() => { const r = document.querySelector('.paper').getBoundingClientRect(); return [r.x, r.y, r.width].map(Math.round).join(); });
const stood = await sheet();
await a.page.waitForTimeout(1500);
ok('the sheet stays where it is while others write', (await sheet()) === stood, [stood, await sheet()]);
await a.tap(`${shed}/.people`);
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
await a.tap(`${shed}/.weight`);
await a.page.keyboard.press('Control+A');
await a.page.keyboard.press('Delete');
await a.page.keyboard.press('Enter');
ok('an emptied field is taken away', await poll(async () => (await field('weight')) == null), await field('weight'));
await a.settle();
const before = a.writes();
await a.tap(`${shed}/.title`);
await a.page.keyboard.press('Enter');
await a.settle();
ok('a field that was not changed sends nothing', a.writes() === before);


await a.page.locator('.rim button', { hasText: 'Delete' }).click();
await a.page.waitForTimeout(150);
await a.shot('09-delete-asks');
ok('delete asks first, by its name, in the circle', /Delete “A shed for four bicycles”/.test(await a.page.locator('.over .edit').innerText()));
await a.page.locator('.over button', { hasText: 'No' }).click();
ok('and "no" sends nothing', a.writes() === before && (await rows(W, 'Topic', { id })).length === 1);
await a.page.locator('.rim button', { hasText: 'Delete' }).click();
await a.page.locator('.over .edit button.danger').click();
ok('delete: the executor no longer has it', await poll(async () => (await rows(W, 'Topic', { id })).length === 0));
ok('and one is in the group it was in', await a.until((g) => window.browser.plane.current === g, `${W}|Topic`), await a.at());
await a.settle();

// ---- refused by the executor ----
await a.go(`${W}|`, `${W}|Topic`, `${W}|${ROOF}`);
// The answer of the executor is played here: a real one needs two writes in the same instant.
await a.page.evaluate(() => { const { rpc } = window.node; const call = rpc.call.bind(rpc); rpc.call = (t, p) => { if (t !== 'perspective.mutate') return call(t, p); rpc.call = call; return Promise.reject({ code: 409, message: 'op 0: somebody else changed it at the same time' }); }; });
await a.tap(`${W}|${ROOF}/.notes`);
await a.type('Three tiles are loose.');
await a.settle(300);
const notes = (await a.circles(`${W}|${ROOF}`)).find((c) => c.id.endsWith('/.notes'));
ok('a refusal that comes later stands in the circle it was written in', notes.tone === 'refused' && /somebody else changed it/.test(notes.kind), notes);
await a.shot('10-refused-later');
await a.tap(`${W}|${ROOF}/.notes`);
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
await a.tap(empty.id);
await a.type('Lost and found');
ok('a line that breaks before the answer: not known if it was saved', await a.until(() => /not known if this was saved/.test(document.querySelector('.tools-note[data-why=note]')?.textContent ?? '')), await a.page.locator('.tools-note').innerText());
await a.settle(1200);
await a.shot('10b-not-known');
ok('it was, this time', await poll(async () => (await titled('Lost and found')) === 1), await titled('Lost and found'));
await a.tap(empty.id);
await a.page.keyboard.press('Enter');
ok('the same sent again is the same one: no second record, and the note goes', (await a.until(() => !document.querySelector('.tools-note[data-why=note]'))) && (await titled('Lost and found')) === 1, [await titled('Lost and found'), await a.circles(`${W}|Topic`)]);
await a.settle();
// The view for records, over the same line.
await a.page.evaluate(() => { const { world, plane } = window.browser; world.setMode(plane.current, 'view'); plane.refresh(); });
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
await a.page.evaluate(() => { const { world, plane } = window.browser; world.setMode(plane.current, 'data'); plane.refresh(); });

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
// Nothing stands at the side: a level beside a column is moved only as far as it has to be.
await a.page.evaluate(() => window.browser.open(''));
await a.go(`${Q}|`, `${Q}|Topic`, `${Q}|${ROOF}`);
await a.settle(900);
const off = await a.page.evaluate(() => { const r = document.querySelector('.frame.current .disc').getBoundingClientRect(); const [west, dock] = ['.west', '.dock'].map((s) => document.querySelector(`${s}:not([hidden])`)?.offsetWidth ?? 0); return Math.round(Math.abs(r.x + r.width / 2 - (innerWidth + west - dock) / 2)); });
ok('the camera is on the circle one is in', off < 4, off);
await a.page.evaluate(() => window.browser.open('talk'));
const seen = {};
for (const [name, path] of Object.entries({
  'level 0': [],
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
ok('a chat in the space and on its records, by the form of the shapes', kinds('workshop') === 'Message' && kinds('workshop, a topic').startsWith('Comment,Message') && kinds('workshop, a message') === 'Message', seen);
ok('on a group one writes to the place it is in', seen['workshop, the topics'].shown && seen['workshop, the topics'].of === '' && seen['workshop, a topic'].of !== '', [seen['workshop, the topics'], seen['workshop, a topic']]);
ok('the form alone can not tell a step from a comment', kinds('workshop, a topic') === 'Comment,Message,Step');
ok('where the shapes say which are messages, only those are', kinds('declared') === 'Message' && kinds('declared, a topic') === 'Comment,Message');
ok('none at home, or where no shape takes a line', ['level 0', 'quiet', 'quiet, a topic'].every((n) => !seen[n].shown), Object.entries(seen).filter(([, v]) => v.shown).map(([k]) => k));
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
ok('the field is empty again', (await a.page.locator('.askline textarea').inputValue()) === '');
await a.settle();
await a.shot('12-two-windows');
await b.shot('12-two-windows');
await a.page.evaluate(() => { const { rpc } = window.node; const call = rpc.call.bind(rpc); rpc.call = (t, p) => { if (t !== 'perspective.mutate') return call(t, p); rpc.call = call; return Promise.reject({ code: 403, message: 'not a member any more' }); }; });
await a.say('Lost words');
ok('a refused line says so and comes back into the field', (await a.until(() => /not a member any more/.test(document.querySelector('.side [data-refused]')?.textContent ?? ''))) && (await a.page.locator('.askline textarea').inputValue()) === 'Lost words');
await a.shot('13-chat-refused');
await a.page.locator('.askline textarea').fill('');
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
ok('a call in a shared space also where no shape says it is one', await a.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call'; }), await a.call());
await a.go(`${Q}|`);
ok('none in a space of one\'s own', (await a.call()).button === null);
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
// They read what the others say, and there is nothing to write with.
ok('a reader is offered nothing: no empty circle, no rim, no field in the chat, no call', !(await c.circles(`${D}|${ROOF}`)).some((x) => x.tone) && (await c.page.locator('.rim').count()) === 0 && !(await c.says()).kinds.length && (await c.page.locator('.askline[data-to=chat] textarea:not([hidden])').count()) === 0 && (await c.call()).button === null, [await c.says(), await c.circles(`${D}|${ROOF}`)]);
const no = await c.act(D, 'EMIT ( OP act ( ARG "work://roof", ARG delete, ARG ( OBJECT ) ) )');
ok('and a write forced past the tree is refused before the socket', /read-only.*needs perspective:UPDATE/.test(no) && c.writes() === 0, no);

// ---- somebody whose rights the page can not find out: the executor words its refusals another way ----
const blind = await browser.newContext({ viewport: { width: 1600, height: 900 } });
await blind.routeWebSocket(/api\/v1\/ws/, (ws) => { const real = ws.connectToServer(); real.onMessage((m) => ws.send(String(m).replaceAll('you have capabilities', 'this grant has'))); });
const u = await person(blind, { ...world, token: world.write });
await u.go(`${D}|`, `${D}|Topic`, `${D}|${ROOF}`);
ok('what a session may do is not known: nothing is offered that writes, and it says why', !(await u.circles(`${D}|${ROOF}`)).some((x) => x.tone) && (await u.page.locator('.rim').count()) === 0 && /could not be found out/.test(await u.page.locator('.ad4m > .why').innerText()), [await u.circles(`${D}|${ROOF}`), await u.page.locator('.ad4m > .why').innerText()]);
const never = await u.act(D, 'EMIT ( OP act ( ARG "work://roof", ARG delete, ARG ( OBJECT ) ) )');
ok('nor sent', /could not be found out/.test(never) && u.writes() === 0, never);
await u.shot('18-not-known');

// ---- the settings of the node, for its operator ----
// The host has no level on the map: it is a layer over it (`sheet.ts`).
const o = await person(one, { ...world, token: world.admin, shots });
const config = () => JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/config.json`, 'utf8'));
const sheetMain = o.page.locator('.layer[open] .sheet main');
const row = (label) => sheetMain.locator('.srow').filter({ has: o.page.locator('.sname', { hasText: new RegExp(`^${label}$`) }) });
const writePort = async (value) => {
  await row('port of these tools').locator('button.value').click();
  await sheetMain.locator('.edit input').fill(value);
  await o.page.keyboard.press('Enter');
};
await choose(o.page, 'Settings');
await o.shot('16-node-settings');
await writePort('15001');
ok('a setting of the node is written where it stands', await poll(async () => config().mcp_port === 15001), config());
const choices = await row('what local AI runs on').locator('we-select').evaluate((e) => e.options.map((x) => x.value).join());
ok('a setting with a few choices is picked, not typed', choices === 'cpu,cuda,metal,vulkan,rocm', choices);
await writePort('99999');
ok('one the executor refuses says why, in its row', await o.until(() => /99999|u16/.test(document.querySelector('.layer[open] .sheet main').innerText)) && config().mcp_port === 15001, await row('port of these tools').innerText());
await o.shot('17-setting-refused');
const held = [];
for (const label of ['port', 'data folder', 'calls, address']) if (await row(label).locator('button.value, we-select, we-switch').count()) held.push(label);
ok('what a flag of its start holds is not offered for writing', !held.length, held);
await o.page.locator('.layer[open] .layer-x').click();
await o.go();
ok('at the start the ways to have a place stand on the land', (await o.page.locator('.land-words [data-make]').allInnerTexts()).join() === [WORDS.join, WORDS.shared, WORDS.own].join(), await o.page.locator('.land-words [data-make]').allInnerTexts());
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
/** One of my perspectives, folded open on the host's page of them. */
const mine = async (title) => {
  await choose(o.page, 'Perspective');
  const thing = sheetMain.locator('.thing', { has: o.page.locator('summary', { hasText: title }) }).first();
  if (!(await thing.evaluate((e) => e.open))) await thing.locator('summary').click();
  return thing;
};
await (await mine('Made at level 0')).locator('button.value', { hasText: 'Made at level 0' }).click();
await sheetMain.locator('.edit input, .edit textarea').fill('Renamed there');
await o.page.keyboard.press('Enter');
const names = async () => (await outside.perspective.all()).map((p) => p.name);
ok('and renamed on the page of the host', await poll(async () => (await names()).includes('Renamed there')), await names());
await o.settle();
await (await mine('Renamed there')).locator('[data-act=Remove]').click();
await sheetMain.locator('.edit button', { hasText: 'Remove' }).click();
ok('and removed after a question', await poll(async () => !(await outside.perspective.all()).some((p) => p.uuid === uuidOf(made))), await names());

ok('no errors in the pages', [...a.errors, ...b.errors, ...c.errors, ...u.errors, ...o.errors].length === 0, [...a.errors, ...b.errors, ...c.errors, ...u.errors, ...o.errors]);
const named = {};
for (const w of a.wire) named[w.type] = (named[w.type] ?? 0) + 1;
console.log(`     over the line, first window: ${Object.entries(named).map(([k, v]) => `${v} ${k}`).join(', ')}`);
await browser.close();
outside.close();
end();
