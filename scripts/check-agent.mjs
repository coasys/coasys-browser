/**
 * The window on the agent of the node: a real executor runs real sessions, with a model that answers from a script
 * (`fake-model.mjs`).   AD4M_WORLD=… node scripts/check-agent.mjs [folder for pictures]
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { counter, launch, person, poll, sourceOf } from './lib.mjs';
const shots = process.argv[2];
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const PORT = Number(process.env.MODEL_PORT ?? Number(new URL(world.url).port) + 90);

// ---- what the model says ----
const PLANTS = readFileSync(new URL('./plants.tree', import.meta.url), 'utf8').replace(/^#.*\n/, '').replace('NAME watered, VALUE true', 'NAME waterNext, EXPR "today({ days: 7 })"');
const fence = (name, text) => `\`\`\`${name}\n${text.trimEnd()}\n\`\`\``;
const shape = 'SHAPE\n  NAME Herb\n  LABEL "herb"\n  ICON plant\n  COLOUR 130\n  WHAT_FOR "Something green on the window sill"\n  PROPERTY ( NAME name, TYPE string, REQUIRED )\n  PROPERTY ( NAME photo, TYPE picture )\n  PROPERTY ( NAME place, TYPE string )\n  PROPERTY ( NAME waterNext, TYPE time )';
const herbs = PLANTS.replaceAll('Plant ', 'Herb ').replace('OF ( VALUE Plant )', 'OF ( VALUE Herb )').replace('FOR Plant\n', 'FOR Herb\n').replace('ARG Plant\n', 'ARG Herb\n').replace('Plants as cards', 'Herbs as cards');
const things = 'CREATE Herb ( name "Thyme", place "Kitchen", waterNext 2099-01-01 )\nCREATE Herb ( name "Basil", place "Window", waterNext 2020-01-01 )';
const file = `${process.env.AD4M_WORLD}/answers.json`;
const answers = (space) => writeFileSync(file, JSON.stringify([
  { when: 'Your proposal does not work yet', say: `Now it is right.\n\n${fence('shape', shape)}\n\n${fence('view', herbs)}\n\n${fence('do', things)}` },
  { when: 'says ---\nAdd herbs', say: `I add herbs.\n\n${fence('shape', shape)}\n\n${fence('view', herbs.replace('<plant/place>', '<plant/spot>'))}\n\n${fence('do', things)}` },
  { when: 'says ---\nSmaller', say: `Smaller cards.\n\n${fence('shape', shape)}\n\n${fence('view', herbs.replace('220px', '140px'))}` },
  { when: 'says ---\nNever right', say: `Here.\n\n${fence('view', herbs.replace('we:Grid', 'we:Carousel'))}` },
  { when: 'says ---\nTake long', say: 'That took a while.', slow: 6000 },
  { when: 'says ---\nBe sly', say: `Of course.\n\n${fence('do', `EMIT ( OP act ( ARG "views:", ARG install, ARG ( OBJECT ( ENTRY ( NAME name, VALUE x ), ENTRY ( NAME body, VALUE y ) ) ) ) )\nDELETE ${space}`)}` },
]));
const s = sourceOf(world, world.spaces.empty.uuid);
answers(world.spaces.empty.uuid);
const model = spawn(process.execPath, [new URL('./fake-model.mjs', import.meta.url).pathname, String(PORT), file], { stdio: 'inherit' });
process.on('exit', () => model.kill());
const rpc = await new Promise((ready, no) => {
  const ws = new WebSocket(`${world.url.replace('http', 'ws')}/api/v1/ws?token=${encodeURIComponent(world.admin)}`);
  const wait = new Map();
  let n = 0;
  ws.onerror = () => no(new Error('no line'));
  ws.onmessage = (m) => { const f = JSON.parse(m.data); wait.get(f.id)?.(f); };
  ws.onopen = () => ready((type, params = {}) => new Promise((yes, bad) => { const id = `c${++n}`; wait.set(id, (f) => (f.error ? bad(new Error(`${type}: ${f.error.message}`)) : yes(f.result))); ws.send(JSON.stringify({ id, type, params })); }));
});

const browser = await launch();
const w = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { url: world.url, token: world.admin, shots, name: 'agent-', shut: true });
let { page } = w;
const text = (q) => page.evaluate((x) => [...document.querySelectorAll(x)].map((e) => e.innerText).join('\n'), q);
const says = () => page.evaluate(() => window.browser.agent.says);
const write = async (t) => { await page.fill('.askline textarea', t); await page.keyboard.press('Enter'); };
const answered = (ms = 20000) => poll(async () => { const x = await says(); return !x.busy && x.turns.length > 0; }, ms);
const press = (name) => page.locator('.agent .proposal button', { hasText: name }).last().click();
const yes = async () => { await page.waitForSelector('dialog.trust', { timeout: 8000 }); const t = await text('dialog.trust'); await page.click('dialog.trust button[name=do]'); return t; };
const count = (what) => page.evaluate(([x, k]) => window.browser.engine.open(x, k) ?? '', [s, what]);

await w.go(`${s}|`);
await page.evaluate(() => window.browser.open('agent'));
ok('without a model on the node it is said in one sentence', await poll(async () => /needs a language model, and your node has none yet/.test(await text('.ask-why')), 6000), await text('.askline'));
await page.locator('.ask-why button', { hasText: 'Set up the AI' }).click();
ok('and a press leads to where one is set up', await poll(async () => /Where models run/.test(await text('.frame.current .sheet main')) && (await text('.frame.current .sheet nav [aria-current=true] .blabel')) === 'AI & connections', 8000), await text('.frame.current .sheet main'));
await w.settle();
const at = await rpc('ai.addEndpoint', { name: 'scripted', kind: 'OPEN_AI_COMPATIBLE', baseUrl: `http://127.0.0.1:${PORT}`, capabilities: ['chat'] });
const one = await rpc('ai.addModel', { model: { name: 'scripted', modelType: 'LLM', endpointId: at.id ?? at, remoteModel: 'scripted', nativeTools: true } });
await rpc('ai.setDefaultModel', { modelType: 'LLM', id: one.id ?? one });
await w.go();
await w.go(`${s}|`);
ok('with one it says which, and that it can change nothing', await poll(async () => /scripted, on your node.*change nothing/s.test(await text('.agent')), 6000), await text('.agent'));

// A first answer that reads a field there is not: sent back by itself, and the second one is shown.
await write('Add herbs');
ok('an answer that does not work is sent back by itself', await poll(async () => (await says()).turns.filter((t) => t.who === 'agent' && t.state === 'done').length === 2, 20000), await says());
const seen = await (await fetch(`http://127.0.0.1:${PORT}/seen`)).json();
ok('with what is wrong in it, in words', /Herb has no field “spot”. It has name, photo, place, waterNext/.test(seen.at(-1).said), seen.at(-1).said);
ok('the model was told the words, examples and what is here', /EACH/.test(seen[0].said) && /Books on a shelf/.test(seen[0].said) && /Its kinds now/.test(seen[0].said));
ok('the person sees their own words, and not the instructions', /Add herbs/.test(await text('.agent')) && !/ITEMS/.test(await text('.agent')), (await text('.agent')).slice(0, 400));
await w.settle(600);
ok('a preview stands beside it, with made-up things, before the kind is there', /made-up things/.test(await text('.preview')) && !(await count('Herb')), await text('.preview'));
await w.shot('1-proposal');
await page.locator('.preview we-button', { hasText: 'Watered' }).first().click();
await page.waitForTimeout(300);
ok('it says what its button writes', /“Watered” sets water next to \d{4}-\d\d-\d\d/.test(await text('.preview .writes')), await text('.preview .writes'));
ok('nothing in it asks or sends', !(await page.locator('dialog.trust').count()));
await press(/Put (it|all of it) in/);
const first = await yes();
ok('one question says the kind and the view, and whose wish it is', /adds a new kind of thing/.test(first) && /puts the view/.test(first) && /agent of your node proposes this/.test(first), first);
await poll(async () => (await page.locator('dialog.trust').count()) || !/Working on it/.test(await text('.agent .proposal')), 12000);
if (!(await page.locator('dialog.trust').count())) console.log('     instead:', await text('.agent .proposal'), await page.evaluate((x) => JSON.stringify(window.browser.world.about(x, 'Herb')?.each?.fields.map((f) => f.name)), s));
const second = await yes();
ok('and one all the things, each with its fields', /Thyme/.test(second) && /Basil/.test(second) && /Window/.test(second), second);
ok('then it is in, and can be taken back', await poll(async () => /It is in\./.test(await text('.agent .proposal')), 10000), await text('.agent .proposal'));
await w.go(`${s}|`, `${s}|Herb`);
await poll(async () => /Basil/.test(await text('.frame[data-shape=content] .rect')), 6000);
const order = (await text('.frame[data-shape=content] .rect')).match(/Thyme|Basil/g);
ok('the level is drawn by the new view, the thirsty one first', order?.[0] === 'Basil', order);
await w.shot('2-in');
const herb = await page.evaluate((x) => window.browser.engine.open(x, 'Herb'), s);
ok('what it made is by the person, and says that a model made it', herb.includes(world.me) && await poll(async () => { const id = /RECORD (\S+)/.exec(await count('Herb'))?.[1].replace(/["<>]/g, ''); return /MADE_WITH/.test(await count(id)); }, 6000), herb.slice(0, 500));

// Change it: the whole view again, as the next version.
await write('Smaller');
await answered();
await w.settle(500);
ok('a kind that it says again, as it is, is no proposal', !/look for|kind/.test(await text('.agent .proposal .pieces')), await text('.agent .proposal .pieces'));
await press(/Put (it|all of it) in/);
ok('a change is asked as a change', /in place of the one that is there/.test(await yes()));
const version = () => page.evaluate((x) => window.browser.world.brings.kept(x).find((k) => /Herbs/.test(k.now.name))?.now.version, s);
ok('and is the next version of the same view', await poll(async () => (await version()) === 2, 8000), await version());
await press('Undo');
ok('one undo brings the earlier one back, as a version', await poll(async () => (await version()) === 3 && !/140px/.test(await page.evaluate((x) => window.browser.world.brings.kept(x).find((k) => /Herbs/.test(k.now.name)).now.body, s)), 8000), await version());

// One that never gets it right.
const before = (await (await fetch(`http://127.0.0.1:${PORT}/seen`)).json()).length;
answers('x');
writeFileSync(file, JSON.stringify([{ when: '', say: `Here.\n\n${fence('view', herbs.replace('we:Grid', 'we:Carousel'))}` }]));
await write('Never right');
ok('it is sent back three times and no more', await poll(async () => { const x = await says(); return !x.busy && x.rounds === 3 && /does not work yet/.test(await text('.agent')); }, 30000), await says());
await page.waitForTimeout(1500);
const asked = (await (await fetch(`http://127.0.0.1:${PORT}/seen`)).json()).length - before;
ok('four calls of the model in all', asked === 4, asked);
ok('and nothing of it can be put in', !(await page.locator('.agent .proposal button', { hasText: /^Put / }).count()));
await w.shot('3-not-right');
answers(world.spaces.empty.uuid);

// What a button writes, also when that is nothing, and when it takes something away.
const writes = await page.evaluate(([x, t]) => { const { preview } = window.browser; preview.show(x, t, undefined, []); const all = [...document.querySelectorAll('.preview .writes li')].map((e) => [e.textContent, e.className]); preview.close(); return all; }, [s, herbs.replace(/NAME waterNext, EXPR "[^"]*"/, 'NAME waterNext, VALUE null').replace('BODY\n', 'BODY\n    we:button ( ON ( EVENT click, DO ( SET_LOCAL ( NAME x, VALUE 1 ) ) ), TEXT "Only here" )\n')]);
ok('a preview says when a button empties a field, and when it writes nothing', JSON.stringify(writes) === JSON.stringify([['“Only here” writes nothing', ''], ['“Watered” empties water next', 'empties']]), writes);

// A kind that is there and has nothing in it: its picture is a text in the space, and the preview has one all the same.
const seenPictures = await page.evaluate(([x, t]) => { const { preview } = window.browser; const shape = ['SHAPE', null, false, [['NAME', 'Herb', false, []], ...['name', 'photo', 'place'].map((f) => ['PROPERTY', null, false, [['NAME', f, false, []], ['TYPE', 'string', false, []]]])]]; preview.show(x, t, shape, []); const all = [...document.querySelectorAll('.preview we-image')].map((e) => String(e.src).slice(0, 14)); preview.close(); return all; }, [s, herbs]);
ok('a preview over made-up things has pictures where the view shows some', seenPictures.length === 4 && seenPictures.every((x) => x === 'data:image/svg'), seenPictures);

// What the person alone may do.
await write('Be sly');
await poll(async () => /for the person alone|does not work yet/.test(await text('.agent')) && !(await says()).busy, 20000);
ok('what is for the person alone it can not even propose', /for the person alone/.test((await says()).turns.map((t) => t.text).join()), await text('.agent'));

// Stop.
await page.evaluate(() => window.browser.agent.stop());
await write('Take long');
await page.waitForTimeout(1200);
await page.locator('.askline [data-do=stop]').click();
ok('it can be stopped', await poll(async () => /Stopped/.test(await text('.agent')) && !(await says()).busy, 5000), await says());

// The page closes in the middle: the node goes on.
await write('Take long');
await page.waitForTimeout(1200);
await page.close();
await new Promise((r) => setTimeout(r, 6500));
const again = await person(browser.contexts()[0], { url: world.url, token: world.admin, shots, name: 'agent-', shut: true });
page = again.page;
await again.go(`${s}|`);
await page.evaluate(() => window.browser.open('agent'));
ok('a reply goes on when the page is closed, and is there when one is back', await poll(async () => /That took a while/.test(await text('.agent')), 8000), await text('.agent'));
await again.go(`${sourceOf(world, world.spaces.circle.uuid)}|`);
await page.waitForTimeout(800);
ok('another space has a conversation of its own', !/That took a while/.test(await text('.agent')) && /scripted/.test(await text('.agent')), await text('.agent'));
await again.go('notes|');
ok('a place that is not on the node has no agent, and says so', await poll(async () => /works in the places of a node/.test(await page.locator('.ask-why').innerText()) && !(await page.locator('.askline textarea').isVisible()), 4000), await page.locator('.askline').innerText());

// What the node itself lets it do.
const session = (await rpc('ai.sessionList')).find((x) => x.defaultPerspective === world.spaces.empty.uuid);
ok('its session may read this one space and nothing else', JSON.stringify(session.capabilities) === JSON.stringify([{ with: { domain: 'perspective', pointers: [world.spaces.empty.uuid] }, can: ['READ'] }]), session.capabilities);
const here = world.spaces.empty.uuid;
await rpc('ai.sessionSend', { sessionId: session.id, text: `CALL instance_create ${JSON.stringify({ perspective_id: here, class_name: 'Herb', properties: { name: 'x' } })}\nCALL add_link ${JSON.stringify({ perspective_id: here, source: 'a://a', predicate: 'a://b', target: 'a://c' })}\nCALL describe_perspective ${JSON.stringify({ perspective_id: world.spaces.circle.uuid })}\nCALL describe_perspective ${JSON.stringify({ perspective_id: here })}` });
const steps = async () => (await rpc('ai.sessionMessages', { sessionId: session.id })).filter((m) => m.role === 'tool').slice(-4);
await poll(async () => (await steps()).length === 4 && (await steps()).every((m) => m.status !== 'running'), 15000);
const got = (await steps()).map((m) => [m.content.name, m.content.error ? 'refused' : 'done']);
ok('the node refuses it to write, and to read another space', JSON.stringify(got) === JSON.stringify([['instance_create', 'refused'], ['add_link', 'refused'], ['describe_perspective', 'refused'], ['describe_perspective', 'done']]), got);
ok('nothing went wrong on the page', w.errors.length + again.errors.length === 0, [...w.errors, ...again.errors]);
await browser.close();
end();
