/**
 * The calls of a place on its map: one that runs is a node with the faces of who is in it, the last ones and those something came out of
 * stand there, the others are one closed pile; none lies on a thing, and the tree neither moves nor counts for them. Inside of one is who
 * was there, when, what was kept and made, with the way to where it stands, and the words. The List has them. Two people at two nodes.
 *
 *   AD4M_WORLD=… PORT=… [PART=two|phone|big] node scripts/check-callnodes.mjs [folder for pictures]      (the world of `people-world.mjs`)
 *
 * `big`: a place of 400 things and 60 calls; it prints how long it takes to come in and to draw. Its numbers count alone. OLD=1: only these.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const { Literal, Perspective, SHACLShape } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));
const { AD4M_WORLD, PART, OLD } = process.env;
const does = (p) => !PART || PART === p;
const shots = process.argv[2];
const world = JSON.parse(readFileSync(`${AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));
const { shapes } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
const [CALL, TEXT, TASK, TOPIC] = ['CollectionBlock', 'TextBlock', 'TaskBlock', 'Topic'].map((n) => `we://${n}`);
const [FAIR, FOOD, OLDONE, SPOKEN] = ['The summer fair', 'Food and drink', 'Ask for the big tent', 'We should ask for the big tent again.'];
const me = (await mc.agent.me()).did;

async function place(name, things, calls, more = async () => {}) {
  const own = await mc.perspective.add(name);
  await own.registerShapes(shapes.map((s) => SHACLShape.fromJSON(s)));
  // All of it before it is shared: a node that joins has what was there, and may lack for a while what came just then.
  for (let i = 0; i < things.length; i += 100) await own.mutate(things.slice(i, i + 100));
  // One after the other: a call is as old as its record.
  for (let i = 0; i < calls; i++) await own.mutate([{ op: 'create', class: CALL, id: `work://call${i}`, values: { kind: 'call', mode: 'feed', title: `Meeting ${i + 1}`, participants: [me] } }]);
  await more(own);
  const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
  const said = (predicate, word) => ({ source: `ad4m://obj/${own.uuid}`, predicate, target: Literal.from(word).toUrl() });
  await mc.perspective.addLinks(own.uuid, [{ source: `ad4m://obj/${own.uuid}`, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', name), said('we://uuid', own.uuid), said('we://url', url.replace('neighbourhood://', ''))]);
  return { own, url };
}
const things = [[TOPIC, 'fair', { name: FAIR }], [TOPIC, 'food', { name: FOOD }], [TASK, 'old', { title: OLDONE }], [TASK, 'a', { title: 'Count the chairs' }], [TASK, 'b', { title: 'Find a cook' }]].map(([cls, id, values]) => ({ op: 'create', class: cls, id: `work://${id}`, values }));
const browser = await launch();
const enter = async (who, uuid, name, phone = false) => {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, ...(phone ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}), colorScheme: 'dark', permissions: ['camera', 'microphone'] });
  const p = await person(context, { url: world[who].url, token: world[who].token ?? world[who].admin, shots, name: `${name}-${who}-`, shut: true, strip: true, one: true });
  p.page.setDefaultTimeout(8000);
  p.level = `${sourceOf(world[who], uuid)}|`;
  p.nodes = () => p.page.evaluate(() => [...document.querySelectorAll('.call-node')].filter((e) => e.getClientRects().length && !e.closest('[hidden]')).map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.call, says: e.querySelector('b').textContent, sub: e.querySelector('em').textContent, live: e.hasAttribute('data-live'), faces: e.querySelectorAll('.call-face').length, join: Boolean(e.querySelector('.call-join')), box: [r.x, r.y, r.right, r.bottom] }; }));
  /** The things as the map has them: where, below what, and how it is counted. */
  p.tree = () => p.page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return m && JSON.stringify([m.things.map((t, i) => [t.name, +m.x[i].toFixed(4), +m.y[i].toFixed(4), m.by[i]]), [...m.sums]]); });
  /** Which calls lie on something of the map, or on each other. */
  p.on = () => p.page.evaluate(() => { const { map } = window.browser; const s = map.spots(); const h = document.querySelector('.stage').getBoundingClientRect(); const near = [...document.querySelectorAll('.map-near button')].map((e) => [e.getBoundingClientRect(), e.textContent]); const of = [...document.querySelectorAll('.call-node')].map((e) => [e.getBoundingClientRect(), e.querySelector('b').textContent]); const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.x, b.x) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 2; const orbs = s.m.things.map((t, i) => [new DOMRect(s.x[i] + h.x - s.r[i], s.y[i] + h.y - s.r[i], s.r[i] * 2, s.r[i] * 2), t.name]); return of.flatMap(([a, n], i) => [...near, ...orbs, ...of.slice(0, i)].filter(([b]) => meet(a, b)).map(([, t]) => `${n} on ${t}`)); });
  return p;
};
const both = async (ps, f, ms = 20000) => poll(async () => (await Promise.all(ps.map(f))).every(Boolean), ms);

if (does('two')) {
  const { own, url } = await place('Calls on the map', things, 9, async (p) => {
    await mc.perspective.addLinks(p.uuid, [{ source: 'work://call1', predicate: 'we://extracted', target: 'work://old' }]);
    await p.mutate([{ op: 'create', class: TEXT, id: 'work://line', values: { text: SPOKEN, source: 'spoken' }, parent: { id: 'work://call1', relation: 'children', model: CALL } }]);
  });
  const hers = (await yc.neighbourhood.joinFromUrl(url)).uuid;
  const has = async (cls, n) => (await yc.perspective.modelQuery(hers, cls, '{}').then((r) => r.instances.length, () => 0)) >= n;
  if (!await poll(async () => (await has(TASK, 3)) && (await has(CALL, 9)) && (await has(TEXT, 1)), 30_000)) ok('all of it is at the second node', false);
  const [mira, yuki] = await Promise.all([enter('mira', own.uuid, 'two'), enter('yuki', hers, 'two')]);
  await Promise.all([mira, yuki].map((p) => p.go(p.level)));
  const names = async (p) => (await p.nodes()).map((n) => n.says).join();
  ok('the last two, the one something came out of, and one closed pile, for both', await both([mira, yuki], async (p) => (await names(p)) === 'Meeting 9,Meeting 8,Meeting 2,Calls: 6'), [await mira.nodes(), await yuki.nodes()]);
  await mira.settle(900);
  ok('none lies on a thing of the map or on another one', !(await mira.on()).length, await mira.on());
  await mira.shot('1-past');
  const before = await mira.tree();
  // ---- the pile ----
  await mira.page.locator('.call-node[data-pile] button').click();
  ok('the pile opens as a list, and shuts with Esc', (await mira.page.locator('.call-pile-list button').count()) === 6 && (await mira.page.keyboard.press('Escape'), await mira.page.locator('.call-pile-list').isHidden()));
  // ---- one that runs ----
  await mira.page.locator('.bar [data-call]').click();
  ok('a call that begins is a node at the other one, with a face, and a way in', await both([yuki], async (p) => { const n = (await p.nodes()).find((x) => x.live); return n && n.faces === 1 && n.join; }), await yuki.nodes());
  await yuki.page.locator('.call-node[data-live] .call-join').click();
  ok('one press there and she is in it: two faces, for both', await both([mira, yuki], async (p) => { const n = (await p.nodes()).find((x) => x.live); return n && n.faces === 2 && !n.join; }), [await mira.nodes(), await yuki.nodes()]);
  await mira.settle(1200);
  const calm = await mira.tree();
  ok('the tree did not move for it, and nothing of it is counted', JSON.parse(calm)[0].map((t) => [t[0], t[3]]).join('|') === JSON.parse(before)[0].map((t) => [t[0], t[3]]).join('|') && JSON.stringify(JSON.parse(calm)[1]) === JSON.stringify(JSON.parse(before)[1]) && !JSON.parse(calm)[0].some((t) => /Meeting|Call/.test(t[0])), [before, calm].map((x) => x.slice(0, 300)));
  ok('and it lies on nothing either', !(await mira.on()).length, await mira.on());
  // ---- what is made meanwhile ----
  const id = await mira.page.evaluate(() => window.browser.calls.where.id);
  const lines = (p) => p.page.evaluate(() => [...document.querySelectorAll('.call-lines path')].map((e) => (e.hasAttribute('data-new') ? 'new' : e.hasAttribute('data-lit') ? 'lit' : 'faint')).join());
  await mira.page.mouse.move(5, 450);
  ok('a running call that nobody points at has no line', (await lines(mira)) === '', await lines(mira));
  const made = mira.until(() => document.querySelectorAll('.call-lines path[data-new]').length === 1, null, 20000);
  await yuki.page.evaluate(([s, t]) => void window.browser.send(s, 'TaskBlock', 'create', { title: t }), [yuki.level.slice(0, -1), 'Order the sausages']);
  ok('what she makes in it has its line for a moment', await made, await lines(mira));
  ok('and it stands on the map once', await mira.page.evaluate(() => window.browser.world.map(window.browser.plane.current).things.filter((t) => t.name === 'Order the sausages').length === 1));
  ok('and then the line is gone, though the call runs', await poll(async () => (await lines(mira)) === '', 4000), await lines(mira));
  const running = mira.page.locator('.call-node[data-live] .call-go');
  await running.hover();
  ok('with the pointer on the call it is there', await poll(async () => (await lines(mira)) === 'lit', 3000), await lines(mira));
  await mira.page.mouse.move(5, 450);
  ok('and gone with the pointer', await poll(async () => (await lines(mira)) === '', 3000), await lines(mira));
  // The keys: from the control before it on to the call.
  await running.focus();
  await mira.page.keyboard.press('Shift+Tab');
  await mira.page.keyboard.press('Tab');
  ok('with the keys on the call it is there too', await poll(async () => (await lines(mira)) === 'lit', 3000), await lines(mira));
  await running.evaluate((e) => e.blur());
  ok('and gone with them', await poll(async () => (await lines(mira)) === '', 3000), await lines(mira));
  await mira.settle(700);
  await mira.shot('2-running');
  // ---- inside ----
  await mira.page.locator('.call-node[data-live] .call-go').click();
  await mira.settle(900);
  const says = (p) => p.page.evaluate(() => { const e = document.querySelector('.call-page'); return e && !e.closest('[hidden]') ? e.innerText : ''; });
  ok('inside of it: that it runs, who is there, and what was made meanwhile', await poll(async () => { const t = await says(mira); return /call, now/i.test(t) && /who was there · 2/i.test(t) && /Order the sausages/.test(t); }, 8000), await says(mira));
  await mira.shot('3-inside-running');
  await mira.page.locator('.call-page [data-to]', { hasText: 'Order the sausages' }).click();
  await mira.settle(900);
  ok('a press there leads to where it stands on the map', await mira.page.evaluate(() => { const { plane, hands, world } = window.browser; return plane.current.endsWith('|') && world.label(hands.chosen).name === 'Order the sausages'; }), await mira.at());
  // ---- a past one ----
  await yuki.go(yuki.level);
  await yuki.page.locator('.call-node', { hasText: 'Meeting 2' }).locator('.call-go').click();
  await yuki.settle(900);
  ok('inside of a past one: when, who, what was kept, and the words', await poll(async () => { const t = await says(yuki); return /Meeting 2/.test(t) && /29 Dec|\d+ \w{3}/.test(t) && /Mira Okafor/.test(t) && t.includes(OLDONE) && t.includes(SPOKEN); }, 10000), await says(yuki));
  await yuki.shot('4-inside-past');
  await yuki.page.locator('.call-page [data-to]', { hasText: OLDONE }).click();
  await yuki.settle(900);
  ok('the thing says which call it came from, with the way back', /From: Meeting 2/.test(await yuki.page.locator('.inspector [data-from-call]').innerText().catch(() => '')) && await yuki.page.evaluate(() => document.querySelectorAll('.call-lines path[data-lit]').length > 0));
  await yuki.shot('5-came-from');
  // ---- the List ----
  await yuki.page.locator('.viewswitch [data-way=list]').click();
  await yuki.settle(700);
  const rows = await yuki.page.evaluate(() => { const { world, plane } = window.browser; const s = world.board(plane.current).sections.find((x) => x.label === 'Calls'); return s && [s.lines(), s.columns.map((c) => c.label).join()]; });
  ok('the List has all ten', rows?.[0] === 10, rows);
  await yuki.page.evaluate(() => { const l = document.querySelector('.listing'); l.scrollTop = l.scrollHeight; });
  await yuki.settle(400);
  await yuki.shot('6-list');
  // ---- over ----
  await yuki.page.locator('.call [data-do=leave]').click();
  await mira.page.locator('.call [data-do=leave]').click();
  ok('when all have left it is one of the past ones', await poll(async () => { const n = (await mira.nodes()).find((x) => x.id === id); return n && !n.live; }, 25000), await mira.nodes());
  for (const [n, p] of [['mira', mira], ['yuki', yuki]]) ok(`${n}: no error on the page`, !p.errors.length, p.errors.slice(0, 3));
}
if (does('phone')) {
  const { own } = await place('Calls on a phone', things, 6, (s) => mc.perspective.addLinks(s.uuid, [{ source: 'work://call5', predicate: 'we://extracted', target: 'work://old' }]));
  const p = await enter('mira', own.uuid, 'phone', true);
  await p.go(p.level);
  ok('on a phone the last one and the pile stand there', await poll(async () => (await p.nodes()).map((n) => n.says).join() === 'Meeting 6,Calls: 5', 15000), await p.nodes());
  await p.settle(900);
  ok('on nothing, and in the window', !(await p.on()).length && (await p.nodes()).every((n) => n.box[0] >= -1 && n.box[2] <= 391), [await p.on(), await p.nodes()]);
  await p.shot('1-map');
  const count = () => p.page.evaluate(() => document.querySelectorAll('.call-lines path').length);
  const box = await p.page.locator('.call-node .call-go').first().boundingBox();
  const finger = await p.page.context().newCDPSession(p.page);
  const touch = (type, touchPoints) => finger.send('Input.dispatchTouchEvent', { type, touchPoints });
  ok('untouched, no line', (await count()) === 0, await count());
  await touch('touchStart', [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]);
  ok('a finger on a call shows its line', await poll(async () => (await count()) === 1, 3000), await count());
  await touch('touchCancel', []);
  ok('and it goes with the finger', await poll(async () => (await count()) === 0, 3000), await count());
  await p.page.locator('.call-node .call-go').first().tap();
  await p.settle(900);
  ok('a press goes in: who was there, in a sheet', await p.page.evaluate(() => { const r = document.querySelector('.call-page')?.getBoundingClientRect(); return Boolean(r && r.width > 380 && r.bottom <= innerHeight + 1 && /who was there/i.test(document.querySelector('.call-page').innerText)); }));
  await p.shot('2-inside');
  ok('phone: no error on the page', !p.errors.length, p.errors);
}
if (does('big')) {
  const many = Array.from({ length: 400 }, (_, i) => ({ op: 'create', class: i < 12 ? TOPIC : TASK, id: `work://t${i}`, values: i < 12 ? { name: `Topic number ${i}` } : { title: `Task number ${i}` } }));
  const file = `${AD4M_WORLD}/big-calls`;
  const uuid = await (async () => { try { return readFileSync(file, 'utf8'); } catch { const { own } = await place('Many calls', many, 60); (await import('node:fs')).writeFileSync(file, own.uuid); return own.uuid; } })();
  const [comes, frames, asks] = [[], [], []];
  for (let k = 0; k < 5; k++) {
    const p = await enter('mira', uuid, 'big');
    p.wire.length = 0;
    const t = Date.now();
    await p.page.evaluate((l) => void window.browser.plane.go(window.browser.world.wayTo(l)), p.level);
    if (!(await p.until(() => window.browser.world.map(window.browser.plane.current)?.things.length >= 400, null, 30000))) ok('all of it comes', false);
    comes.push(Date.now() - t);
    if (!OLD) await p.until(() => document.querySelectorAll('.call-node').length > 0, null, 20000);
    await p.settle(600);
    asks.push(p.wire.length);
    // Moved about with the hand, one picture after the other.
    frames.push(await p.page.evaluate(async () => { const { map } = window.browser; const t0 = performance.now(); for (let i = 0; i < 60; i++) { map.soon(); await new Promise((r) => requestAnimationFrame(r)); } return (performance.now() - t0) / 60; }));
    if (k === 4) { if (!OLD) { ok('60 calls: few stand there, the others are one pile', (await p.nodes()).length <= 6 && /^Calls: 5\d$/.test((await p.nodes()).at(-1).says), await p.nodes()); ok('and none lies on one of the 400 things', !(await p.on()).length, (await p.on()).slice(0, 5)); } await p.shot('1-all'); }
    await p.page.context().close();
  }
  const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
  console.log(`     coming in ${mid(comes)} ms (${comes.join(', ')}), a picture ${mid(frames).toFixed(1)} ms, ${mid(asks)} questions`);
}
await browser.close();
end();
