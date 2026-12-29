/**
 * The line at the bottom of a place, with two people at two nodes: to each other, and to the agent of the node. A real executor runs
 * the sessions of the agent, with a model that answers from a script (`fake-model.mjs`): what is checked is what the browser does with an
 * answer, and not how good a model is. Over `people-world.mjs` and a new `world-talk.mjs`. How the line stands in each window is in
 * `check-ask-room.mjs`.
 *
 *   PORT=… AD4M_WORLD=… [MODEL_PORT=…] node scripts/check-ask.mjs [folder for pictures]
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { counter, launch, onEachOther, person, poll, sourceOf } from './lib.mjs';
const shots = process.argv[2];
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const MODEL = Number(process.env.MODEL_PORT ?? Number(new URL(world.mira.url).port) + 90);

// ---- what the model says ----
const file = `${process.env.AD4M_WORLD}/ask.json`;
const fence = (name, text) => `\`\`\`${name}\n${text.trimEnd()}\n\`\`\``;
let names = 'Nothing yet.';
const answers = () => writeFileSync(file, JSON.stringify([
  { when: 'says ---\nWe want to plan the roof', say: `For a plan these two fit.\n\n${fence('set', 'SET affairs\nSET tasks')}` },
  { when: 'says ---\nMake tasks out of this', say: `Four tasks are in it.\n\n${fence('do', 'CREATE Task ( title "Mend the roof" )\nCREATE Task ( title "Order the tiles", BELOW "#1" )\nCREATE Task ( title "Borrow the long ladder", BELOW "#1" )\nCREATE Task ( title "Bake a cake" )\nCREATE Task ( title "Buy butter", BELOW "#4" )')}` },
  { when: 'says ---\nWhat is left to do', say: names },
  { when: 'says ---\nA kind for plants', say: `A kind for them.\n\n${fence('shape', 'SHAPE\n  NAME Plant\n  LABEL "plant"\n  ICON plant\n  COLOUR 130\n  WHAT_FOR "Something green on the window sill"\n  PROPERTY ( NAME name, TYPE string, REQUIRED )\n  PROPERTY ( NAME waterNext, TYPE time )')}` },
  { when: 'says ---\nA kind for pets', say: `A kind for them.\n\n${fence('shape', 'SHAPE\n  NAME Pet\n  LABEL "pet"\n  ICON paw-print\n  COLOUR 40\n  WHAT_FOR "An animal that lives here"\n  PROPERTY ( NAME name, TYPE string, REQUIRED )')}` },
  { when: 'says ---\nTasks need a cost', say: `Two things for tasks.\n\n${fence('shape', 'SHAPE\n  NAME Task\n  PROPERTY ( NAME cost, TYPE number, WHAT_FOR "what it costs" )')}\n\n${fence('flow', 'FLOW\n  NAME Doing\n  FOR Task\n  STATE ( NAME checked, WHAT_FOR "somebody else looked at it" )\n  TRANSITION ( NAME check, FROM done, TO checked )')}` },
  { when: 'says ---\nBring me the wrong', say: `Here.\n\n${fence('set', 'SET nonsense')}` },
  { when: 'Your proposal does not work yet', say: `Sorry.\n\n${fence('set', 'SET nonsense')}` },
  { when: 'says ---\nInvite Yuki', say: 'I can not invite anybody. You can do that with “Invite” in the place itself.' },
]));
answers();
const model = spawn(process.execPath, [new URL('./fake-model.mjs', import.meta.url).pathname, String(MODEL), file], { stdio: 'inherit' });
process.on('exit', () => model.kill());
const seen = async () => (await (await fetch(`http://127.0.0.1:${MODEL}/seen`)).json()).at(-1)?.said ?? '';
const rpc = await new Promise((ready, no) => {
  const ws = new WebSocket(`${world.mira.url.replace('http', 'ws')}/api/v1/ws?token=${encodeURIComponent(world.mira.admin)}`);
  const wait = new Map();
  let n = 0;
  ws.onerror = () => no(new Error('no line'));
  ws.onmessage = (m) => { const f = JSON.parse(m.data); wait.get(f.id)?.(f); };
  ws.onopen = () => ready((type, params = {}) => new Promise((yes, bad) => { const id = `c${++n}`; wait.set(id, (f) => (f.error ? bad(new Error(`${type}: ${f.error.message}`)) : yes(f.result))); ws.send(JSON.stringify({ id, type, params })); }));
});

const browser = await launch();
const opens = async (name, how = {}, more = {}) => person(await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'], ...how }), { url: world[more.as ?? name].url, token: world[more.as ?? name][more.right ?? 'token'], shots, name: `${name}-`, shut: true, one: true, strip: true });
const [mira, yuki] = await Promise.all([opens('mira'), opens('yuki')]);
const at = { mira: (s) => `${sourceOf(world.mira, s.uuid)}|`, yuki: (s) => `${sourceOf(world.yuki, s.yuki)}|` };
const { blossom, empty } = world;
const line = (p) => p.page.evaluate(() => { const e = document.querySelector('.askline'); const f = e.querySelector('textarea'); return { there: !e.hidden, to: e.dataset.to, open: e.hasAttribute('data-open'), hint: f.placeholder, field: !f.hidden, on: document.activeElement === f, why: e.querySelector('.ask-why').hidden ? '' : e.querySelector('.ask-why').innerText, who: [...e.querySelectorAll('.ask-to button')].map((b) => b.innerText.trim() || b.dataset.to) }; });
const reads = (p, t, ms = 20000) => p.until((x) => [...document.querySelectorAll('.askline .side [data-lines] [data-line]')].some((e) => e.innerText.includes(x)), t, ms);
const text = (p, q) => p.page.evaluate((x) => [...document.querySelectorAll(x)].filter((e) => e.checkVisibility()).map((e) => e.innerText).join('\n'), q);
const now = Date.now() % 1e6;

// ---- to each other ----
await Promise.all([mira.go(at.mira(blossom)), yuki.go(at.yuki(blossom))]);
ok('in a place the line is there, and says to whom one writes', await poll(async () => (await line(mira)).hint === 'Write to Blossom street', 10000), await line(mira));
ok('its switch has the people and the agent, the people first', JSON.stringify((await line(mira)).who) === '["Chat","Agent"]' && (await line(mira)).to === 'chat', await line(mira));
await mira.page.keyboard.press('/');
await mira.page.keyboard.type(`Who has a ladder? ${now}`);
await mira.page.keyboard.press('Enter');
ok('what I send comes up over the line', await reads(mira, `Who has a ladder? ${now}`));
ok('the other one, with nothing open, sees a sign at the people', await yuki.until(() => document.querySelector('.ask-to [data-to=chat]')?.dataset.news === 'yes', null, 15000));
await yuki.page.locator('.askline [data-do=show]').click();
ok('opens it, and reads it', await reads(yuki, `Who has a ladder? ${now}`));
await yuki.say(`I have one ${now}`);
ok('and the answer is read here', await reads(mira, `I have one ${now}`));
await mira.shot('1-chat');

// ---- to the agent, without a model and with one ----
await mira.page.locator('.askline textarea').focus();
await mira.page.keyboard.type('half a');
await mira.page.keyboard.press('Tab');
ok('Tab turns the switch, and the cursor stays', (await line(mira)).to === 'agent' && (await poll(async () => /needs a language model, and .* has none yet/.test((await line(mira)).why), 8000)), await line(mira));
await mira.shot('2-no-model');
ok('without a model it is one sentence in the line, with the way to set one up', (await line(mira)).why.split('\n').length <= 2 && !(await line(mira)).field && (await mira.page.locator('.ask-why button', { hasText: 'Set up the AI' }).count()) === 1, await line(mira));
await mira.page.locator('.ask-why button').click();
ok('and a press leads there', await poll(async () => /Where models run/.test(await text(mira, '.frame.current .sheet main')), 10000));
ok('at the node there is no line', !(await line(mira)).there);
const server = await rpc('ai.addEndpoint', { name: 'scripted', kind: 'OPEN_AI_COMPATIBLE', baseUrl: `http://127.0.0.1:${MODEL}`, capabilities: ['chat'] });
const one = await rpc('ai.addModel', { model: { name: 'scripted', modelType: 'LLM', endpointId: server.id ?? server, remoteModel: 'scripted', nativeTools: true } });
await rpc('ai.setDefaultModel', { modelType: 'LLM', id: one.id ?? one });
await mira.go(at.mira(blossom));
ok('the choice is kept for the place', await poll(async () => { const l = await line(mira); return l.to === 'agent' && l.field && /^Ask the agent/.test(l.hint); }, 8000), await line(mira));
await mira.page.locator('.ask-to [data-to=chat]').click();
ok('what was typed to the people is still there', (await mira.page.locator('.askline textarea').inputValue()) === 'half a', await mira.page.locator('.askline textarea').inputValue());
await mira.page.locator('.askline textarea').fill('');

await mira.go(at.mira(empty));
ok('another place has its own choice: there it is the people', (await line(mira)).to === 'chat', await line(mira));
await mira.page.locator('.ask-to [data-to=agent]').click();
await mira.page.evaluate(() => window.browser.ask.host.setOpen(true));
ok('before anything was said it shows what one can ask, and says what it can not do', await poll(async () => /We want to plan the roof/.test(await text(mira, '.askline .agent')) && /can not write to the others, call, invite/.test(await text(mira, '.askline .agent')), 8000), await text(mira, '.askline .agent'));
await mira.shot('3-agent-first');

const says = () => mira.page.evaluate(() => window.browser.agent.says);
const asks = async (t) => { const n = (await says()).turns.length; await mira.page.locator('.askline textarea').fill(t); await mira.page.keyboard.press('Enter'); return poll(async () => { const x = await says(); return !x.busy && x.turns.length > n; }, 25000); };
const pieces = () => mira.page.evaluate(() => { const c = [...document.querySelectorAll('.askline .proposal')].at(-1); return [...(c?.querySelectorAll('.piece') ?? [])].map((p) => ({ of: p.dataset.piece, text: p.querySelector('b').innerText, why: p.querySelector('small')?.innerText ?? '', on: p.querySelector('input')?.checked ?? true, off: p.querySelector('input')?.disabled ?? false, deep: Number(p.style.getPropertyValue('--deep')) || 0 })); });
const put = () => mira.page.locator('.askline .proposal').last().locator('[data-do=put]');
const yes = async () => { await mira.page.waitForSelector('dialog.trust', { timeout: 10000 }); const t = await text(mira, 'dialog.trust'); await mira.page.locator('dialog.trust button[name=do]').click(); return t; };
const kinds = () => mira.page.evaluate((x) => (window.browser.world.about(x, '')?.inside ?? []).map((i) => i.name), at.mira(empty).slice(0, -1));
const things = (p, id) => p.page.evaluate((x) => (window.browser.world.allOf(x.slice(0, -1))?.things ?? []).map((t) => t.name), id);

// ---- a set ----
await asks('We want to plan the roof');
const offer = await pieces();
ok('a set that fits is shown with what it brings, and nothing of it is in the place', offer.map((p) => `${p.of} ${p.text}`).join() === 'set State of affairs,set Tasks' && !(await kinds()).includes('Task') && !(await mira.page.locator('dialog.trust').count()), [offer, await kinds()]);
ok('it was told which sets are ready', /- tasks: Tasks\./.test(await seen()) && /no things in it yet|has none/.test(await seen()), (await seen()).slice(-1500));
await mira.page.locator('.askline [data-do=size]').click();
await mira.shot('4-set');
await put().click();
const asked = await yes();
ok('the browser asks in its own words', /state of affairs/.test(asked) && /task/.test(asked) && /not the agent/i.test(asked), asked);
ok('and both are here then, for the other one too', await poll(async () => ['StateOfAffair', 'Task'].every(((all) => (k) => all.includes(k))(await kinds())), 20000), await kinds());
ok('it says that it is in', await poll(async () => /It is in\./.test(await text(mira, '.askline .proposal')), 10000), await text(mira, '.askline .proposal'));

// ---- things out of a text ----
await asks('Make tasks out of this: the roof leaks. Order tiles, borrow the long ladder. And bake a cake, buy butter for it.');
const five = await pieces();
ok('what it read in a text is shown one by one, what belongs below another one stands below it', five.length === 5 && five.map((p) => p.deep).join() === '0,1,1,0,1' && five[1].text === 'Order the tiles', five);
await mira.page.locator('.askline .proposal').last().locator('.piece').nth(3).locator('input').click();
const some = await pieces();
ok('one can leave some out, and what hangs on it goes too', some.map((p) => p.on).join() === 'true,true,true,false,false' && some[4].off && /Put 3 of 5 in/.test(await put().innerText()), [some, await put().innerText()]);
await mira.shot('5-things');
await put().click();
await yes();
ok('then the others are here', await poll(async () => { const t = await things(mira, at.mira(empty)); return t.length === 3 && t.includes('Order the tiles') && !t.includes('Bake a cake'); }, 20000), await things(mira, at.mira(empty)));
await poll(async () => /It is in\./.test(await text(mira, '.askline .proposal')), 15000);
const hung = await mira.page.evaluate((x) => { const m = window.browser.world.allOf(x); const i = m.things.findIndex((t) => t.name === 'Order the tiles'); return m.things[m.by[i]]?.name; }, at.mira(empty).slice(0, -1));
ok('and hang below the one they belong to', hung === 'Mend the roof', hung);

// ---- a question about what is here ----
const tiles = await mira.page.evaluate((x) => { const id = window.browser.world.allOf(x).things.find((t) => t.name === 'Order the tiles').id; return decodeURIComponent(id.slice(id.indexOf('|') + 1)); }, at.mira(empty).slice(0, -1));
names = `One thing is left: [Order the tiles](${tiles}). The [golden hammer](work://made-up) is not here.`;
answers();
await mira.page.evaluate(() => { const { map, world: w, plane } = window.browser; map.choose(w.map(plane.current).things.find((t) => t.name === 'Mend the roof').id); });
await mira.settle(500);
await asks('What is left to do?');
const answer = mira.page.locator('.askline .agent .said').last();
ok('it is answered from the place, and what it names leads there', (await answer.locator('button.thing').allInnerTexts()).join() === 'Order the tiles', await answer.innerText());
ok('what it names and is not here is only words', /golden hammer/.test(await answer.innerText()) && (await answer.locator('button.thing').count()) === 1);
ok('it knows what is here and what is chosen', /Chosen is, and “this” means: "Mend the roof"/.test(await seen()) && /- "Order the tiles" \(/.test(await seen()) && /, below /.test(await seen()), (await seen()).slice(-1600));
await mira.shot('6-answer');
await answer.locator('button.thing').click();
ok('a press on it chooses it on the map', await poll(() => mira.page.evaluate(() => { const h = window.browser.hands.chosen; return h && window.browser.world.label(h).name === 'Order the tiles'; }), 8000), await mira.page.evaluate(() => window.browser.hands.chosen));
await mira.page.evaluate(() => window.browser.hands.choosing());

// ---- a field and a step more, a kind ----
await asks('Tasks need a cost and somebody who checks them');
const more = await pieces();
ok('a field and a step more are two things', more.map((p) => p.of).join() === 'shape,flow' && /cost for task/.test(more[0].text) && /“checked”/.test(more[1].text), more);
await put().click();
await yes();
ok('and both come', await poll(() => mira.page.evaluate((x) => { const d = window.browser.world.about(x, 'Task')?.each; return Boolean(d?.fields.some((f) => f.name === 'cost') && d.flows.some((f) => f.states.some((s) => s.name === 'checked'))); }, at.mira(empty).slice(0, -1)), 20000), await text(mira, '.askline .proposal'));
await asks('A kind for plants');
await mira.page.locator('.askline .proposal').last().locator('button', { hasText: 'Change it first' }).click();
ok('a kind can be changed before it comes', (await mira.page.locator('dialog.kind [name=kind]').inputValue()) === 'plant' && !(await kinds()).includes('Plant'), await kinds());
await mira.page.locator('dialog.kind button', { hasText: 'Close' }).click();
await asks('Bring me the wrong set');
await poll(async () => { const x = await says(); return !x.busy && x.rounds === 3; }, 30000);
ok('a set nobody has is not offered', /there is no set “nonsense”/.test(await text(mira, '.askline .proposal')) && !(await put().count()), await text(mira, '.askline .proposal'));
await asks('Invite Yuki');
ok('what it can not do it says, and nothing is proposed', /I can not invite anybody/.test(await mira.page.locator('.askline .agent .said').last().innerText()));

// ---- on the other side of the space ----
const source = at.mira(empty).slice(0, -1);
await mira.page.evaluate((s) => window.browser.flip.open(s, { word: 'Task' }), source);
await mira.settle(700);
const foot = () => mira.page.evaluate(() => [document.querySelector('.flipside > .page').getBoundingClientRect().bottom, document.querySelector('.askline .ask-row').getBoundingClientRect().top]);
ok('on the back the line is there, with both, and the page ends above it', JSON.stringify((await line(mira)).who) === '["Chat","Agent"]' && (await foot())[0] <= (await foot())[1] + 1, [await line(mira), await foot()]);
await asks('A kind for pets');
ok('the agent is told that one looks at the DNA, and at which kind', /sees the DNA of the place \(its other side, not the map\), at the kind "Task"/.test(await seen()), (await seen()).match(/The person is at [^\n]*/)?.[0]);
await mira.shot('back-proposal');
await put().click();
await yes();
await mira.page.evaluate(() => window.browser.flip.open(window.browser.flip.at.source, { word: '' }));
ok('what it proposes comes, and the back shows it', await poll(() => mira.page.locator('.flipside .dna-module[data-kinds~=Pet]').count(), 20000), await text(mira, '.flipside'));
ok('and one is on the back still', await mira.page.evaluate(() => Boolean(window.browser.flip.at)));
await mira.shot('back-new-kind');
await mira.page.locator('.askline [data-do=close]').click();
await mira.settle(300);
await mira.shot('back-line');
await mira.page.locator('.askline [data-do=show]').click();
await mira.page.locator('.askline .ask-tabs [data-tab=agent]').focus();
await mira.page.keyboard.press('Escape');
await mira.settle(300);
ok('Esc puts away what was said first, then turns back', !(await line(mira)).open && (await mira.page.evaluate(() => Boolean(window.browser.flip.at))), await line(mira));
await mira.page.keyboard.press('Escape');
await mira.settle(500);
ok('and the second one turns to the map', await mira.page.evaluate(() => !window.browser.flip.at));
await mira.page.locator('.askline [data-do=show]').click();

// ---- in a call: the third tab ----
await mira.page.locator('.askline [data-do=size]').click();
await mira.page.locator('.bar [data-call]').click();
await mira.settle(1500);
ok('in a call the sheet has all three', (await mira.page.locator('.ask-tabs button').allInnerTexts()).join() === 'Chat,Agent,Transcript', await mira.page.locator('.ask-tabs button').allInnerTexts());
await mira.page.locator('.ask-tabs [data-tab=transcript]').click();
ok('and the transcript opens in it', await poll(() => mira.page.locator('.askline .side [data-script]').isVisible(), 5000));
await mira.page.waitForTimeout(700);
ok('nothing lies on anything', !(await onEachOther(mira.page)).length, await onEachOther(mira.page));
await mira.shot('7-call');
await mira.page.evaluate(() => window.browser.calls.leave());

// ---- after a reload, who may only read, and a phone ----
await mira.page.locator('.ask-tabs [data-tab=agent]').click();
await mira.page.reload();
await mira.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000);
await mira.settle(900);
await mira.go(at.mira(empty));
ok('after a reload the choice and what was said are there', await poll(async () => (await line(mira)).to === 'agent' && /I can not invite anybody/.test(await text(mira, '.askline .agent')), 10000), [await line(mira), (await text(mira, '.askline .agent')).slice(-300)]);
await yuki.go(at.yuki(empty));
ok('the other one never sees what I asked the agent', !(await text(yuki, 'body')).includes('I can not invite anybody'));
const reader = await opens('reader', {}, { as: 'mira', right: 'read' });
await reader.go(at.mira(blossom));
await reader.settle(600);
const r = await line(reader);
ok('who may only read gets no field for the people, and is told why', r.to === 'chat' && !r.field && /only read/.test(r.why), r);
await reader.page.locator('.askline [data-do=show]').click();
ok('they read what is said', await reads(reader, `I have one ${now}`));
ok('and the agent is there for them', r.who.includes('Agent'), r);
await reader.page.locator('.ask-to [data-to=agent]').click();
await reader.settle(500);
ok('with its field, or the reason why this sign-in has it not', await poll(async () => { const l = await line(reader); return l.to === 'agent' && (l.field || /may not use the AI/.test(l.why)); }, 6000), await line(reader));
const phone = await opens('phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { as: 'mira' });
await phone.go(at.mira(empty));
await phone.page.locator('.ask-to [data-to=agent]').tap();
await phone.page.evaluate(() => window.browser.ask.host.setOpen(true));
await poll(async () => /I can not invite/.test(await text(phone, '.askline .agent')), 8000);
await phone.page.evaluate(() => document.activeElement?.blur());
await phone.page.waitForTimeout(500);
ok('phone: the agent is in the same sheet, and nothing lies on anything', /I can not invite/.test(await text(phone, '.askline .agent')) && !(await onEachOther(phone.page)).length, await onEachOther(phone.page));
await phone.shot('8-agent');
await phone.page.locator('.askline [data-do=close]').tap();
await phone.page.waitForTimeout(400);
await phone.shot('9-row');
await phone.page.evaluate((s) => window.browser.flip.open(s), at.mira(empty).slice(0, -1));
await phone.settle(700);
const low = await phone.page.evaluate(() => [document.querySelector('.flipside > .page').getBoundingClientRect().bottom, document.querySelector('.askline').getBoundingClientRect().top]);
ok('phone: on the back the line stands in the page, near its head', low[0] >= 843 && low[1] > 60 && low[1] < 300 && (await phone.page.locator('.dna-ask .askline').count()) === 1 && !(await onEachOther(phone.page)).length, [low, await onEachOther(phone.page)]);
await phone.shot('back');
await phone.page.locator('.ask-to [data-to=agent]').tap();
await phone.page.evaluate(() => window.browser.ask.host.setOpen(true));
await phone.page.waitForTimeout(500);
await phone.shot('back-agent');
await phone.page.locator('.askline [data-do=close]').tap();
await phone.page.evaluate(() => window.browser.flip.close());
await phone.settle(500);
if (shots) for (const [p, n] of [[mira, 'agent'], [phone, 'agent']]) {
  await p.page.evaluate(() => { window.browser.look.choose('glow-light'); window.browser.ask.host.setOpen(true); });
  await p.page.waitForTimeout(600);
  await p.shot(`light-${n}`);
}
for (const [n, p] of Object.entries({ mira, yuki, reader, phone })) ok(`${n}: nothing went wrong on the page`, !p.errors.length, p.errors);
await browser.close();
end();
