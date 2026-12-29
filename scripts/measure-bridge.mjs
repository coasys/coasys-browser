/**
 * How long it takes to work in a place on a node that is far away: to open it, to go back to it, to load the page anew, and from a press
 * to when I see it and somebody else does. Two people at one node, each over a line of their own that takes its time (`line.mjs`). For
 * each: how many questions, how many one after another, how much came, and where the time went, in the page, on the line or at the node.
 *
 *   PORT=… AD4M_WORLD=… LINE_PORT=… node scripts/measure-bridge.mjs [--many=40,650,5000] [--line=0,150] [--kinds=set,we] [--out=file.json] [--slow]
 *
 * Over `people-world.mjs`; the places are made the first time. `set` is the set State of affairs, `we` the kinds a place made with We has.
 * It counts time: alone. `--slow` lists the slowest questions by their kind.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { SOA } from './affairs.mjs';
import { place, TASK } from './bridge-world.mjs';
import { Ad4mClient, launch, person, poll, sourceOf } from './lib.mjs';
import { slowLine, where } from './line.mjs';
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const list = (n, d) => opt(n, d).split(',');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const now = () => performance.timeOrigin + performance.now();
const [mira, tomas] = ['mira', 'tomas'].map((n) => new Ad4mClient(world[n].url, world[n].admin));

// ---- the places ----

const [sizes, lines, kinds] = [list('many', '40,650,5000').map(Number), list('line', '0,30,150,300').map(Number), list('kinds', 'set,we')];
for (const k of kinds) for (const n of sizes) await place(world, file, mira, `${k} ${n}`, k, n, { tomas });

// ---- the two people ----

const first = Number(process.env.LINE_PORT);
if (!first) throw new Error('LINE_PORT is not set: the first of two ports for the slow lines');
const wires = { mira: await slowLine(world.mira.url, first, 0), tomas: await slowLine(world.tomas.url, first + 1, 0) };
const browser = await launch();
const here = async (who, uuid) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await context.addInitScript(() => {
    // The page's own clock can be moved on: three minutes without a look need not be waited for.
    const Real = Date;
    window.ahead = 0;
    window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + window.ahead); } static now() { return Real.now() + window.ahead; } };
    window.clock = () => performance.timeOrigin + performance.now();
    /** At each picture it is looked whether something is there; when that was is what is given. */
    window.until = (is, arg, ms = 25000) => { const f = new Function(`return (${is})`)(); const t0 = performance.now(); return new Promise((ok) => { const look = () => { let yes = false; try { yes = f(arg); } catch { /* Not there yet. */ } yes ? ok(window.clock()) : performance.now() - t0 > ms ? ok(0) : requestAnimationFrame(look); }; look(); }); };
  });
  const p = await person(context, { url: wires[who].url, token: world[who].token, one: true, strip: true });
  const source = sourceOf({ url: wires[who].url }, uuid);
  return { ...p, who, source, at: `${source}|`, line: wires[who], sees: (is, arg, ms) => p.page.evaluate(([f, a, m]) => window.until(f, a, m), [String(is), arg, ms]) };
};
const things = ([at, n]) => (window.browser.world.map(at)?.things.length ?? 0) >= n;
const results = [];
const note = (cell, what, from, to, line, more = {}) => {
  const { list: asked, ...w } = to ? where(line, from, to) : { ms: undefined, list: [] };
  results.push({ ...cell, what, ...w, ...more, slow: asked.map((q) => [`${q.type.replace('perspective.', '')} ${q.what}`, Math.round((q.answered ?? NaN) - q.sent), Math.round((q.down ?? 0) / 1000)]) });
  const r = results.at(-1);
  console.log([cell.kind.padEnd(3), String(cell.many).padStart(4), String(cell.line).padStart(3), what.padEnd(26), String(r.ms ?? 'never').padStart(6), ...['node', 'line', 'page', 'asked', 'rounds', 'kB'].map((k) => String(r[k] ?? '').padStart(6)), more.other === undefined ? '' : `other ${more.other}`].join(' '));
};
/** Until nothing is asked any more: the next one begins at rest. What has no answer after a while is named. */
const quiet = async (p, ms = 300) => {
  const open = () => p.line.log.filter((q) => !q.answered && !q.lost);
  const t0 = now();
  for (let n = -1; n !== p.line.log.length || open().length; ) {
    n = p.line.log.length;
    await p.page.waitForTimeout(ms + p.line.ms);
    if (now() - t0 > 15_000) { for (const q of open()) (q.lost = true), console.log(`     no answer in ${Math.round((now() - q.sent) / 1000)} s: ${q.type} ${q.what}`); return; }
  }
};

async function cell(kind, n, ms) {
  const c = { kind, many: n, line: ms };
  const there = world.bridge[`${kind} ${n}`];
  wires.mira.ms = wires.tomas.ms = ms;
  const [m, t] = await Promise.all([here('mira', there.mira), here('tomas', there.tomas)]);
  await Promise.all([m, t].map((p) => p.until((s) => window.browser.world.links('home').some((l) => l.child === s), p.at, 30000)));
  await quiet(m);
  // What is on the map is all but the kinds nobody would count: the most of them say it.
  const full = Math.floor(n * 0.98);
  const enter = async (p, what) => {
    const some = p.sees(things, [p.at, 1]);
    const all = p.sees(things, [p.at, full]);
    const from = now();
    await p.page.evaluate((a) => void window.browser.plane.go(window.browser.world.wayTo(a)), p.at);
    const [a, b] = [await some, await all];
    if (what) note(c, what, from, b, p.line, { first: a && Math.round(a - from) });
    await p.settle(100); await quiet(p);
    if (what) results.at(-1).inAll = where(p.line, from, now()).asked;
  };
  await enter(m, 'open, cold');
  await m.go(); await quiet(m);
  await enter(m, 'open again');
  // Three minutes in another place, and somebody else wrote here: the page let it go. From home it would still be looked at.
  await m.go(`${sourceOf({ url: m.line.url }, world.garden.uuid)}|`); await quiet(m);
  const space = await tomas.perspective.byUUID(there.tomas);
  const [cls, id] = kind === 'we' ? [TASK, 't://task1'] : [SOA, 'soa://m1'];
  const title = kind === 'we' ? 'Task 1 is done and everybody sees it' : 'State 1 is so and everybody sees it';
  // The page looks each half minute who was left; then nobody follows the place any more, and with the next change after that it rests.
  await m.page.evaluate(() => { const { world, plane } = window.browser; const gone = () => world.leave(plane.currentPath); gone(); window.ahead += 200_000; gone(); window.ahead += 200_000; });
  await space.mutate([{ op: 'update', class: cls, id, set: { title: `${title}.` } }], { returns: { kind: 'none' } });
  await m.page.waitForTimeout(2200 + ms);
  await quiet(m);
  await enter(m, 'open after 3 minutes');
  const from = now();
  await m.page.reload();
  const back = await m.sees(things, [m.at, full]);
  note(c, 'after a reload', from, back, m.line);
  await quiet(m);

  // ---- writing ----
  await enter(t);
  const kindName = kind === 'we' ? 'TaskBlock' : 'StateOfAffair';
  const send = (address, action, values) => m.page.evaluate(([s, a, k, v]) => { const from = window.clock(); const r = window.browser.send(s, a, k, v); return { from, id: String(r[1]), kind: r[0] }; }, [m.source, address, action, values]);
  const both = async (what, is, arg, run) => {
    const [mine, theirs] = [m.sees(is, [m.source, ...arg], 12000), t.sees(is, [t.source, ...arg], 12000)];
    const { from: began, kind: went } = await run();
    if (went === 'REFUSAL') console.log(`     ${what}: refused`);
    const [a, b] = [await mine, await theirs];
    note(c, what, began, a, m.line, { other: b ? Math.round(b - began) : 'never' });
    await quiet(m); await quiet(t);
  };
  const named = ([s, name]) => window.browser.world.map(`${s}|`)?.things.some((x) => x.name === name);
  const says = ([s, a, field, value]) => (window.browser.engine.open(s, a) ?? '').replaceAll('"', '').includes(`${field} ${value}`);
  const turn = `${ms}-${Date.now() % 1e6}`;
  await both('make one', named, [`Made ${turn}`], () => send(kindName, 'create', { title: `Made ${turn}` }));
  await both('change a word', named, [`Now ${turn}`], () => send(id, 'edit', { title: `Now ${turn}` }));
  const [colour] = [kind === 'we' ? 'blocked' : (await m.page.evaluate(([s, a]) => /status "?red/.test(window.browser.engine.open(s, a)), [m.source, id])) ? 'green' : 'red'];
  const other = kind === 'we' ? `${colour} ${turn}` : colour;
  await both('change a colour', says, [id, 'status', other], () => send(id, 'edit', { status: other }));
  const spot = ([s, at, was]) => { const w = window.browser.world.map(`${s}|`); const i = w?.at.get(`${s}|${at}`); return i !== undefined && Math.hypot(w.x[i] - was[s][0], w.y[i] - was[s][1]) > 1e-4; };
  const coded = await m.page.evaluate(([l, name]) => window.browser.world.map(l).things.find((x) => x.name === name).id.split('|')[1], [m.at, `Now ${turn}`]);
  const x = async (p) => p.page.evaluate(([l, a]) => { const w = window.browser.world.map(l); const i = w.at.get(`${l}${a}`); return [w.x[i], w.y[i]]; }, [p.at, coded]);
  const was = { [m.source]: await x(m), [t.source]: await x(t) };
  await both('move', spot, [coded, was], () => m.page.evaluate(([l, a, by]) => { const from = window.clock(); return { from, kind: window.browser.world.putThere(l, `${l}${a}`, ...by) ? 'REFUSAL' : 'RECEIPT' }; }, [m.at, coded, was[m.source].map((v) => -Math.sign(v || 1) * (0.05 + Math.random() * 0.1))]));
  const read = ([, text]) => [...document.querySelectorAll('.side [data-lines] [data-line], .side [data-lines]')].some((e) => e.innerText.includes(text));
  await both('write a message', read, [`Said ${turn}`], async () => { await m.page.locator('.side we-input input').first().fill(`Said ${turn}`); const began = now(); await m.page.keyboard.press('Enter'); return { from: began }; });
  await space.mutate([{ op: 'update', class: cls, id, set: { title } }], { returns: { kind: 'none' } });
  for (const p of [m, t]) { if (p.errors.length) console.log(`     mistakes of the page: ${p.errors.slice(0, 3)}`); await p.page.context().close(); }
}

console.log(['kind', 'many', 'line', 'what'.padEnd(22), '    ms', '  node', '  line', '  page', ' asked', 'rounds', '    kB'].join(' '));
for (const k of kinds) for (const n of sizes) for (const ms of lines) await cell(k, n, ms).catch((e) => console.log(`${k} ${n} ${ms}: did not run to its end: ${String(e.message).split('\n')[0]}`));
if (process.argv.includes('--slow')) {
  const by = new Map();
  for (const r of results) for (const [q, took, kB] of r.slow) if (!Number.isNaN(took)) (by.get(`${r.kind} ${r.many} ${q}`) ?? by.set(`${r.kind} ${r.many} ${q}`, []).get(`${r.kind} ${r.many} ${q}`)).push([took, kB]);
  console.log('\nthe slowest questions at the node: median ms, worst, how often, kB');
  for (const [q, l] of [...by].map(([q, l]) => [q, l.sort((a, b) => a[0] - b[0])]).sort((a, b) => b[1][b[1].length >> 1][0] - a[1][a[1].length >> 1][0]).slice(0, 25)) console.log(`${String(l[l.length >> 1][0]).padStart(6)} ${String(l.at(-1)[0]).padStart(6)} ${String(l.length).padStart(4)} ${String(l[l.length >> 1][1]).padStart(6)}  ${q}`);
}
if (opt('out')) writeFileSync(opt('out'), JSON.stringify([...(existsSync(opt('out')) && process.argv.includes('--add') ? JSON.parse(readFileSync(opt('out'), 'utf8')) : []), ...results]));
await browser.close();
for (const l of Object.values(wires)) l.close();
process.exit(0);
