/**
 * A level with more than fits, as one tree: it begins with those that hang on nothing, things of other kinds hang under what they
 * belong to, everything can be opened where it is, in portions. No card lies on another one and no line of the tree goes behind a
 * card. What was put somewhere by hand stays. The data is a garden: no kind is known to the code.
 *
 *   PORT=… node scripts/check-tree.mjs [folder for pictures]
 */
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const kind = (name, field, of) => `    SHAPE\n      NAME ${name}\n      LABEL "${name.toLowerCase()}"\n      ARRANGE ( MODE tree, FOLLOW ( REL ${name}.${field}, DEPTH 1 ) )\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n      RELATION ( NAME ${field}, SHAPE ${of} )\n`;
const rec = (id, title, up, i) => `    RECORD ${id} ( title "${title}"${up ? `, ${up}` : ''}, AT 2026-01-${String(1 + (i % 28)).padStart(2, '0')}T10:00 )`;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('\n');
const plots = (tops) => `NEIGHBOURHOOD plots${tops}
  NAME "Plots"
  ADDRESS "neighbourhood://plots${tops}"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place )
${kind('Garden', 'lies_in', 'Garden')}${kind('Bed', 'plot', 'Garden')}${kind('Plant', 'grows_in', 'Bed')}  GROUP
    OF Garden
${many(tops, (i) => rec(`g${i}`, `The garden of number ${i}`, '', i))}
  GROUP
    OF Bed
${many(tops * 9, (i) => rec(`b${i}`, `Bed ${i} with old roses`, `plot <g${i < 26 ? 1 : i % tops}>`, i))}
  GROUP
    OF Plant
${many(400, (i) => rec(`p${i}`, `Plant ${i}`, `grows_in <b${i % (tops * 9)}>`, i))}
`;
for (const [width, height] of [[1440, 900], [1280, 720]]) for (const tops of [4, 8]) {
  const name = `${width}x${height}, ${tops} at the top`;
  const p = await person(await browser.newContext({ viewport: { width, height } }), { shots: process.argv[2], name: `${width}-${tops}-`, shut: true });
  const { page } = p;
  const S = `plots${tops}`;
  const L = `${S}|Garden`;
  await page.evaluate(([n, t]) => window.browser.world.hold(n, t), [S, plots(tops)]);
  await p.go(`${S}|`, L);
  const see = () => page.evaluate(([L]) => {
    const { world, plane } = window.browser;
    const box = Object.fromEntries([...document.querySelectorAll('.frame.near > .disc')].map((d) => { const r = d.getBoundingClientRect(); return [d.parentElement.dataset.path.split('|').pop(), { x: r.x, y: r.y, r: r.right, b: r.bottom }]; }));
    const all = Object.entries(box);
    const on = all.flatMap(([a, x], i) => all.slice(i + 1).filter(([, y]) => x.x < y.r - 1 && y.x < x.r - 1 && x.y < y.b - 1 && y.y < x.b - 1).map(([b]) => `${a} on ${b}`));
    const links = Object.fromEntries(world.links(L).map((l) => [l.child, l]));
    const under = [...(world.ways(L) ?? [])].flatMap(([to, way]) => way.slice(1).flatMap((q, n) => Object.values(links).filter((c) => { const [w, h] = [c.d / 2 - 1e-4, (c.d * (c.r ?? 1)) / 2 - 1e-4]; const o = way[n]; return Math.max(o[0], q[0]) > c.x - w && Math.min(o[0], q[0]) < c.x + w && Math.max(o[1], q[1]) > c.y - h && Math.min(o[1], q[1]) < c.y + h; }).map((c) => `${to} behind ${c.child}`)));
    return { n: all.length, on, under, box, out: all.filter(([, r]) => r.x < 0 || r.r > innerWidth || r.y < 60 || r.b > innerHeight).length, drawn: document.querySelectorAll('.strings path, svg path[data-tint]').length };
  }, [L]);
  const swing = async (id) => { await page.evaluate((i) => window.browser.plane.swing(i), `${S}|${id}`); await p.settle(700); };
  const clean = (s) => !s.on.length && !s.under.length && !s.out;
  const first = await see();
  ok(`${name}: it begins with those that hang on nothing`, first.n === tops && clean(first), first);
  await swing('g1');
  const one = await see();
  ok(`${name}: opened, things of another kind stand there, and nobody of the first row moved`, one.n === tops + 12 && clean(one) && Object.keys(first.box).every((k) => Math.hypot(one.box[k].x - first.box[k].x, one.box[k].y - first.box[k].y) < 2), [one.n, one.on, one.under, one.out]);
  await p.shot('one');
  const some = await page.evaluate((id) => [...document.querySelectorAll('.frame.near')].find((f) => f.dataset.path.endsWith(`|${id}`)).querySelector('.fold')?.textContent, 'g1');
  await page.locator('.frame.near[data-path$="|g1"] > .fold').click();
  await p.settle(700);
  const next = await see();
  ok(`${name}: "${some}" brings the next ones, and those that were there stay there`, /^\+\d+$/.test(some) && next.n === tops + 24 && clean(next), [next.n, next.on, next.under]);
  const bed = Object.keys(next.box).find((k) => /^b/.test(k));
  await swing(bed);
  const deep = await see();
  ok(`${name}: one deeper, a third kind`, Object.keys(deep.box).some((k) => /^p/.test(k)) && clean(deep), [deep.n, deep.on, deep.under]);
  // By hand: it stays, whatever is opened then.
  await page.evaluate(([L, id]) => { const { world, plane } = window.browser; const f = world.field; plane.ease(() => world.move(L, id, [f.w * 0.38, f.h * 0.38])); }, [L, `${S}|g0`]);
  await p.settle(700);
  const put = (await page.evaluate(([L, id]) => { const l = window.browser.world.links(L).find((x) => x.child === id); return [l.x, l.y]; }, [L, `${S}|g0`]));
  await swing('g2');
  const still = (await page.evaluate(([L, id]) => { const l = window.browser.world.links(L).find((x) => x.child === id); return [l.x, l.y]; }, [L, `${S}|g0`]));
  ok(`${name}: what was put somewhere stays there`, Math.hypot(put[0] - still[0], put[1] - still[1]) < 1e-6, [put, still]);
  await swing('g0');
  const edge = await see();
  ok(`${name}: and what hangs on it is in the window`, edge.n > tops + 3 && !edge.out, [edge.n, edge.out]);
  await page.evaluate(([L, id]) => window.browser.world.letGo(L, id), [L, `${S}|g0`]);
  // All of it open: from far a shape, from near words.
  await page.evaluate(([L, S, n]) => { const { world, plane } = window.browser; plane.ease(() => { for (let i = 0; i < n; i++) world.openTo(L, `${S}|g${i}`, 2); }); }, [L, S, tops]);
  await p.settle(1200);
  const whole = await see();
  ok(`${name}: with ${whole.n} open nothing lies on anything, and all of it is in the window`, whole.n > tops * 10 && clean(whole), [whole.n, whole.on.slice(0, 5), whole.under.slice(0, 5), whole.out]);
  await p.shot('whole');
  const words = () => page.evaluate(() => { const c = [...document.querySelectorAll('.frame.near')].map((f) => [f, f.querySelector('.disc').getBoundingClientRect()]).filter(([, r]) => r.x > 0 && r.right < innerWidth && r.y > 70 && r.bottom < innerHeight); const said = c.filter(([f, r]) => { const t = f.querySelector('.cap .t')?.getBoundingClientRect(); return t && t.height > 9 && t.y >= r.y - 1 && t.bottom <= r.bottom + 2; }); const hand = c.map(([f]) => f.querySelector('.kids svg')?.getBoundingClientRect().width ?? 0); return { cards: c.length, said: said.length, hand: Math.round(Math.max(...hand, 0)) }; });
  const far = await words();
  const [mx, my] = await page.evaluate(() => { const c = [...document.querySelectorAll('.frame.near > .disc')].map((e) => e.getBoundingClientRect()).filter((r) => r.y > innerHeight * 0.3 && r.x > innerWidth * 0.25); const r = c[c.length >> 1]; return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.move(mx, my);
  for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, -60); await page.waitForTimeout(25); if (await page.evaluate(() => { const { plane } = window.browser; const l = window.browser.world.links(plane.current).at(-1); return l.d * plane.d * plane.cam.k > 125; })) break; }
  await p.settle(900);
  const near = await words();
  ok(`${name}: from near all of them have their words, and the handles are no bigger than before`, near.cards > 3 && near.said === near.cards && near.hand <= 28 && far.said < far.cards / 2, [far, near]);
  await p.shot('near');
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, -60); await page.waitForTimeout(25); if (await page.evaluate(() => { const { plane } = window.browser; const l = window.browser.world.links(plane.current).at(-1); return l.d * plane.d * plane.cam.k > 330; })) break; }
  await p.settle(900);
  const close = await words();
  ok(`${name}: and also when one looks at a few of them`, close.cards > 0 && close.said === close.cards && close.hand <= 28, close);
  await p.shot('close');
  ok(`${name}: no errors`, !p.errors.length, p.errors);
  await page.context().close();
}
await browser.close();
end();
