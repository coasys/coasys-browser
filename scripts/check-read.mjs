/**
 * The map can be read: about forty states in four levels, round and as a tree. Each has its name at the size where one looks at it, no name
 * lies on another one, the tree has a card for each and a line to it, and none lies on another. A new note or a call moves nothing. With
 * 650 and 5000 of them at 60 pictures a second.
 *
 *   PORT=… [PART=dark|light|phone|still|some|lots] node scripts/check-read.mjs [folder for pictures]
 */
import { many, place, STATES } from './affairs.mjs';
import { counter, launch, person, poll } from './lib.mjs';
const { ok, end } = counter();
const does = (part) => !process.env.PART || process.env.PART === part;
const browser = await launch();
const open = async (name, look, [width, height], text) => {
  const p = await person(await browser.newContext({ viewport: { width, height } }), { one: true, shut: true, strip: true, shots: process.argv[2], name: `${name}-` });
  await p.page.evaluate(([t, l]) => { window.browser.look.choose(`glow-${l}`); window.browser.world.hold('plan', t); }, [text, look]);
  await p.go('plan|');
  await p.settle(700);
  return p;
};
const way = async (p, word) => { await p.page.locator('.map-legend .place button', { hasText: word }).click(); await p.page.waitForTimeout(800); await p.settle(400); };
/** What is in the window: of each thing whether it can be read, and what lies on what. */
const see = (p) => p.page.evaluate(() => {
  const { world, plane, map } = window.browser;
  const m = world.map(plane.current);
  const s = plane.seen(plane.currentPath);
  const S = plane.span * s.k;
  const cards = new Map([...document.querySelectorAll('.map-near [data-id]')].map((e) => { const r = e.getBoundingClientRect(); const b = e.querySelector('b'); return [e.dataset.id, { box: [r.x, r.y, r.right, r.bottom], whole: b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1, size: parseFloat(getComputedStyle(b).fontSize), orb: e.classList.contains('map-orb') }]; }));
  const top = document.querySelector('.stage').getBoundingClientRect().top;
  const names = new Map([...map.said].map(([id, b]) => [id, [b[0], b[1] + top, b[2], b[3] + top]]));
  const over = (a, b) => a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1;
  const word = (id) => m.things[m.at.get(id)].name;
  const all = [...[...cards].filter(([, c]) => !c.orb).map(([id, c]) => [`card ${word(id)}`, c.box]), ...[...names].map(([id, b]) => [`name ${word(id)}`, b])];
  // Boxes that are drawn and are no cards: a name does not lie on one of these either.
  const drawn = m.box ? m.things.flatMap((x, i) => (m.box.w[i] && !cards.has(x.id) ? [[`box ${x.name}`, [s.x + (m.x[i] - m.box.w[i] / 2) * S, top + s.y + (m.y[i] - m.box.h[i] / 2) * S, s.x + (m.x[i] + m.box.w[i] / 2) * S, top + s.y + (m.y[i] + m.box.h[i] / 2) * S]]] : [])) : [];
  const on = all.flatMap(([a, x], i) => all.slice(i + 1).filter(([, y]) => over(x, y)).map(([b]) => `${a} on ${b}`)).concat([...names].flatMap(([id, x]) => drawn.filter(([, y]) => over(x, y)).map(([b]) => `name ${word(id)} on ${b}`)));
  const [l, t, r, b] = [0, 70, innerWidth, innerHeight];
  const inside = m.things.filter((_, i) => { const [x, y] = [s.x + m.x[i] * S, s.y + m.y[i] * S]; return x > l && x < r && y > t && y < b; });
  return { n: m.things.length, k: s.k, tree: Boolean(m.box), on, inside: inside.map((x) => x.name), goals: inside.filter((x) => m.below[m.at.get(x.id)]).map((x) => x.name), unread: inside.filter((x) => (!m.box || !m.slip?.[m.at.get(x.id)]) && !names.has(x.id) && !(cards.get(x.id) && cards.get(x.id).size >= 9)).map((x) => x.name), cut: [...cards].filter(([, c]) => !c.whole).map(([id]) => word(id)), size: Math.min(99, ...[...cards.values()].map((c) => c.size)), cards: cards.size };
});
const goto = async (p, i) => { await p.page.evaluate((id) => window.browser.map.show(id), `plan|soa${i}`); await p.settle(500); };

for (const [name, look, size] of [['dark', 'dark', [1440, 900]], ['light', 'light', [1440, 900]], ['phone', 'dark', [390, 844]]].filter(([n]) => does(n))) {
  const p = await open(name, look, size, place('plan', { notes: [['Ask those who use a screen reader', 'soa12'], ['What about the cat?']] }));
  const round = await see(p);
  ok(`${name}: round, no name lies on another one or on a card`, !round.on.length, round.on);
  const heads = STATES.filter((s) => s.deep === 1).map((s) => s.title);
  ok(`${name}: round, all of what the goal needs have their names, and what is loose waits at the edge`, heads.every((h) => !round.unread.includes(h)) && round.inside.includes('Not placed yet') && !round.unread.includes('Not placed yet'), round.unread);
  if (name !== 'phone') ok(`${name}: round, all that have something below them are read from far, and ${round.inside.length - round.unread.length} of ${round.inside.length} in all`, !round.goals.some((g) => round.unread.includes(g)) && round.unread.length <= round.inside.length * 0.4, round.unread);
  else ok('phone: the goal has its name in it', !round.unread.includes(STATES[0].title), round.unread);
  await p.shot('round');
  // Near to each branch all that is in it is read.
  const lost = [];
  const lies = [];
  for (const [i, s] of STATES.entries()) if (s.needs.length && i) {
    await goto(p, i);
    const at = await see(p);
    const mine = [s.title, ...s.needs.map((n) => STATES[Number(n.slice(3))].title)];
    lost.push(...mine.filter((m) => at.unread.includes(m)));
    lies.push(...at.on);
    if (i === 5 || i === 11) await p.shot(`near-${i}`);
  }
  ok(`${name}: near to a state it and all it needs have their names`, !lost.length, lost);
  ok(`${name}: and there none lies on another one either`, !lies.length, lies);
  await p.go('plan|');
  await way(p, 'Tree');
  const tree = await see(p);
  await p.shot('tree');
  ok(`${name}: the tree has a card for each, and none lies on another one`, tree.tree && !tree.on.length && (name === 'phone' || tree.cards >= STATES.length), [tree.cards, tree.on]);
  if (name === 'phone') { const big = await p.page.evaluate(() => { const { world, plane, map } = window.browser; const m = world.map(plane.current); const S = plane.span * plane.seen(plane.currentPath).k; return m.things.flatMap((_, i) => (m.below[i] && i !== m.heap && (m.by[i] < 0 || m.by[m.by[i]] < 0) ? [m.box.w[i] * S * 12 / 168] : [])); }); ok('phone: what the goal needs can be read from far', big.length === 8 && Math.min(...big) >= 8.5, big); }
  if (name !== 'phone') ok(`${name}: with the whole name of each in it, in letters of ${tree.size.toFixed(1)} pixels`, !tree.unread.length && !tree.cut.length && tree.size >= 9.5, [tree.unread, tree.cut, tree.size]);
  for (const i of [5, 18]) { await goto(p, i); const at = await see(p); ok(`${name}: near to one in the tree it is read, and what is beside it`, !at.on.length && !at.unread.length && at.inside.includes(STATES[i].title) && at.size >= 9.5 && !at.cut.length, [at.on, at.unread, at.cut, at.size]); if (i === 5) await p.shot('tree-near'); }
  ok(`${name}: no errors`, !p.errors.length, p.errors);
  await p.page.context().close();
}

if (does('still')) {
  const p = await open('still', 'dark', [1440, 900], place('plan'));
  const { page } = p;
  const at = () => page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return Object.fromEntries(m.things.map((t, i) => [t.id, [m.x[i], m.y[i], m.r[i]].map((v) => +v.toFixed(6)).join()])); });
  const make = (kind, values) => page.evaluate(([k, v]) => window.browser.send('plan', k, 'create', v), [kind, values]);
  const names = () => page.evaluate(() => window.browser.world.map('plan|').things.map((t) => t.name));
  const seen = () => page.evaluate(() => { const { plane } = window.browser; const s = plane.seen(plane.currentPath); return [s.x, s.y, s.k].map((v) => Math.round(v * 1000)).join(); });
  for (const word of ['Round', 'Tree']) {
    await way(p, word);
    const [was, eye] = [await at(), await seen()];
    const same = async () => { const now = await at(); return Object.keys(was).every((id) => id === 'plan|heap:' || now[id] === was[id]) && (await seen()) === eye; };
    await make('Slip', { text: `A loose one, ${word}` });
    ok(`${word}: a new note comes`, await poll(async () => (await names()).includes(`A loose one, ${word}`)), await names());
    ok(`${word}: and moves nothing`, await same());
    await make('Slip', { text: `At a state, ${word}`, about: 'soa12' });
    ok(`${word}: nor does one at a state`, (await poll(async () => (await names()).includes(`At a state, ${word}`))) && (await same()));
    const n = (await names()).length;
    await make('Meeting', { started: '2026-12-28T20:00:00Z', place: 'ad4m://self' });
    await page.waitForTimeout(400);
    ok(`${word}: a call is no thing on the map`, (await names()).length === n && (await same()), [n, await names()]);
    await p.shot(word);
  }
  // In the heap what waits is a map of its own.
  await page.evaluate(() => window.browser.plane.enter('plan|heap:'));
  await p.settle(700);
  ok('one can go into the heap, and there what waits is read', (await p.at()) === 'plan|heap:' && (await see(p)).inside.includes('A loose one, Tree') && !(await see(p)).unread.length, await see(p));
  await p.shot('heap');
  ok('no errors', !p.errors.length, p.errors);
  await page.context().close();
}

const COUNT = `(() => { const d = []; let last = 0, on = true; const f = (t) => { if (last) d.push(t - last); last = t; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); window.stopCount = () => { on = false; d.shift(); const s = [...d].sort((a, b) => a - b); return { n: s.length, mid: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], max: s.at(-1), late: s.filter((x) => x > 20).length }; }; })()`;
for (const [name, n] of [['some', 650], ['lots', 5000]].filter(([x]) => does(x))) {
  const p = await open(name, 'dark', [1440, 900], place('plan', { states: many(n), notes: Array.from({ length: 5 }, (_, i) => [`Loose ${i}`]) }));
  const { page } = p;
  for (const word of ['Round', 'Tree']) {
    await way(p, word);
    await p.shot(word);
    const far = await see(p);
    await page.evaluate(COUNT);
    const q = await page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); const s = plane.seen(plane.currentPath); const S = plane.span * s.k; const i = m.at.get('plan|m300'); return [s.x + m.x[i] * S, s.y + m.y[i] * S]; });
    await page.mouse.move(Math.max(230, Math.min(1400, q[0])), Math.max(80, Math.min(600, q[1])));
    for (let i = 0; i < 24; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(35); }
    await p.settle(200);
    const near = await see(p);
    await p.shot(`${word}-near`);
    for (let i = 0; i < 24; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(35); }
    await p.settle(200);
    const c = await page.evaluate(() => window.stopCount());
    const took = await page.evaluate(() => { const t = [...window.browser.map.took].sort((a, b) => a - b); return { mid: +t[t.length >> 1].toFixed(1), p95: +t[Math.floor(t.length * 0.95)].toFixed(1) }; });
    ok(`${name}, ${word}: near and back at 60 pictures a second`, c.mid < 17.5 && c.p95 < 18 && c.late <= c.n * 0.02, { c, took });
    console.log(`     ${JSON.stringify({ c, took })}`);
    ok(`${name}, ${word}: no name lies on another one, from far and from near`, !far.on.length && !near.on.length, [far.on.slice(0, 4), near.on.slice(0, 4)]);
    if (word === 'Tree') ok(`${name}: near by all are read`, near.inside.length > 0 && !near.unread.length, [near.inside.length, near.unread.slice(0, 5), near.k]);
    await page.keyboard.press('Escape');
    await p.go('plan|');
  }
  ok(`${name}: no errors`, !p.errors.length, p.errors);
  await page.context().close();
}
await browser.close();
end();
