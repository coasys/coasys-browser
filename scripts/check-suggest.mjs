/**
 * What is said in a call appears on the map: dashed, under the state it belongs to, for two people at two nodes. They speak (as in
 * `check-said.mjs`), and what the model makes of it is written down here (`fake-model.mjs`). After `people-world.mjs` and `world-suggest.mjs`.
 *
 *   VOICES=<folder with mira.wav and yuki.wav> AD4M_WORLD=… MODEL_PORT=… PORT=… [PART=map|bad|round|phone] node scripts/check-suggest.mjs [folder for pictures]
 *
 * The parts are at places of their own and can run at the same time.
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { ask } from './ask-node.mjs';
import { alone, answer, idOf, turned, under } from './garden.mjs';
import { ARGS, chromium, counter, person, poll, sourceOf } from './lib.mjs';
const { AD4M_WORLD, MODEL_PORT, VOICES, PART } = process.env;
const shots = process.argv[2];
const world = JSON.parse(readFileSync(`${AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const does = (part) => !PART || PART === part;

// ---- what the model says: the same for all parts, by a word nobody says otherwise ----
const HEDGE = 'The hedge is thick and green';
const [WATER, SHED, GATE, KIDS, WHEN] = ['Water reaches every bed', 'The shed is tidy', 'The gate opens and closes', 'Children have a corner of their own', 'Everybody knows when to come'];
const PLANTS = 'The young plants are in the ground before Friday';
const rules = {
  nursery: answer(under(HEDGE, PLANTS)),
  quince: answer(under(SHED, 'The shed has a lamp', 'The shed door locks'), alone('Bees find flowers from March on'), under(WATER, 'A second tap stands by the roses', 'Rain runs into the pond')),
  medlar: answer(alone('A lamp is in the shed'), turned(WATER, 'The rain barrel has a lid')),
  walnut: 'I am sorry, I can not do that.',
  almond: answer(under(GATE, 'The gate has a bell')),
  cherry: answer(under(GATE, 'The gate has a bell', 'The path to the gate is lit'), under(KIDS, 'There is a hut in the willow'), under(WHEN, 'Saturdays begin with coffee'), alone('The neighbours know our names')),
};
const file = `${AD4M_WORLD}/answers.json`;
writeFileSync(file, JSON.stringify(Object.entries(rules).map(([when, say]) => ({ when, say }))));
const up = () => fetch(`http://127.0.0.1:${MODEL_PORT}/models`).then(() => true, () => false);
if (!(await up())) { const m = spawn(process.execPath, [new URL('./fake-model.mjs', import.meta.url).pathname, MODEL_PORT, file], { stdio: 'ignore', detached: Boolean(PART) }); PART ? m.unref() : process.on('exit', () => m.kill()); await poll(up); }

// ---- people, and what is seen of the suggestions ----
const enter = async (who, name, { view = [1440, 900], scheme = 'dark', phone = false } = {}) => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: [...ARGS, ...(VOICES && who !== 'tomas' ? [`--use-file-for-fake-audio-capture=${VOICES}/${who}.wav`] : [])] });
  const p = await person(await browser.newContext({ viewport: { width: view[0], height: view[1] }, permissions: ['camera', 'microphone'], colorScheme: scheme, ...(phone ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) }), { ...world[who], shots, name: `${name}-${who}-`, shut: true, strip: true, one: true });
  p.page.setDefaultTimeout(8000);
  return Object.assign(p, { who, browser });
};
const seen = (e) => e.style.visibility !== 'hidden' && !e.hidden && e.getClientRects().length > 0;
const cards = (p) => p.page.evaluate((s) => { const seen = eval(s); return [...document.querySelectorAll('.maybes > .maybe-card')].filter(seen).map((e) => ({ id: e.dataset.maybe.split('|')[1], say: e.querySelector('.maybe-say')?.textContent ?? '', goes: e.querySelector('.maybe-goes')?.firstChild.textContent ?? '', head: e.querySelector('.maybe-head').innerText.replace(/\s+/g, ' '), pale: e.hasAttribute('data-pale'), ghost: seen([...document.querySelectorAll('.maybe-ghost')].find((g) => g.dataset.ghost === e.dataset.maybe)), under: window.browser.maybes.shown.find((x) => x.id === e.dataset.maybe)?.up?.name ?? '' })); }, String(seen));
const say = (p) => cards(p).then((l) => l.map((c) => c.say).sort().join('|'));
const has = (p, name) => cards(p).then((l) => l.find((c) => c.say === name));
const press = async (p, name, what) => { await p.page.evaluate(([n, w]) => { const e = [...document.querySelectorAll('.maybe-card, .maybe-round')].find((x) => !x.hidden && x.getClientRects().length && x.querySelector('.maybe-say')?.textContent === n); e.querySelector(`[data-judge=${w}]`).click(); }, [name, what]); };
/** The things of the map with where each stands and what it hangs on. */
const map = (p) => p.page.evaluate(() => { const { world, plane } = window.browser; const m = world.allOf(plane.current.split('|')[0]); return Object.fromEntries(m.things.map((t, i) => [t.name, { x: +m.x[i].toFixed(4), y: +m.y[i].toFixed(4), up: m.things[m.by[i]]?.name, state: world.standing(t.id)?.say ?? '', by: t.id }])); });
const saying = (p, what, ms = 15000) => p.until((w) => { const s = document.querySelector('.saying'); return !s.hidden && s.innerText.includes(w); }, what, ms);
const muted = (p) => p.page.evaluate(() => window.browser.calls.tiles.shown.get('own')?.says?.muted);

async function call(key, name, how = {}) {
  const place = world[key];
  const at = { mira: sourceOf(world.mira, place.uuid), yuki: sourceOf(world.yuki, place.yuki), tomas: sourceOf(world.tomas, place.tomas) };
  const [mira, yuki] = await Promise.all([enter('mira', name), enter('yuki', name, how)]);
  await Promise.all([mira, yuki].map((p) => p.go(`${at[p.who]}|`)));
  const join = async (p, word) => { await p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), word, 20000); await p.page.locator('.bar [data-call]').click(); };
  await join(mira, 'Call');
  await join(yuki, 'Join');
  await yuki.until(() => document.querySelectorAll('.call figure').length === 2, null, 15000);
  const id = await mira.page.evaluate(() => window.browser.calls.where.id);
  const nodes = { mira: await ask(world.mira), yuki: await ask(world.yuki) };
  const uuid = { mira: place.uuid, yuki: place.yuki };
  let n = 0;
  /** Lines as the node of each writes them when it has heard them. Three make a reading. */
  const talk = async (...lines) => { for (const [who, text] of lines) await nodes[who]('perspective.mutate', { uuid: uuid[who], ops: [{ op: 'create', class: 'Word', id: `w://${Date.now()}-${n++}`, values: { text, on: id } }] }); };
  const quiet = () => Promise.all([mira, yuki].map(async (p) => { if (!(await muted(p))) await p.page.locator('.call [data-do=mic]').click(); }));
  const links = (q) => nodes.mira('perspective.queryLinks', { uuid: place.uuid, ...q });
  const raw = (enc) => enc.replace(/%(25|7C|40|7E|23|2F)/g, (_, c) => String.fromCharCode(parseInt(c, 16)));
  return { mira, yuki, both: [mira, yuki], at, id, talk, quiet, links, raw, join, close: () => Promise.all([mira, yuki].map((p) => p.browser.close())) };
}
const all = async (ps, f) => (await Promise.all(ps.map(f))).every(Boolean);
/** After the words of a talk: 3 seconds of quiet, some for who reads it, and the way to the other node. */
const COMES = 45_000;

if (does('map')) {
  const c = await call('spring', 'map');
  const { mira, yuki, both } = c;
  const before = await map(mira);
  await mira.page.locator('.call [data-do=find-key]').click();
  ok('one press, and everybody in the call sees that it is on', await all(both, (p) => p.until(() => /Stop interpreting/.test(document.querySelector('.call [data-do=find-key]')?.label ?? ''), null, 12000)) && (await saying(yuki, 'Interpret is on, for everybody in this call')));
  let t = Date.now();
  if (VOICES) ok('what is said is heard', await poll(async () => (await c.links({ predicate: 'work://on', target: c.id })).length >= 3, 40000));
  else await c.talk(['mira', 'We need to order the hedge plants before Friday.'], ['mira', 'Yuki, can you call the nursery tomorrow?'], ['yuki', 'Yes, I will call the nursery tomorrow morning.']);
  await c.quiet();
  t = Date.now();
  ok('it stands dashed at its place for both', await all(both, (p) => poll(async () => { const it = await has(p, PLANTS); return it?.under === HEDGE && it.ghost; }, COMES)), [await cards(mira), await cards(yuki)]);
  console.log(`     ${Math.round((Date.now() - t) / 1000)} s after the last word`);
  const [m1, y1] = [await has(mira, PLANTS), await has(yuki, PLANTS)];
  ok('the card says who probably said it and when, and is bright for that one and pale for the other', /probably you, \d\d:\d\d/.test(m1?.head) && !m1.pale && /probably Mira Okafor, \d\d:\d\d/.test(y1?.head) && y1.pale, [m1, y1]);
  ok('the tree did not move for it, and it is no thing yet', JSON.stringify(await map(mira)) === JSON.stringify(before));
  ok('at a pause one line at the row of the call says that it waits', await mira.until(() => /^1 suggestion waits$/.test(document.querySelector('.call [data-pause]')?.innerText ?? ''), null, 12000), await mira.page.locator('.call').innerText());
  await Promise.all([mira.shot('1-one'), yuki.shot('1-one')]);

  // Kept by who did not say it.
  await press(yuki, PLANTS, 'keep');
  ok('kept by the other one: a real state at that place, for both', await all(both, (p) => poll(async () => (await map(p))[PLANTS]?.up === HEDGE && !(await has(p, PLANTS)), 15000)), [(await map(mira))[PLANTS], await cards(mira)]);
  const kept = c.raw((await map(mira))[PLANTS]?.by.split('|')[1] ?? '');
  const title = (await c.links({ source: kept, predicate: 'soa://title' }))[0];
  ok('signed by who kept it', title?.author === world.dids.yuki, title?.author);
  ok('and it is not green, whatever the model said', await poll(async () => /not set/.test((await map(mira))[PLANTS]?.state ?? '')) && (await c.links({ source: kept, predicate: 'soa://status' })).every((l) => !/green/.test(l.data.target)), (await map(mira))[PLANTS]);

  // Taken back by who kept it: a suggestion again, for both, and kept once more.
  await yuki.page.waitForTimeout(2000);
  await yuki.page.keyboard.press('Control+z');
  ok('Ctrl+Z after a keep: it is a suggestion again for both, at the same place', await all(both, (p) => poll(async () => { const it = await has(p, PLANTS); return it?.under === HEDGE && it.ghost && !(await map(p))[PLANTS]; }, 15000)), [await yuki.page.locator('.saying').innerText().catch(() => ''), await cards(mira), (await map(mira))[PLANTS]]);
  await yuki.shot('1-taken-back');
  await yuki.page.keyboard.press('Control+Shift+z');
  ok('and with Shift it is kept again', await all(both, (p) => poll(async () => (await map(p))[PLANTS]?.up === HEDGE && !(await has(p, PLANTS)), 15000)), [(await map(mira))[PLANTS], await cards(mira)]);

  // Five at once.
  await c.talk(['yuki', 'I have a quince for the corner.'], ['yuki', 'The shed door locks now, and we need a lamp in there.'], ['mira', 'And bees should find flowers from March on.']);
  ok('of five the three with a place are shown, the same for both', await all(both, (p) => poll(async () => { const l = await cards(p); return l.length === 3 && l.every((x) => x.under && x.ghost); }, COMES)) && (await say(mira)) === (await say(yuki)), [await cards(mira), await cards(yuki)]);
  ok('and it says how many wait', await mira.page.evaluate(() => /^2 more wait$/.test(document.querySelector('.maybe-more').textContent) && !document.querySelector('.maybe-more').hidden));
  await mira.settle(500);
  const over = await mira.page.evaluate(() => { const b = [...document.querySelectorAll('.maybes > .maybe-card')].map((e) => e.getBoundingClientRect()); const hit = (a, q) => Math.min(a.right, q.right) - Math.max(a.x, q.x) > 1 && Math.min(a.bottom, q.bottom) - Math.max(a.y, q.y) > 1; return [b.some((a, i) => b.some((q, k) => k < i && hit(a, q))), b.some((a) => [...document.querySelectorAll('.tools, .map-legend, .zoomer, .call, .bar')].some((e) => hit(a, e.getBoundingClientRect())))]; });
  ok('no card lies on another one or on what the browser has there', !over[0] && !over[1], over);
  await Promise.all([mira.shot('2-five'), yuki.shot('2-five')]);
  // A state is chosen, so the colours stand beside it, and the people of the call stand on the map: the cards keep clear of all of it.
  await mira.page.mouse.click(...await mira.page.evaluate((n) => { const { world, plane, map } = window.browser; const i = world.map(plane.current).things.findIndex((t) => t.name === n); const s = map.spots(); const r = document.querySelector('.stage').getBoundingClientRect(); return [s.x[i] + r.x, s.y[i] + r.y]; }, 'The hinges are new'));
  await mira.settle(1500);
  const lies = () => mira.page.evaluate(() => {
    const box = (e) => { const q = e.getBoundingClientRect(); return [q.x, q.y, q.right, q.bottom]; };
    const hit = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 2 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 2;
    const all = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(box);
    const [cards, pics, strip, names] = [all('.maybes > .maybe-card'), all('.call-people > figure > .pic'), all('.map-strip'), [...window.browser.map.said.values()]];
    const on = (those) => cards.flatMap((c) => those.filter((q) => hit(c, q)).map((q) => [c.map(Math.round), q.map(Math.round)]));
    return { cards: cards.length, pics: pics.length, strip: strip.length, names: names.length, onPics: on(pics), onStrip: on(strip), onNames: on(names) };
  });
  const clear = await lies();
  ok('the colours and the people of the call are there to lie on', clear.cards === 3 && clear.pics > 0 && clear.strip === 1, clear);
  ok('no card lies on a caller’s picture', !clear.onPics.length, clear.onPics);
  ok('nor on the colours', !clear.onStrip.length, clear.onStrip);
  ok('nor on a name', !clear.onNames.length, clear.onNames);
  const far = await mira.page.evaluate(() => [...document.querySelectorAll('.maybe-line:not([data-elbow])')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.offsetWidth).filter((w) => w > 320));
  ok('and none stands far from where its thing would go', !far.length, far);
  await mira.shot('2-clear');
  await mira.page.keyboard.press('Escape');
  await mira.settle(600);
  const [one, two] = (await cards(mira)).map((x) => x.say);
  // Somebody comes later, and one loads the page again: both see the same.
  const tomas = await enter('tomas', 'map');
  await tomas.go(`${c.at.tomas}|`);
  await c.join(tomas, 'Join');
  await yuki.page.reload();
  await yuki.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000);
  await yuki.until(() => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith('Join again'), null, 15000);
  await yuki.page.locator('.bar [data-call]').click();
  ok('who comes late sees the same three', await poll(async () => (await say(tomas)) === (await say(mira)), 25000), [await cards(tomas), await cards(mira)]);
  ok('and so does who loaded the page again', await poll(async () => (await say(yuki)) === (await say(mira)), 25000), [await cards(yuki), await cards(mira)]);
  await tomas.shot('3-late');
  await tomas.page.locator('.call [data-leave]').click();
  await tomas.browser.close();

  // Skip.
  await press(mira, one, 'skip');
  ok('skipped: gone for both, and the next one takes its place', await all(both, (p) => poll(async () => { const l = await cards(p); return l.length === 3 && !l.some((x) => x.say === one); }, 15000)), [await cards(mira), await cards(yuki)]);
  // Other words and another place, by a press on the map.
  await press(mira, two, 'change');
  await mira.page.locator('.maybe-card textarea').fill('Two people can sit in the shed when it rains');
  await mira.page.locator('.maybe-pick').click();
  const to = await mira.page.evaluate((n) => { const { world, plane, map } = window.browser; const m = world.map(plane.current); const i = m.things.findIndex((t) => t.name === n); const s = map.spots(); const r = document.querySelector('.stage').getBoundingClientRect(); return [s.x[i] + r.x, s.y[i] + r.y]; }, KIDS);
  await mira.page.mouse.click(...to);
  ok('while a place is chosen a press on a thing is that', await poll(() => mira.page.evaluate((n) => document.querySelector('.maybe-card select')?.selectedOptions[0]?.textContent === n, KIDS), 4000), await mira.page.evaluate(() => document.querySelector('.maybe-card select')?.selectedOptions[0]?.textContent));
  await mira.shot('4-change');
  await mira.page.locator('.maybe-card [data-judge=keep]', { hasText: 'Keep' }).first().evaluate(() => {});
  await mira.page.evaluate(() => document.querySelector('.maybe-card:has(textarea) [data-judge=keep]').click());
  ok('changed and kept: it has the new words at the new place, for both', await all(both, (p) => poll(async () => { const m = await map(p); return m['Two people can sit in the shed when it rains']?.up === KIDS && !m[two]; }, 15000)), [(await map(mira))['Two people can sit in the shed when it rains'], await mira.page.evaluate(() => document.querySelector('.maybe-card:has(textarea)')?.innerText)]);

  // Without a place.
  const bees = 'Bees find flowers from March on';
  const others = (await cards(mira)).filter((x) => x.say !== bees && x.under).map((x) => x.say);
  const card = await has(mira, bees);
  ok('one that belongs to nothing says that it goes into the place, and stands at the edge', card?.goes === 'Goes into Garden plan' && !card.ghost, card);
  const two_ = await mira.page.evaluate(() => [...document.querySelectorAll('.maybes > .maybe-card .maybe-place')].map((b) => b.title));
  ok('with two places to press', two_.length === 2, two_);
  await mira.shot('5-no-place');
  await mira.page.evaluate(() => document.querySelector('.maybes > .maybe-card .maybe-place').click());
  ok('one press, and it stands there for both, still dashed', await all(both, (p) => poll(async () => (await has(p, bees))?.under === two_[0], 15000)) && !(await map(yuki))[bees], [await cards(mira), await cards(yuki)]);
  console.log(`     still there: ${others.join(' | ')}`);

  // What was skipped is said again, and what is there already.
  const n = (await cards(mira)).length;
  await c.talk(['yuki', 'The medlar is late this year.'], ['yuki', 'And the mower starts, I tried it.'], ['mira', 'So the shed is tidy at last?']);
  ok('what was there and is only said again lights up at both', await all(both, (p) => p.until(() => [...document.querySelectorAll('.maybe-lit')].some((e) => window.browser.world.label(e.dataset.lit).name === 'The mower starts'), null, 15000)));
  await mira.shot('6-again');
  const lid = 'The rain barrel has a lid';
  const wait = (p) => p.page.evaluate(() => { const m = window.browser.maybes; const at = window.browser.calls.where; return m.waiting(at.source, at.id).map((s) => s.name); });
  ok('the next reading comes', await poll(async () => (await wait(mira)).includes(lid) && (await wait(yuki)).includes(lid), COMES), await wait(mira));
  await mira.page.waitForTimeout(1500);
  const lamp = /lamp/;
  ok('and what was skipped or is there already is not asked again', one !== 'The shed has a lamp' ? (await wait(mira)).filter((x) => lamp.test(x)).length <= 1 : !(await wait(mira)).some((x) => lamp.test(x)), [one, await wait(mira), n]);

  // One the model hung the wrong way round.
  const tied = async () => { const at = c.raw((await map(mira))[lid]?.by.split('|')[1] ?? 'x'); return [(await c.links({ source: idOf(WATER), predicate: 'soa://rel_requires' })).some((l) => l.data.target === at), (await c.links({ source: at, predicate: 'soa://rel_requires' })).length]; };
  const at_ = await mira.page.evaluate((x) => { const m = window.browser.maybes; const { source, id } = window.browser.calls.where; const s = m.waiting(source, id).find((y) => y.name === x); void m.keep(s); return s.up?.name; }, lid);
  ok('what names the state it belongs to as if that were below it stands under it, and is written so when it is kept', at_ === WATER && await poll(async () => (await map(yuki))[lid]?.up === WATER && JSON.stringify(await tied()) === '[true,0]', 15000), [at_, (await map(yuki))[lid], await tied()]);

  // The kinds of the place, and the list.
  await mira.page.locator('.call [data-do=more]').click();
  await mira.page.locator('.call [data-do=said]').click();
  await mira.page.keyboard.press('Escape');
  await mira.page.locator('.call [data-kind=Slip]').click();
  ok('a kind that nobody wants is switched off for the place, and both see it', await all(both, (p) => poll(() => p.page.evaluate(() => { const { calls, engine } = window.browser; const t = engine.open(calls.where.source, `found:${calls.where.id}`); return /with\.Slip/.test(t) && !/SEEKS Slip/.test(t); }), 15000)));
  await mira.shot('7-kinds');
  await mira.page.evaluate(() => window.browser.calls.hush());
  await mira.page.locator('.viewswitch [data-way=list]').click();
  await mira.settle(300);
  const group = await mira.page.evaluate(() => { const g = document.querySelector('.maybe-group'); const l = document.querySelector('.listing').getBoundingClientRect(); return { on: !g.hidden, n: g.querySelectorAll('.maybe-card').length, text: g.innerText.replace(/\s+/g, ' '), above: g.getBoundingClientRect().bottom <= l.y + 62 }; });
  const rows = () => mira.page.evaluate(() => [...document.querySelectorAll('.list-row .name b')].map((e) => e.textContent));
  ok('and what is only suggested is no row of the list', await poll(async () => { const r = await rows(); const w = await wait(mira); return r.length > 3 && !w.some((x) => r.includes(x)); }, 5000), await rows());
  ok('in the list a group “Suggested” is at the top, with the same three', group.on && group.n === 3 && /^Suggested/.test(group.text) && group.above, group);
  await mira.shot('8-list');
  ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
  await c.close();
}

if (does('bad')) {
  const c = await call('count', 'bad');
  const { mira, both } = c;
  await c.quiet();
  await mira.page.locator('.call [data-do=find-key]').click();
  await saying(mira, 'Interpret is on');
  await c.talk(['mira', 'The walnut drops its leaves.'], ['yuki', 'Then we rake.'], ['mira', 'On Saturday.']);
  ok('an answer of the model that is no good is said, to both', await all(both, (p) => saying(p, 'could not be read', 60000)), [await mira.page.locator('.saying').innerText(), await c.yuki.page.locator('.saying').innerText()]);
  ok('and the key in the row shows it as long as it is so', await all(both, (p) => p.until(() => document.querySelector('.call [data-do=find-key][data-bad]'), null, 5000)));
  await mira.shot('bad');
  await c.talk(['mira', 'The almond is in flower.'], ['mira', 'And the gate should have a bell.'], ['yuki', 'It should.']);
  // The reading that failed is asked again by the node, and fails again: the next one goes on beside it.
  writeFileSync(file, readFileSync(file, 'utf8').replace('I am sorry, I can not do that.', '[]'));
  ok('when it is good again it goes on by itself', await all(both, (p) => poll(async () => (await has(p, 'The gate has a bell'))?.under === GATE, 60000)) && (await all(both, (p) => p.until(() => !document.querySelector('.call [data-do=find-key][data-bad]'), null, 15000))), [await cards(mira), await mira.page.evaluate(() => { const { calls, engine } = window.browser; return engine.open(calls.where.source, `found:${calls.where.id}`).slice(0, 300); })]);
  ok('no mistakes on the pages', both.every((p) => !p.errors.length), both.map((p) => p.errors));
  await c.close();
}

if (does('round')) {
  const c = await call('round', 'round');
  const { mira, yuki, both } = c;
  await c.quiet();
  await yuki.page.locator('.call [data-do=find-key]').click();
  await saying(mira, 'Interpret is on');
  await c.talk(['yuki', 'The cherry is ours. The path to the gate should be lit.'], ['mira', 'There should be a hut in the willow, and a bell at the gate.'], ['mira', 'Saturdays could begin with coffee. And the neighbours should know our names.']);
  const all5 = (p) => p.page.evaluate(() => { const m = window.browser.maybes; const at = window.browser.calls.where; return at ? m.waiting(at.source, at.id).length : -1; });
  ok('five wait', await all(both, (p) => poll(async () => (await all5(p)) === 5, COMES)), [await all5(mira), await all5(yuki)]);
  const round = (p) => p.page.evaluate(() => { const e = document.querySelector('.maybe-round'); const s = window.browser.maybes.shown[0]; return { on: !e.hidden, head: e.querySelector('.maybe-head')?.innerText.replace(/\s+/g, ' ') ?? '', say: e.querySelector('.maybe-say')?.textContent ?? '', under: s?.up?.name ?? '', id: s?.up?.id ?? '' }; });
  await mira.page.locator('.call [data-leave]').click();
  const t = Date.now();
  ok('who leaves goes through what is left', await poll(async () => (await round(mira)).on, 6000), await round(mira));
  const first = await round(mira);
  ok('what one probably said oneself is asked first', /The round · 1 of 5 probably you/.test(first.head), first);
  const there = async (p) => { const r = await round(p); return !r.id || (await p.until((id) => { const { map, plane } = window.browser; const at = map.placeOf(id); return !plane.moving && at && Math.hypot(at.x - innerWidth / 2, at.y - innerHeight / 2) < 260; }, r.id, 5000)); };
  ok('and the map is where it would stand', await there(mira), first);
  await mira.page.waitForTimeout(700);
  await mira.shot('1-first');
  const got = [];
  for (const what of ['keep', 'skip', 'later', 'keep', 'later']) {
    const now = await round(mira);
    got.push([what, now.say, now.head, await there(mira)]);
    await press(mira, now.say, what);
    await poll(async () => { const r = await round(mira); return !r.on || r.say !== now.say; }, 8000);
  }
  console.log(`     five in ${((Date.now() - t) / 1000).toFixed(1)} s, by a hand that does not read`);
  ok('five, one after the other, each at its place', new Set(got.map((g) => g[1])).size === 5 && got.every((g) => g[3]) && !(await round(mira)).on, got);
  ok('it says what is left', await saying(mira, '2 suggestions wait at the call in the chat'), await mira.page.locator('.saying').innerText());
  await mira.shot('2-over');
  const [keptOne, , , keptTwo] = got;
  ok('and neither is green', await poll(async () => { const m = await map(mira); return [keptOne, keptTwo].every((k) => /not set/.test(m[k[1]]?.state ?? '')); }, 8000), (({ [keptOne[1]]: a, [keptTwo[1]]: b }) => [a, b])(await map(mira)));
  ok('the kept ones are there for the other one', await poll(async () => { const m = await map(yuki); return keptOne[1] in m && keptTwo[1] in m; }, 15000), Object.keys(await map(yuki)));
  await yuki.page.locator('.call [data-leave]').click();
  await poll(async () => (await round(yuki)).on, 6000);
  ok('who goes after that is asked only what is left', / of 2 /.test(`${(await round(yuki)).head} `), await round(yuki));
  await yuki.page.keyboard.press('Escape');
  // Later, from the chat, by somebody who was not in the call.
  const tomas = await enter('tomas', 'round');
  await tomas.go(`${c.at.tomas}|`);
  await tomas.page.locator('.bar [data-talk], .bar button[aria-label*="alk"], .bar we-button[label*="hat"]').first().click().catch(() => {});
  const entry = tomas.page.locator(':is(.west, .ask-body) > .side', { hasText: '2 suggestions wait' });
  ok('what is left stands at the entry of the call in the chat', await entry.waitFor({ timeout: 25000 }).then(() => true, () => false), await tomas.page.locator('.west').innerText().catch(() => ''));
  await tomas.shot('3-chat');
  await tomas.page.locator(':is(.west, .ask-body) > .side').getByText('2 suggestions wait').click();
  ok('anybody in the place goes through it from there', await poll(async () => /1 of 2/.test((await round(tomas)).head), 8000), await round(tomas));
  await tomas.page.waitForTimeout(1200);
  await tomas.shot('4-later');
  for (let i = 0; i < 2; i++) { const now = await round(tomas); await press(tomas, now.say, 'skip'); await poll(async () => { const r = await round(tomas); return !r.on || r.say !== now.say; }, 8000); }
  ok('then nothing waits any more', await poll(async () => !/suggestions? waits?/.test(await tomas.page.locator(':is(.west, .ask-body) > .side').innerText()), 15000), await tomas.page.locator(':is(.west, .ask-body) > .side').innerText());
  const people = [mira, yuki, tomas];
  ok('no mistakes on the pages', people.every((p) => !p.errors.length), people.map((p) => p.errors));
  await tomas.browser.close();
  await c.close();
}

if (does('phone')) {
  const c = await call('phone', 'phone', { view: [390, 844], phone: true, scheme: 'light' });
  const { mira, yuki } = c;
  await c.quiet();
  for (const p of [mira, yuki]) await p.page.evaluate(() => window.browser.look.choose('glow-light'));
  await mira.page.evaluate(() => { const { world, plane } = window.browser; world.setTree(plane.current, true); plane.sync(); });
  await mira.page.locator('.call [data-do=find-key]').click();
  await saying(yuki, 'Interpret is on');
  await c.talk(['yuki', 'The cherry is ours. The path to the gate should be lit.'], ['mira', 'There should be a hut in the willow, and a bell at the gate.'], ['mira', 'Saturdays could begin with coffee. And the neighbours should know our names.']);
  ok('on a map that is a tree they stand there too', await poll(async () => (await cards(mira)).length === 3, COMES), await cards(mira));
  await mira.settle(600);
  await mira.shot('tree');
  const pill = () => yuki.page.evaluate(() => { const g = document.querySelector('.maybe-group'); const r = g.getBoundingClientRect(); return { on: !g.hidden, text: g.innerText.replace(/\s+/g, ' '), cards: g.querySelectorAll('.maybe-card').length, box: [r.x, r.y, r.right, r.bottom].map(Math.round), wide: document.documentElement.scrollWidth, loose: [...document.querySelectorAll('.maybes > .maybe-card')].filter((e) => e.getClientRects().length).length }; });
  ok('on a phone one line at the top says how many', await poll(async () => (await pill()).on, 10000) && /^Suggested 5$/.test((await pill()).text) && !(await pill()).loose, await pill());
  ok('and each has its dashed place on the map there', await poll(() => yuki.page.evaluate(() => [...document.querySelectorAll('.maybe-ghost')].filter((e) => e.style.visibility !== 'hidden').length === 3), 4000));
  await yuki.shot('shut');
  await yuki.page.locator('.maybe-title').click();
  const open = await pill();
  ok('a press opens them: three, and how many more', open.cards === 3 && /2 more wait/.test(open.text) && open.box[0] >= 0 && open.box[2] <= 390 && open.box[3] <= 844 && open.wide <= 390, open);
  await yuki.shot('open');
  await yuki.page.locator('.maybe-rest').click();
  ok('the round is a sheet at the bottom', await poll(() => yuki.page.evaluate(() => { const r = document.querySelector('.maybe-round').getBoundingClientRect(); return r.width === innerWidth && Math.abs(r.bottom - innerHeight) < 2; }), 5000), await yuki.page.evaluate(() => JSON.stringify(document.querySelector('.maybe-round').getBoundingClientRect())));
  await yuki.settle(900);
  await yuki.shot('round');
  await yuki.page.locator('.maybe-round .x').click();
  await yuki.page.locator('.viewswitch [data-way=list]').click().catch(() => yuki.page.evaluate(() => window.browser.mode('list')));
  await yuki.settle(400);
  await yuki.shot('list');
  ok('in the list on a phone it is there too', (await pill()).on, await pill());
  ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
  await c.close();
}
end();
