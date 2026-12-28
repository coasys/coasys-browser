/**
 * What hangs on a call is in the call, and not on the place: 50 spoken lines and a call that is over
 * move no card, fold nothing and are not counted; a kept thing stands on the place by itself, and can be taken back. In a
 * space with We's shapes, and in the ready-made working group, whose lines name their call.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-inside.mjs [folder for pictures]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const { ok, end } = counter();
const outside = new Ad4mClient(world.mira.url, world.mira.admin);
const action = (predicate, target) => ({ action: target === 'value' ? 'setSingleTarget' : 'addLink', source: 'this', predicate, target });
const BOOK = SHACLShape.fromJSON({ node_shape_uri: 'ad4m://InterpretationOverlayShape', target_class: 'ad4m://InterpretationOverlay', constructor_actions: [action('ad4m://interp/kind', 'create')], destructor_actions: [],
  properties: [{ path: 'ad4m://interp/kind', name: 'kind', min_count: 1, max_count: 1, setter: [action('ad4m://interp/kind', 'value')] }, { path: 'ad4m://interp/run', name: 'run', min_count: 0, max_count: 1, setter: [action('ad4m://interp/run', 'value')] }] });
const browser = await launch();
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const me = await person(await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera', 'microphone'] }), { ...world.mira, token: world.mira.admin, shots: process.argv[2], name: 'inside-', shut: true, strip: true });
const stands = () => me.page.evaluate(() => { const { plane, world } = window.browser; return world.links(plane.current).map((l) => [l.child.split('|')[1], Math.round(l.x * 1e4), Math.round(l.y * 1e4), Math.round(l.d * 1e4)]).sort(); });
const names = () => me.page.evaluate(() => { const { plane, world } = window.browser; return world.links(plane.current).map((l) => world.label(l.child).name).sort(); });
const cardsOnly = (l) => l.filter(([, , , d], i) => l[i][0].startsWith('work'));
/** Smaller they may get, to make room; elsewhere nobody goes. */
const where = (l) => cardsOnly(l).map(([a, x, y]) => [a, x, y]);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function place(what, kit) {
  const had = new Set((await outside.perspective.all()).map((p) => p.uuid));
  await me.go();
  await me.page.locator('.land-words [data-make=shared]').click();
  await me.page.locator(`.land-ask [data-kit="${kit}"]`).click({ timeout: 8000 }).catch(async (e) => { throw new Error(`${await me.page.locator('.land-ask').innerText().catch(() => 'no box')} ${e}`); });
  await me.type(`${what} ${Date.now() % 1e5}`);
  let space;
  await poll(async () => (space = (await outside.perspective.all()).find((p) => !had.has(p.uuid))), 20000);
  let shapes = [];
  await poll(async () => (shapes = await space.shapes()).length > 5, 30000);
  return { space, at: sourceOf(world.mira, space.uuid), shapes };
}
/** Both nodes end and start again, with what is on their disks. */
async function startAgain() {
  for (const [name, who] of [['one', 'mira'], ['two', 'yuki']]) {
    const { bin, args, env, log } = world.starts[name];
    const port = args[args.indexOf('--port') + 1];
    const pid = Number(execFileSync('ss', ['-ltnpH', `sport = :${port}`], { encoding: 'utf8' }).match(/pid=(\d+)/)?.[1] ?? readdirSync('/proc').find((p) => { try { const c = readFileSync(`/proc/${p}/cmdline`, 'utf8').split('\0'); return c[0] === bin && c.includes(port); } catch { return false; } }));
    process.kill(pid, 'SIGTERM');
    if (!(await poll(() => !existsSync(`/proc/${pid}`), 40000))) throw new Error(`${name} did not end`);
    const out = openSync(log, 'a');
    spawn(bin, args, { cwd: process.env.AD4M_WORLD, env, stdio: ['ignore', out, out], detached: true }).unref();
    const at = new Ad4mClient(world[who].url, world[who].admin);
    ok(`the node of ${who} runs again, as another process`, await poll(() => fetch(world[who].url).then(() => true, () => false), 90000));
    await at.agent.unlock('throwaway', true).catch(() => {});
    await poll(async () => (await at.perspective.all()).length > 0, 60000);
  }
}
/**
 * Three are suggested as a node writes them down: a record, that it was found in the call, and the word that nobody has decided.
 * One is kept, one skipped, one left open. Seen by two people, after leaving, a reload and a new start.
 */
async function undecided(what, space, at, call, form, withOther = false) {
  const base = (i) => `we://interpreted/${encodeURIComponent(call)}/taskblock/${i}`;
  const titles = ['Plant the hedge', 'Clean the shed', 'Draft the design doc'];
  const second = withOther ? await person(await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera', 'microphone'] }), { ...world.yuki, token: world.yuki.admin, shut: true, strip: true, shots: process.argv[2], name: 'inside-second-' }) : undefined;
  const both = [[me, at], ...(second ? [[second, sourceOf(world.yuki, world.team.yuki)]] : [])];
  const seen = (p) => p.page.evaluate(() => { const { plane, world } = window.browser; return world.links(plane.current).map((l) => world.label(l.child)).map((l) => ({ name: l.name, suggested: Boolean(l.suggested) })); });
  const of = async (p) => (await seen(p)).filter((c) => titles.includes(c.name)).map((c) => c.name).sort().join();
  for (const [p, a] of both) { await p.go(`${a}|`); await poll(async () => (await seen(p)).some((c) => c.name === 'Repair the gate'), 30000); }
  const wrong = [];
  let watching = true;
  // Not for a moment either.
  const watch = Promise.all(both.map(async ([p]) => { while (watching) { const now = await of(p).catch(() => ''); if (now) wrong.push([p === me ? 'first' : 'second', now]); await new Promise((r) => setTimeout(r, 150)); } }));
  // The node keeps its book by a kind of its own, which is in the space from the first run on: a suggestion is of two kinds.
  await space.registerShapes([BOOK]);
  await me.page.waitForTimeout(1500);
  for (const [i, title] of titles.entries()) {
    await space.mutate([{ op: 'create', class: form.task, id: base(i), values: { title } }]);
    await space.addLinks([{ source: call, predicate: 'we://extracted', target: base(i) }, { source: base(i), predicate: 'ad4m://interp/kind', target: 'literal:string:create' }]);
  }
  await me.page.waitForTimeout(7000);
  watching = false;
  await watch;
  ok(`${what}: three are suggested, and none of them is on the place, not for a moment`, !wrong.length, wrong.slice(0, 6));
  const inCall = ([p, a]) => p.go(`${a}|`, `${a}|${enc(call)}`);
  for (const [i, one] of both.entries()) { await inCall(one); ok(`${what}: in the call all three are, as suggestions, for the ${i ? 'second' : 'first'}`, await poll(async () => (await seen(one[0])).filter((c) => titles.includes(c.name) && c.suggested).length === 3, 15000), await seen(one[0])); }
  await me.page.evaluate((i) => window.browser.world.judge(i, true), `${at}|${enc(base(0))}`);
  await me.page.evaluate((i) => window.browser.world.judge(i, false), `${at}|${enc(base(1))}`);
  await me.page.waitForTimeout(2500);
  const right = async (when) => { for (const [i, [p, a]] of both.entries()) {
    await p.go(`${a}|`);
    const good = await poll(async () => (await of(p)) === titles[0], 25000);
    await p.page.waitForTimeout(4500);
    ok(`${what}: ${when} exactly the kept one is on the place of the ${i ? 'second' : 'first'}`, good && (await of(p)) === titles[0], await seen(p));
  } };
  await right('kept one, skipped one, left one:');
  await second?.shot(`${form.key}-place`);
  const again = async ([p]) => { await p.page.reload(); await p.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000); await p.settle(700); };
  for (const one of both) await again(one);
  await right('after a reload');
  // Nothing that was remembered here helps or misleads.
  for (const one of both) { await one[0].page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('arrange:')) localStorage.removeItem(k); }); await again(one); }
  await right('after a new start');
  if (second && world.starts) {
    await startAgain();
    for (const one of both) await again(one);
    await right('after both nodes started again');
  }
  for (const [i, one] of both.entries()) { await inCall(one); ok(`${what}: the open one is in the call still, and the skipped one nowhere, for the ${i ? 'second' : 'first'}`, await poll(async () => { const all = await seen(one[0]); return all.some((c) => c.name === titles[2] && c.suggested) && !all.some((c) => c.name === titles[1]); }, 15000), await seen(one[0])); }
  if (!second) return;
  ok(`${what}: no mistakes on the page of the second`, !second.errors.length, second.errors);
  await second.page.context().close();
}
/** `form`: how a call, a line of it and a thing are written here. */
async function run(what, kit, form) {
  const { space, at, shapes } = await place(what, kit);
  const uris = [...new Set([...JSON.stringify(shapes).matchAll(/"([^"]+)"/g)].map((m) => m[1]))];
  const named = (n) => (n.includes('://') ? n : uris.find((c) => c.endsWith(`://${n}`)));
  [form.task, form.call, form.word] = [form.task, form.call, form.word].map(named);
  console.log(`     ${JSON.stringify([form.task, form.call, form.word, shapes.length])}`);
  const make = (cls, id, values) => space.mutate([{ op: 'create', class: cls, id, values }]);
  for (const [i, title] of ['Repair the gate', 'Paint the gate', 'Buy seeds', 'Water the plants'].entries()) await make(form.task, `work://t${i}`, { title });
  await me.go(`${at}|`);
  ok(`${what}: four cards, and who is in it`, await poll(async () => (await names()).length === 5, 15000), await names());
  const before = cardsOnly(await stands());
  const [call, ...rest] = [`work://call-${Date.now()}`];
  void rest;
  await make(form.call, call, form.callValues);
  for (let i = 0; i < 50; i++) await form.line(space, call, `work://line${i}`, `Spoken line number ${i} of this talk`, form.word);
  await me.page.waitForTimeout(5000);
  ok(`${what}: after 50 spoken lines, a call that is over every card stands where it stood, and nothing else is there`, same(cardsOnly(await stands()), before), [before, await stands()]);
  await me.shot(`${form.key}-1-place`);
  await me.go();
  await me.go(`${at}|`);
  await me.page.waitForTimeout(1500);
  ok(`${what}: coming back too`, same(cardsOnly(await stands()), before), [before, await stands()]);
  await me.page.reload();
  await me.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000);
  await me.settle(700);
  await me.go(`${at}|`);
  ok(`${what}: and for who starts again`, await poll(async () => same(cardsOnly(await stands()), before), 8000), [before, await stands()]);
  ok(`${what}: one quiet circle has the calls`, (await names()).includes('Calls · 1'), await names());
  // Two things found in the call and kept.
  await make(form.task, 'work://found1', { title: 'Order new hinges' });
  await make(form.task, 'work://found2', { title: 'Call the smith' });
  await space.addLinks(['work://found1', 'work://found2'].map((target) => ({ source: call, predicate: 'we://extracted', target })));
  ok(`${what}: what was kept stands on the place by itself, and nothing else moved`, await poll(async () => (await names()).filter((x) => ['Call the smith', 'Order new hinges'].includes(x)).length === 2, 15000) && same(where(await stands()).filter(([a]) => !a.includes('found')), where(before)), [before, await stands()]);
  await me.go(`${at}|`, `${at}|${enc(call)}`);
  ok(`${what}: and in the call`, await poll(async () => same(await names(), ['Call the smith', 'Order new hinges']), 10000), await names());
  const rims = await me.page.evaluate(() => [...document.querySelectorAll('.rim button')].map((b) => b.textContent));
  ok(`${what}: no Delete on the canvas of a call`, !rims.some((t) => /Delete/.test(t)), rims);
  await me.shot(`${form.key}-2-call`);
  await me.page.evaluate((i) => window.browser.world.onlyInCall(i), `${at}|${enc('work://found2')}`);
  await me.page.waitForTimeout(1500);
  ok(`${what}: taken back it is in the call still`, same(await names(), ['Call the smith', 'Order new hinges']), await names());
  await me.go(`${at}|`);
  ok(`${what}: and not on the place, where the other one is and nobody moved`, await poll(async () => !(await names()).includes('Call the smith') && (await names()).includes('Order new hinges'), 8000) && same(where(await stands()).filter(([a]) => !a.includes('found')), where(before)), [before, await stands(), await names()]);
  const boxes = await me.page.evaluate(() => { const { plane, world } = window.browser; return world.links(plane.current).map((l) => [l.x, l.y, l.d / 2, (l.d * (l.r ?? 1)) / 2]); });
  ok(`${what}: and over none of them`, boxes.every((a, i) => boxes.every((b, j) => i === j || Math.abs(a[0] - b[0]) > (a[2] + b[2]) * 0.98 || Math.abs(a[1] - b[1]) > (a[3] + b[3]) * 0.98)), boxes);
  await me.shot(`${form.key}-3-put`);
  // The list has all of it.
  const mode = await me.page.evaluate((i) => { const { world } = window.browser; return world.modes(i); }, `${at}|`);
  console.log(`     modes ${JSON.stringify(mode)}`);
  await undecided(what, space, at, call, form);
  // Many things: now the place folds, by its own things only.
  for (let i = 0; i < 24; i++) await make(form.task, `work://more${i}`, { title: `More ${i}` });
  await me.page.waitForTimeout(3000);
  await me.go();
  await me.go(`${at}|`);
  const label = async () => me.page.evaluate(() => { const { plane, world } = window.browser; return world.links(plane.current).map((l) => { const x = world.label(l.child); return `${x.name}: ${x.line}`; }); });
  ok(`${what}: folded, a circle counts the things of the place`, await poll(async () => (await label()).some((l) => / 30 things/.test(l)), 8000), await label());
  await me.shot(`${form.key}-4-folded`);
}
await run('Coasys', 'coasys', { key: 'coasys', word: 'we://TextBlock', task: 'we://TaskBlock', call: 'we://CollectionBlock', callValues: { kind: 'call', mode: 'feed', title: 'Call' },
  line: async (space, call, id, text, cls) => space.mutate([{ op: 'create', class: 'we://TextBlock', id, values: { text, source: 'spoken' }, parent: { id: call, predicate: 'ad4m://has_child' } }]) });
await run('Working group', 'hall', { key: 'group', word: 'Word', task: 'Task', call: 'Gathering', callValues: { started: new Date().toISOString() },
  line: async (space, call, id, text, cls) => space.mutate([{ op: 'create', class: cls, id, values: { text, on: call } }]) });
// Two people at two nodes, in the space they share.
{
  const space = (await outside.perspective.all()).find((p) => p.uuid === world.team.uuid);
  const call = `work://call-${Date.now()}`;
  await space.mutate([{ op: 'create', class: 'we://CollectionBlock', id: call, values: { kind: 'call', mode: 'feed', title: 'Call' } }, { op: 'create', class: 'we://TaskBlock', id: `work://gate-${Date.now()}`, values: { title: 'Repair the gate' } }]);
  await undecided('Two people', space, sourceOf(world.mira, space.uuid), call, { key: 'two', task: 'we://TaskBlock' }, true);
}
ok('no mistakes on the page', !me.errors.length, me.errors);
await browser.close();
end();
