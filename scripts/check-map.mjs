/**
 * A level as a map: all of it round what it hangs on, by the camera alone from the whole to a card, and through a body into the level
 * inside it. With 650 and with 5000 things at 60 pictures a second, by the clock of the page. The data is a garden: no kind is known to
 * the code.
 *
 *   PORT=… node scripts/check-map.mjs [folder for pictures]
 */
import { counter, launch, misread, openKey, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const flow = (name, of) => `    FLOW\n      NAME "${name}"\n      FOR ${of}\n      STATE ( NAME bare )\n      STATE ( NAME sown )\n      STATE ( NAME "coming up" )\n      STATE ( NAME ripe )\n      TRANSITION ( NAME sow, FROM bare, TO sown )\n      TRANSITION ( NAME water, FROM sown, TO "coming up" )\n      TRANSITION ( NAME harvest, FROM "coming up", TO ripe, NEEDS 2 )\n`;
const kind = (name, field, of, hue) => `    SHAPE\n      NAME ${name}\n      LABEL "${name.toLowerCase()}"\n      COLOUR ${hue}\n      ARRANGE ( MODE tree, FOLLOW ( REL ${name}.${field}, DEPTH 1 ) )\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n      RELATION ( NAME ${field}, SHAPE ${of} )\n`;
const STATES = ['bare', 'sown', 'coming up', 'ripe'];
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('\n');
const at = (i) => `2026-01-${String(1 + (i % 28)).padStart(2, '0')}T${String(Math.floor(i / 28) % 24).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`;
/** `plants` in beds, beds in gardens, and some gardens in gardens. */
const plots = (name, plants, more = '') => {
  const [gardens, beds] = [9, Math.round(plants / 11)];
  const run = (i, n = '') => `RUN ( FLOW ${n || 'Growing'}, STATE "${STATES[(i * 7) % 4]}"${(i * 7) % 4 === 2 && i % 3 === 0 ? ', VOTE ( TO ripe, BY did:x:a )' : ''} )`;
  return `NEIGHBOURHOOD ${name}
  NAME "Plots"
  ADDRESS "neighbourhood://${name}"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place )
${kind('Garden', 'lies_in', 'Garden', 150)}${kind('Bed', 'plot', 'Garden', 45)}${kind('Plant', 'grows_in', 'Bed', 296)}${flow('Growing', 'Plant')}${flow('Making', 'Garden')}  GROUP
    OF Garden
${many(gardens, (i) => `    RECORD g${i} ( title "The garden of number ${i}"${i > 6 ? ', lies_in <g1>' : ''}, AT ${at(i)}, ${run(i + 2, 'Making')} )`)}
  GROUP
    OF Bed
${many(beds, (i) => `    RECORD b${i} ( title "Bed ${i} with old roses", plot <g${i % 7 ? (i * i + i) % gardens : 1}>, AT ${at(i)} )`)}
  GROUP
    OF Plant
${many(plants, (i) => `    RECORD p${i} ( title "Plant ${i}, a climbing one", grows_in <b${(i * 31) % beds}>, AT ${at(i)}, ${run(i)} )`)}
${more}`;
};
const COUNT = `(() => { const d = []; let last = 0, on = true; const f = (t) => { if (last) d.push(t - last); last = t; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); window.stopCount = () => { on = false; d.shift(); const s = [...d].sort((a, b) => a - b); return { n: s.length, mid: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], max: s.at(-1), late: s.filter((x) => x > 20).length }; }; })()`;
for (const [name, plants, width, height] of [['some', 600, 1440, 900], ['small', 600, 1280, 720], ['lots', 4550, 1440, 900]].filter(([n]) => !process.env.ONLY || process.env.ONLY.split(',').includes(n))) {
  const p = await person(await browser.newContext({ viewport: { width, height } }), { shots: process.argv[2], name: `${name}-`, shut: true });
  const { page } = p;
  const L = `${name}|Garden`;
  await page.evaluate(([n, t]) => window.browser.world.hold(n, t), [name, plots(name, plants)]);
  await p.go(`${name}|`, L);
  const count = await page.evaluate((L) => { const { world, plane } = window.browser; const t = performance.now(); plane.ease(() => world.setArrange(L, { MODE: 'map' })); return { ms: Math.round(performance.now() - t) }; }, L);
  await p.settle(700);
  const see = () => page.evaluate((L) => { const { world, plane } = window.browser; const m = world.map(L); return m && { n: m.things.length, x: [...m.x], y: [...m.y], r: [...m.r], ids: m.things.map((t) => t.id), below: [...m.below], seen: plane.seen(plane.currentPath), span: plane.span, middle: m.middle, frames: document.querySelectorAll('.frame.near').length, cards: document.querySelectorAll('.map-near button').length }; }, L);
  const m = await see();
  const all = plants + Math.round(plants / 11) + 9;
  ok(`${name}: everything is on the map, ${all} things, and none of them is a piece of the page from far (${count.ms} ms)`, m?.n === all && m.frames === 0 && m.cards < 12, [m?.n, m?.frames, m?.cards]);
  await p.shot('whole');
  let on = 0;
  let out = 0;
  const f = await page.evaluate(() => { const { field } = window.browser.world; return [field.w, field.h]; });
  const cell = new Map();
  const size = (i) => m.r[i];
  const big = Math.max(...m.r);
  m.x.forEach((x, i) => { const [a, b] = [Math.floor(x / big / 2), Math.floor(m.y[i] / big / 2)]; for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) for (const j of cell.get(`${u} ${v}`) ?? []) if (Math.hypot(x - m.x[j], m.y[i] - m.y[j]) < size(i) + size(j) - 1e-9) on++; const k = `${a} ${b}`; cell.set(k, [...(cell.get(k) ?? []), i]); if (Math.abs(x) > f[0] / 2 || Math.abs(m.y[i]) > f[1] / 2) out++; });
  ok(`${name}: none lies on another one, and all are in the free part of the window`, !on && !out, [on, out]);

  // ---- near, by the wheel, at the pace of the screen ----
  const plant = `${name}|p7`;
  // Where a thing is on the screen, on the map one is at: the middle of all that hangs on it.
  const seen = (id) => page.evaluate((id) => { const { world, plane } = window.browser; const m = world.map(plane.current); const i = m?.at.get(id); if (i === undefined) return null; const s = plane.seen(plane.currentPath); const S = plane.span * s.k; const e = m.below[i] ? [m.cx[i], m.cy[i]] : [m.x[i], m.y[i]]; return [s.x + e[0] * S, s.y + e[1] * S]; }, id);
  const wheel = async (id, until, d = -120, rest = 0) => { let k = 0; for (; k < 90 && !(await until()); k++) { const q = id ? await seen(id) : [width / 2, height / 2]; if (!q) break; await page.mouse.move(Math.max(10, Math.min(width - 10, q[0])), Math.max(70, Math.min(height - 10, q[1]))); await page.mouse.wheel(0, d); await page.waitForTimeout(40); if (k % 5 === 4) await p.settle(rest || 200); } await p.settle(600); return k; };
  const isCard = (id) => page.evaluate((id) => { const e = document.querySelector(`.map-near [data-id="${id}"]`); return Boolean(e && !e.style.opacity); }, id);
  await page.evaluate(COUNT);
  const turns = await wheel(plant, () => isCard(plant));
  const inn = await page.evaluate(() => window.stopCount());
  const card = await page.evaluate((id) => { const e = document.querySelector(`.map-near [data-id="${id}"]`); const r = e?.getBoundingClientRect(); return e && { text: e.innerText.replace(/\s+/g, ' '), w: Math.round(r.width), size: parseFloat(getComputedStyle(e.querySelector('b')).fontSize) }; }, plant);
  ok(`${name}: near by a point is a card that can be read (${turns} turns of the wheel)`, card && /Plant 7/.test(card.text) && card.size >= 11, [card, await p.at()]);
  await p.shot('cards');
  const read = await misread(page);
  ok(`${name}: no word of a name is cut in its middle, and each drawn name is nearest to its own point`, !read.cut.length && !read.strange.length, read);
  await page.evaluate(COUNT);
  await wheel('', async () => (await p.at()) === L && (await page.evaluate(() => window.browser.plane.seen(window.browser.plane.currentPath).k)) < 1.2, 120);
  const back = await page.evaluate(() => window.stopCount());
  const took = await page.evaluate(() => { const t = [...window.browser.map.took].sort((a, b) => a - b); return { mid: +t[t.length >> 1].toFixed(1), p95: +t[Math.floor(t.length * 0.95)].toFixed(1), max: +t.at(-1).toFixed(1) }; });
  ok(`${name}: going near and back at 60 pictures a second`, [inn, back].every((c) => c.n > 60 && c.mid < 17.5 && c.p95 < 18 && c.late <= c.n * 0.02), { inn, back, took });
  console.log(`     ${JSON.stringify({ inn, back, took })}`);
  const mid = await page.evaluate(([L]) => { const { world, plane } = window.browser; const m = world.map(L); const s = plane.seen(plane.currentPath); return { k: +s.k.toFixed(2), off: Math.round(Math.hypot(s.x - innerWidth / 2, s.y - (innerHeight + 60) / 2)), level: plane.current }; }, [L]);
  ok(`${name}: and it ends with all of it in the middle, from wherever one was`, mid.level === L && mid.off < 90, mid);

  // ---- by the keys, and what is said ----
  await page.keyboard.press('ArrowDown');
  await p.settle(500);
  const said = [];
  for (const k of ['ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowUp']) { await page.keyboard.press(k); await p.settle(400); said.push(await page.locator('.map-told').textContent()); }
  ok(`${name}: the arrows go beside it, to what hangs on it, and back, and each is said`, said.every((s) => /, \d+ of \d+$/.test(s)) && new Set(said).size === 3 && said[1] === said[3] && /^garden/.test(said[0]) && /^plant/.test(said[2]) && /^bed/.test(said[3]), said);
  const chosen = await page.evaluate(() => window.browser.plane.chosen);
  ok(`${name}: the panel says what is chosen, and the camera stays there`, (await page.locator('.inspector').isVisible()) && (await page.evaluate(() => window.browser.plane.seen(window.browser.plane.currentPath).k)) > 1.5, chosen);
  await p.shot('keys');

  // ---- in, and out ----
  await page.keyboard.press('Enter');
  await page.waitForTimeout(330);
  await p.shot('crossing');
  await p.settle(700);
  const inside = () => page.evaluate((id) => { const { world, plane } = window.browser; const m = world.map(plane.current); const t = document.querySelector('.map-near [data-title]')?.getBoundingClientRect(); return { at: plane.current, n: m?.things.length, first: m?.things[0].id, title: t && [Math.round(t.x + t.width / 2 - innerWidth / 2), Math.round(t.y + t.height / 2 - innerHeight / 2)], up: document.querySelector('.map-doors .up')?.textContent, ways: document.querySelectorAll('.map-doors .way').length, below: world.map(plane.currentPath.find((x) => x.endsWith('|Garden')))?.below[world.map(plane.currentPath.find((x) => x.endsWith('|Garden')))?.at.get(plane.current)] }; });
  const one = await inside();
  ok(`${name}: Enter goes into it, and in there is a map of what hangs on it, with the thing itself in the middle`, one.at === chosen && one.first === chosen && one.n === one.below + 1 && one.title && Math.abs(one.title[0]) < 90 && Math.abs(one.title[1]) < 90, one);
  ok(`${name}: the way out says where it leads`, /^out to /i.test(one.up ?? ''), one.up);
  await p.shot('inside');
  // On the way nothing of the plane is in the picture: no card of the one that one was in.
  const shows = page.evaluate(() => new Promise((done) => { let most = 0; let n = 0; const f = () => { const { plane } = window.browser; if (plane.moving) { n++; for (const e of document.querySelectorAll('.plane > .frame.current > :is(.disc, .cap)')) { const r = e.getBoundingClientRect(); if (r.width > 100) most = Math.max(most, Number(getComputedStyle(e).opacity)); } } if (n > 3 && !plane.moving) done({ most, n }); else requestAnimationFrame(f); }; f(); }));
  await page.keyboard.press('Escape');
  const flash = await shows;
  await p.settle(700);
  ok(`${name}: on the way out there is the map alone, and no empty card`, flash.n > 10 && flash.most < 0.05, flash);
  const now = await see();
  ok(`${name}: and Esc out again: everything stands where it stood`, (await p.at()) === L && now.x.every((x, i) => Math.abs(x - m.x[i]) < 1e-9), await p.at());

  // ---- by the wheel: into the circle round a garden, in there into one round a bed, and by a plant into what is in it ----
  const g = `${name}|g1`;
  await page.evaluate(COUNT);
  const steps = await wheel(g, async () => (await p.at()) === g);
  const cross = await page.evaluate(() => window.stopCount());
  ok(`${name}: the wheel goes in too, when all that hangs on it fills the window, at 60 pictures a second`, (await p.at()) === g && cross.mid < 17.5 && cross.p95 < 18 && cross.late <= Math.max(3, cross.n * 0.02), [steps, await p.at(), cross]);
  console.log(`     crossing: ${JSON.stringify(cross)}`);
  // Somebody who does not stop turning gets in all the same, and one level at a time.
  await page.keyboard.press('Escape');
  await p.settle(700);
  const q0 = await seen(g);
  await page.mouse.move(q0[0], q0[1]);
  const levels = new Set();
  for (let i = 0; i < 26; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(30); levels.add(await p.at()); }
  await p.settle(700);
  const went = await inside();
  ok(`${name}: who does not stop turning the wheel is in it too, one level at a time, and not in the middle of nothing`, went.at === g && went.n === went.below + 1 && levels.size === 2 && (await page.evaluate(() => { const { plane } = window.browser; return plane.seen(plane.currentPath).k; })) < 6, [went, [...levels]]);
  for (let i = 0; i < 26; i++) { await page.mouse.move(width / 2, height / 2); await page.mouse.wheel(0, 120); await page.waitForTimeout(30); if ((await p.at()) === L) break; }
  await p.settle(700);
  ok(`${name}: and out in the same way`, (await p.at()) === L, await p.at());
  await wheel(g, async () => (await p.at()) === g);
  const bed = await page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return m.things[m.kids[0].find((k) => m.below[k])].id; });
  await wheel(bed, async () => (await p.at()) === bed);
  const two = await inside();
  ok(`${name}: and deeper: a bed in a garden is a map again`, two.at === bed && two.first === bed && two.n === two.below + 1, two);
  await p.shot('deeper');
  const cards = await page.evaluate(() => [...document.querySelectorAll('.map-near .map-card')].map((e) => { const b = e.querySelector('b'); const r = b.getBoundingClientRect(); const o = e.getBoundingClientRect(); const cover = [...document.querySelectorAll('.rail, .map-side, .viewswitch, .tools, .dock')].map((x) => x.getBoundingClientRect()).filter((x) => x.width); return { cut: r.bottom > o.bottom + 1 || r.y < o.y - 1, whole: b.scrollHeight <= b.clientHeight + 1, under: cover.some((c) => o.x < c.right && o.right > c.x && o.y < c.bottom && o.bottom > c.y) }; }));
  ok(`${name}: its plants are cards with their whole titles, and none lies under anything`, cards.length > 3 && cards.every((c) => !c.cut && c.whole && !c.under), cards);
  const leaf = await page.evaluate(() => { const m = window.browser.world.map(window.browser.plane.current); return m.things[m.kids[0][0]].id; });
  await page.locator(`.map-near [data-id="${leaf}"]`).dblclick();
  await p.settle(800);
  ok(`${name}: a thing with nothing on it opens as it always did`, (await p.at()) === leaf && (await page.evaluate(() => document.querySelectorAll('.frame.near').length)) > 0 && (await page.locator('.map-near').isHidden()), await p.at());
  // The first press opens the panel, and the map makes room for it: a hand is slower than that.
  await page.keyboard.press('Escape');
  await p.settle(700);
  await page.keyboard.press('Escape');
  await p.settle(700);
  await wheel(bed, async () => (await p.at()) === bed);
  const q1 = await page.evaluate((id) => { const r = document.querySelector(`.map-near [data-id="${id}"]`)?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; }, leaf);
  if (q1) { await page.mouse.click(...q1); await page.waitForTimeout(220); await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 }); }
  await p.settle(800);
  ok(`${name}: and by a slow double press too`, (await p.at()) === leaf, [q1, await p.at()]);
  for (const to of [bed, g, L]) { await page.keyboard.press('Escape'); await p.settle(700); ok(`${name}: Esc is back at ${to.split('|')[1]}`, (await p.at()) === to, await p.at()); }

  // ---- what the colours say ----
  const words = () => page.evaluate(() => [...document.querySelectorAll('.map-legend .row span')].map((e) => e.textContent));
  const shared = await words();
  await openKey(page);
  await page.locator('.map-legend .own button', { hasText: 'Growing' }).first().click();
  await page.waitForTimeout(150);
  const own = await words();
  ok(`${name}: the legend says the words every flow shares, and those of one when it is pressed`, ['not begun', 'on the way', 'waits for a yes', 'complete', 'no flow'].every((w) => shared.includes(w)) && ['bare', 'sown', 'coming up', 'ripe'].every((w) => own.includes(w)), [shared, own]);
  await openKey(page);
  await page.locator('.map-legend .own button', { hasText: 'flows' }).click();
  await page.keyboard.press('Escape');
  await p.go(`${name}|`, L);
  await page.evaluate(([L, k]) => { const { world } = window.browser; const b = world.board(L); b.set({ ...b.sift, text: k }); }, [L, 'number 3']);
  await page.waitForTimeout(200);
  const left = await page.evaluate((L) => { const o = window.browser.world.siftedOut(L); return o && [...o].filter((x) => !x).length; }, L);
  ok(`${name}: what is filtered fades, and nothing moves`, left === 1, left);
  ok(`${name}: the outline is a tree for whoever does not see it`, (await page.evaluate(() => /outline/i.test(document.querySelector('.map-near').getAttribute('aria-label')))) && (await page.evaluate(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'o', bubbles: true })); return Boolean(document.querySelector('.outline [role=tree]')); })));
  ok(`${name}: no errors`, !p.errors.length, p.errors);
  await page.context().close();
}
await browser.close();
end();
