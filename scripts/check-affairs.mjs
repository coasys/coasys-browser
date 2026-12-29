/**
 * A goal and what it requires, as We writes it: a tree on the map, with how each of them stands. The words and the colours are those of the
 * space. The place in the page is a team's week plan (`affairs.mjs`); with AD4M_WORLD (`people-world.mjs`, then `world-affairs.mjs`) the
 * same is done by two people at two nodes.
 *
 *   PORT=… [AD4M_WORLD=…] [PART=…] node scripts/check-affairs.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { place, STATES } from './affairs.mjs';
import { counter, launch, person, poll, sourceOf } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const open = async (more = {}, [width, height] = [1440, 900]) => person(await browser.newContext({ viewport: { width, height }, permissions: ['camera', 'microphone'] }), { one: true, shut: true, strip: true, shots: process.argv[2], ...more });
const map = (p) => p.page.evaluate(() => {
  const { world, plane } = window.browser;
  const m = world.map(plane.current);
  if (!m) return null;
  const B = m.marks.length;
  return { at: plane.current, n: m.things.length, guess: m.guess, names: m.things.map((t) => t.name), by: [...m.by], tops: m.tops, state: m.things.map((t) => world.standing(t.id)?.say ?? ''), sums: m.things.map((_, i) => Object.fromEntries(m.marks.flatMap((k, b) => (m.sums[i * B + b] ? [[k.value ?? k.word, m.sums[i * B + b]]] : [])))), worked: [...m.worked], also: m.named.filter((x) => x.also).length };
});
const legend = (p) => p.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.map-legend .row')].map((r) => [r.querySelector('span').textContent, Number(r.querySelector('b').textContent)])));
const strip = (p) => p.page.evaluate(() => { const e = document.querySelector('.map-strip'); const r = e.getBoundingClientRect(); return e.hidden ? null : { words: [...e.querySelectorAll('[data-say]')].map((b) => b.getAttribute('aria-label') ?? b.textContent), on: e.querySelector('[aria-checked=true]')?.dataset.say, box: [r.x, r.y, r.right, r.bottom].map(Math.round) }; });
const pick = (p, name) => p.page.evaluate((n) => { const { world, plane, map } = window.browser; const m = world.map(plane.current); const it = m.things.find((t) => t.name === n); map.show(it.id); return it.id; }, name).then(async (id) => { await p.settle(500); await p.page.evaluate((i) => window.browser.map.choose(i), id); await p.settle(600); return id; });
const press = async (p, word) => { await p.page.locator(`.map-strip [data-say="${word}"]`).click(); await p.page.waitForTimeout(80); };
/** What the list says of these: only the rows in the window are drawn, so it is gone through. */
const list = async (p, names) => {
  await p.page.locator('.viewswitch [data-way=list]').click();
  await p.settle(300);
  // A tree is folded at first.
  for (const e of await p.page.locator('.list-row[aria-expanded=false] .arrow').all()) await e.click();
  const out = {};
  await poll(async () => {
    Object.assign(out, await p.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.list-row[data-id]')].map((r) => [r.querySelector('.name b').textContent, r.querySelector('.state')?.textContent ?? '']))));
    if (names.every((n) => out[n])) return true;
    return void (await p.page.evaluate(() => { const l = document.querySelector('.listing'); l.scrollTop = l.scrollTop + l.clientHeight * 0.7 >= l.scrollHeight - l.clientHeight + 200 ? 0 : l.scrollTop + l.clientHeight * 0.7; }));
  }, 5000);
  await p.shot('list');
  await p.page.locator('.viewswitch [data-way=map]').click();
  await p.settle(400);
  return Object.fromEntries(names.map((n) => [n, out[n]]));
};

// ---- in the page ----
/** Parts that need nothing of each other can run at the same time: PART=dark, light, phone or nodes. */
const does = (part) => !process.env.PART || process.env.PART === part;
for (const look of ['dark', 'light'].filter(does)) {
  const p = await open({ name: `page-${look}-` });
  await p.page.evaluate(([t, l]) => { window.browser.look.choose(`glow-${l}`); window.browser.world.hold('plan', t); }, [place('plan', { notes: [['Ask those who use a screen reader', 'soa12']] }), look]);
  await p.go('plan|');
  await p.settle(600);
  const m = await map(p);
  const goal = 0;
  ok(`${look}: a goal with ${STATES.length - 1} below it is a tree: whoever requires is above`, m.n === STATES.length + 1 && m.names[goal] === STATES[0].title && m.by[goal] === -1 && m.by.filter((b) => b === goal).length === 8 && m.guess === undefined, [m.n, m.guess, m.by]);
  ok(`${look}: a note hangs at the state it is about`, m.names[m.by[m.names.indexOf('Ask those who use a screen reader')]] === STATES[12].title, m.by);
  const leaves = STATES.filter((s) => !s.needs.length);
  const n = (c) => leaves.filter((s) => s.status === c).length;
  const want = `${n('green')} green, ${n('yellow')} yellow, ${n('red')} red`;
  ok(`${look}: the goal says how those at the ends stand, and work that goes on is not counted: ${want}`, m.state[goal] === want, m.state[goal]);
  const said = await legend(p);
  ok(`${look}: the legend has the words of the space, and as many`, said['green, it is true'] === n('green') && said['yellow, about a day of work'] === n('yellow') && said['red, not true yet'] === n('red') && said['purple, it goes on'] === n('purple'), said);
  await p.shot('round');
  // One press.
  await pick(p, 'The tree has lines');
  const s = await strip(p);
  ok(`${look}: beside a chosen one are its colours, and the one it has`, s?.words.length === 4 && s.on === 'green', s);
  await p.shot('strip');
  await press(p, 'red');
  await poll(async () => (await strip(p))?.on === 'red');
  const after = await map(p);
  ok(`${look}: one press says it, and the goal follows`, after.state[after.names.indexOf('The tree has lines')] === 'red, not true yet' && after.state[goal] === `${n('green') - 1} green, ${n('yellow')} yellow, ${n('red') + 1} red`, [after.state[goal], await strip(p)]);
  // One that has something below it.
  await pick(p, 'Writing a tree needs no mouse');
  ok(`${look}: what has others below it is not asked`, !(await strip(p)), await strip(p));
  await pick(p, 'Tab goes one deeper');
  await press(p, 'yellow');
  await poll(async () => (await strip(p))?.on === 'yellow');
  await pick(p, 'Enter opens the next line');
  await press(p, 'green');
  await pick(p, 'Tab goes one deeper');
  await press(p, 'green');
  await poll(async () => (await strip(p))?.on === 'green');
  await pick(p, 'Writing a tree needs no mouse');
  const all = await strip(p);
  const never = await map(p);
  ok(`${look}: all below it are green: it is not green by itself, a person is asked`, all?.words.join() === 'green, it is true?' && never.state[never.names.indexOf('Writing a tree needs no mouse')] === '2 green', [all, never.state]);
  await p.shot('asked');
  const rows = await list(p, [STATES[0].title, 'The tree has lines']);
  ok(`${look}: the list says the same as the map`, rows[STATES[0].title] === (await map(p)).state[goal] && rows['The tree has lines'] === 'red, not true yet', rows);
  ok(`${look}: no errors`, !p.errors.length, p.errors);
  await p.page.context().close();
}
if (does('phone')) {
  const p = await open({ name: 'phone-' }, [390, 844]);
  await p.page.evaluate((t) => window.browser.world.hold('plan', t), place('plan'));
  await p.go('plan|');
  await p.settle(600);
  await p.shot('round');
  await p.page.evaluate(() => { const { map } = window.browser; map.show('plan|soa7'); });
  await p.settle(600);
  await p.page.evaluate(() => window.browser.map.choose('plan|soa7'));
  await p.settle(500);
  await p.shot('strip');
  const s = await strip(p);
  ok('on a phone the strip is in the window', s && s.box[0] >= 0 && s.box[2] <= 390 && s.box[1] > 60 && s.box[3] <= 844, s);
  await p.page.context().close();
}

// ---- two people at two nodes ----
if (process.env.AD4M_WORLD && does('nodes')) {
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const [mira, yuki] = [await open({ ...world.mira, name: 'mira-' }), await open({ ...world.yuki, name: 'yuki-' })];
  const at = (n, what) => `${sourceOf(world[n], n === 'mira' ? world[what].uuid : world[what].yuki)}|`;
  const both = [[mira, 'mira'], [yuki, 'yuki']];
  for (const [p, n] of both) { await p.go(at(n, 'affairs')); await poll(async () => (await map(p))?.n === 4, 20000); await p.settle(500); }
  for (const [p, n] of both) { const m = await map(p); const goal = m.names.indexOf('A small team plans its week in the browser'); ok(`${n}: on a real node what We wrote is a tree`, m.n === 4 && !m.guess && m.by.filter((b) => b === goal).length === 3 && m.by[goal] === -1, m); ok(`${n}: with how it stands, and one that says nothing yet`, m.state[goal] === '1 yellow, 1 red, 1 status not set', m.state); }
  await mira.shot('affairs');
  await pick(mira, 'Loose notes wait at the edge');
  const t = Date.now();
  await press(mira, 'green');
  const came = await poll(async () => (await map(yuki)).state[(await map(yuki)).names.indexOf('Loose notes wait at the edge')] === 'green, it is true', 10000);
  console.log(`     at the other one after ${Date.now() - t} ms`);
  ok('one press, and the other person has the colour, the goal and the legend', came && (await poll(async () => (await legend(yuki))['green, it is true'] === 1)) && (await map(yuki)).state.includes('1 green, 1 yellow, 1 red'), [await legend(yuki), (await map(yuki)).state]);
  const rows = await list(yuki, ['Loose notes wait at the edge', 'A small team plans its week in the browser']);
  ok('and the list says it too', rows['Loose notes wait at the edge'] === 'green, it is true' && rows['A small team plans its week in the browser'] === '1 green, 1 yellow, 1 red', rows);
  await yuki.shot('affairs');

  // A flow: the step comes with the records of a list, on both nodes.
  for (const [p, n] of both) { await p.go(at(n, 'steps')); await poll(async () => (await map(p))?.n === 3, 20000); await p.settle(500); }
  const first = await map(yuki);
  ok('a thing nobody has moved stands where its flow begins', first.state.filter((s) => s === 'unclear').length === 2 && first.state.includes('2 unclear'), first.state);
  await pick(mira, 'The tree has lines');
  const steps = await strip(mira);
  ok('beside it is its next step', steps?.words.join() === 'it is small', steps);
  await mira.shot('steps');
  const t1 = Date.now();
  await press(mira, 'Truth.it is small');
  const moved = async (p) => (await map(p)).state.includes('small');
  ok('one press takes it, and the map shows the step', await poll(() => moved(mira), 10000), (await map(mira)).state);
  ok('for the other person too', await poll(() => moved(yuki), 15000), (await map(yuki)).state);
  console.log(`     a step at the other one after ${Date.now() - t1} ms`);
  // The legend is drawn with the next picture.
  await poll(async () => (await legend(yuki)).small === 1, 2000);
  const [ls, stepsRows] = [await legend(yuki), await list(yuki, ['The tree has lines', 'The map can be read', 'A small team plans its week in the browser'])];
  ok('legend and list say the same', ls.small === 1 && ls.unclear === 1 && stepsRows['The tree has lines'] === 'small' && stepsRows['The map can be read'] === 'unclear' && stepsRows['A small team plans its week in the browser'] === '1 small, 1 unclear', [ls, stepsRows]);
  for (const [p, n] of both) ok(`${n}: no errors`, !p.errors.length, p.errors);
}
await browser.close();
end();
