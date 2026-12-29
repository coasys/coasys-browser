/**
 * Two things step by step, for one person alone: from the press on Call to the window with one's own picture, and from Keep at a suggestion
 * to the real thing on the map. What the page asked meanwhile, what it waited for, and what was left on the map after it.
 *
 *   PORT=… AD4M_WORLD=… LINE_PORT=… MODEL_PORT=… node scripts/measure-call.mjs [--kinds=set | we | bare] [--many=300] [--line=0,10] [--rounds=1] [--busy=12] [--camera=1200] [--write=700] [--steps] [--late] [--out=file.json]
 *
 * Over `people-world.mjs` and `world-suggest.mjs` (it gives the node a model, which is `fake-model.mjs`). `--busy`: so many programs that do
 * nothing but work share four cores with the node, at the priority it has. It counts time: alone. `--camera`: so long it
 * takes to open it, as real ones do; `--write`: so much later comes each yes of the node. `--late`: it is
 * looked again after 13 seconds, whether something that was kept is back.
 */
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { ask } from './ask-node.mjs';
import { place } from './bridge-world.mjs';
import { Ad4mClient, launch, person, poll, sourceOf } from './lib.mjs';
import { slowLine, where } from './line.mjs';
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const has = (n) => process.argv.includes(`--${n}`);
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const { MODEL_PORT, LINE_PORT } = process.env;
if (!Number(LINE_PORT) || !Number(MODEL_PORT)) throw new Error('LINE_PORT and MODEL_PORT are needed, see the head of this file');
const now = () => performance.timeOrigin + performance.now();
const [many, rounds, busy] = [Number(opt('many', 300)), Number(opt('rounds', 1)), Number(opt('busy', 0))];
const mira = new Ad4mClient(world.mira.url, world.mira.admin);
const kinds = opt('kinds', 'set').split(',');
for (const k of kinds) await place(world, file, mira, `call ${k} ${many}`, k, many, { calls: 6 });
// One that had no kinds for a call has them after the first: each time a new one.
const fresh = async (k) => (k === 'bare' ? (await place(world, file, mira, `call bare ${Date.now()}`, k, many)) : world.bridge[`call ${k} ${many}`]);

// ---- the model: two or three things at each reading ----
const answers = `${process.env.AD4M_WORLD}/answers-measure.json`;
const word = (i) => `measure${i}`;
const S = 'StateOfAffair';
const titles = (t) => [`Lantern ${t} burns at the gate`, `Kettle ${t} whistles in the shed`];
const say = (kind, t) => JSON.stringify(kind === 'we' ? titles(t).map((title) => ({ class: 'TaskBlock', title })) : [...titles(t).map((title) => ({ class: S, title, status: 'green' })), { class: S, id: 'soa://m1', title: 'State 1 is so and everybody sees it', requires: titles(t).map((_, i) => `new:${S}:${i + 1}`) }]);
let rules = [];
const model = spawn(process.execPath, [new URL('./fake-model.mjs', import.meta.url).pathname, MODEL_PORT, answers], { stdio: 'ignore' });
writeFileSync(answers, '[]');
// The node has some cores alone with those programs, and this browser has the others: a person's own computer is not busy because the node is.
const CORES = '0-3';
const all = `0-${cpus().length - 1}`;
const nodes = [...world.pids].map(([pid]) => pid);
const pin = (to) => { for (const pid of nodes) try { execFileSync('taskset', ['-acp', to, String(pid)], { stdio: 'ignore' }); } catch { /* it is gone */ } };
const load = Array.from({ length: busy }, () => spawn('taskset', ['-c', CORES, 'nice', '-n', '19', process.execPath, '-e', 'for(;;);'], { stdio: 'ignore' }));
if (busy) pin(CORES);
const stop = () => { model.kill(); for (const l of load) l.kill('SIGKILL'); if (busy) pin(all); };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => process.exit(1));

const wire = await slowLine(world.mira.url, Number(LINE_PORT), 0);
const node = await ask(world.mira);
const browser = await launch();
const results = [];
const table = (what, from, marks, to) => {
  const w = where(wire, from, to);
  console.log(`  ${what}: ${Math.round(to - from)} ms. The node had something to do for ${w.node}, the line took ${w.line}, nothing was asked for ${w.page}. ${w.asked} questions, ${w.rounds} one after another`);
  console.log(`    ${marks.filter(([, t]) => t).map(([m, t]) => `${m} ${Math.round(t - from)}`).join(' · ')}`);
  if (has('steps')) for (const q of w.list.sort((a, b) => a.sent - b.sent)) console.log(`    ${String(Math.round(q.sent - from - wire.ms / 2)).padStart(6)} +${String(q.answered ? Math.round(q.answered - q.sent) : '?').padEnd(5)} ${q.type} ${q.what.slice(0, 90)}`);
  const { list, ...sum } = w;
  results.push({ what, busy, line: wire.ms, ...sum, marks: Object.fromEntries(marks.map(([m, t]) => [m, t && Math.round(t - from)])), slow: list.map((q) => [q.type, q.what, Math.round((q.answered ?? NaN) - q.sent)]) });
};

async function one(kind, ms) {
  wire.ms = ms;
  const uuid = (await fresh(kind)).mira;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'], colorScheme: 'dark' });
  await context.addInitScript(() => {
    window.clock = () => performance.timeOrigin + performance.now();
    /** When each of these was so for the first time, looked at with each picture. */
    window.marks = {};
    window.mark = (all) => { window.marks = {}; const left = new Map(Object.entries(all).map(([k, f]) => [k, new Function('a', `return (${f})(a)`)])); const turn = (window.turn = {}); const look = () => { if (window.turn !== turn) return; for (const [k, f] of left) { let yes = false; try { yes = f(window.markArg); } catch { /* not there yet */ } if (yes) (window.marks[k] = window.clock()), left.delete(k); } if (left.size) requestAnimationFrame(look); }; look(); };
    const media = navigator.mediaDevices; const get = media.getUserMedia.bind(media);
    media.getUserMedia = async (w) => { (window.devices ??= []).push(['asked', window.clock()]); await new Promise((r) => setTimeout(r, window.cameraTakes)); const s = await get(w); window.devices.push(['open', window.clock()]); return s; };
  });
  await context.addInitScript((n) => { window.cameraTakes = n; }, Number(opt('camera', 0)));
  // A node that takes its time to write: each yes comes so much later.
  const write = Number(opt('write', 0));
  if (write) await context.routeWebSocket(/\/api\/v1\/ws/, (ws) => {
    const to = ws.connectToServer();
    const waits = new Set();
    ws.onMessage((m) => { const { id, type } = JSON.parse(m); if (['perspective.mutate', 'perspective.acceptInterpretation', 'perspective.rejectInterpretation', 'perspective.registerShapes'].includes(type)) waits.add(String(id)); to.send(m); });
    to.onMessage((m) => { const id = waits.size ? /"id":"?([^",}]+)/.exec(String(m))?.[1] : undefined; waits.delete(id) ? setTimeout(() => ws.send(m), write) : ws.send(m); });
  });
  const p = await person(context, { url: wire.url, token: world.mira.token, one: true, strip: true });
  p.page.setDefaultTimeout(20000);
  const at = sourceOf({ url: wire.url }, uuid);
  await p.go(`${at}|`);
  await p.until((s) => window.browser.world.allOf(s)?.things.length > 100, at, 30000);
  await p.until(() => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith('Call'), null, 20000);
  await p.page.waitForTimeout(1500);
  console.log(`\n${kind}, ${many} things, a line of ${ms} ms${busy ? `, ${busy} programs beside the node` : ''}${opt('camera') ? `, a camera that takes ${opt('camera')} ms` : ''}${write ? `, a node that takes ${write} ms more to write` : ''}`);

  // ---- the call ----
  const looks = { said: () => /Calling/.test(document.querySelector('.bar [data-call]')?.textContent ?? ''), window: () => { const c = document.querySelector('.call'); return !c.hidden && c.getClientRects().length > 0; }, picture: () => (document.querySelector('.call-people video, .call video')?.videoWidth ?? 0) > 0, line: () => Boolean(window.browser.calls.in?.session) };
  await p.page.evaluate((l) => { window.devices = []; window.mark(l); }, Object.fromEntries(Object.entries(looks).map(([k, f]) => [k, String(f)])));
  const from = now();
  await p.page.evaluate(() => document.querySelector('.bar [data-call]').click());
  const there = await p.until(() => window.marks.line && window.marks.picture, null, 45000);
  const { marks, devices } = await p.page.evaluate(() => ({ marks: window.marks, devices: window.devices }));
  await p.page.waitForTimeout(200);
  if (!there) console.log('  the call did not come to its line', marks, await p.call(), await p.page.locator('.saying').innerText().catch(() => ''));
  table('Call', from, [['“Calling…”', marks.said], ['camera asked', devices[0]?.[1]], ['camera open', devices.at(-1)?.[1]], ['the window', marks.window], ['my picture', marks.picture], ['the line for sound', marks.line]], Math.max(marks.picture ?? now(), marks.line ?? now()));
  console.log(`    it goes ${await p.page.evaluate(() => window.browser.calls.where?.how)}`);

  // ---- Keep ----
  if (kind !== 'bare' && there) {
    const id = await p.page.evaluate(() => window.browser.calls.where.id);
    await p.page.evaluate(() => { const { calls } = window.browser; void calls.find(calls.where.id, calls.where.source, 'flip'); });
    await p.until(() => /STATE waiting/.test(window.browser.engine.open(window.browser.calls.where.source, `found:${window.browser.calls.where.id}`)), null, 20000);
    const waits = () => p.page.evaluate(() => { const m = window.browser.maybes; const c = window.browser.calls.where; return m.waiting(c.source, c.id).map((s) => `${s.name}${s.change ? ` → ${s.change}` : ''}`); });
    for (let r = 0; r < rounds; r++) {
      const t = `${Date.now() % 1e7}`;
      rules = [{ when: word(t), say: say(kind, t) }, ...rules];
      writeFileSync(answers, JSON.stringify(rules));
      await node('perspective.mutate', { uuid, ops: [`Now ${word(t)} it is.`, 'Yes, both of them.', 'Good, then that is so.'].map((text, i) => (kind === 'we' ? { op: 'create', class: 'we://TextBlock', id: `t://${t}-${i}`, values: { text, source: 'spoken' }, parent: { id, relation: 'children', model: 'we://CollectionBlock' } } : { op: 'create', class: 'Word', id: `w://${t}-${i}`, values: { text, on: id } })) });
      if (!(await poll(async () => { const w = await waits(); return titles(t).every((x) => w.includes(x)); }, 90_000))) { console.log(`  the suggestions did not come: ${await waits()}`, (await p.page.evaluate(() => window.browser.engine.open(window.browser.calls.where.source, `found:${window.browser.calls.where.id}`))).slice(0, 400)); break; }
      await p.page.waitForTimeout(1500);
      for (const name of titles(t)) {
        const before = await waits();
        const seen = { busy: () => [...document.querySelectorAll('.maybe-card')].some((e) => e.getAttribute('aria-busy') === 'true'), gone: (n) => ![...document.querySelectorAll('.maybe-card')].some((e) => e.getClientRects().length && e.querySelector('.maybe-say')?.textContent === n), 'real on the map': (n) => { const { world, plane } = window.browser; return world.allOf(plane.current.split('|')[0])?.things.some((x) => x.name === n); }, 'said so': () => /^Kept/.test(document.querySelector('.saying')?.innerText ?? '') && !document.querySelector('.saying').hidden };
        await p.page.evaluate(([l, n]) => { document.querySelector('.saying').hidden = true; window.markArg = n; window.mark(l); }, [Object.fromEntries(Object.entries(seen).map(([k, f]) => [k, String(f)])), name]);
        const t0 = now();
        const pressed = await p.page.evaluate((n) => { const e = [...document.querySelectorAll('.maybe-card')].find((x) => x.getClientRects().length && x.querySelector('.maybe-say')?.textContent === n); e?.querySelector('[data-judge=keep]').click(); return Boolean(e); }, name);
        if (!pressed) { console.log(`  “${name}” has no card`); continue; }
        await p.until(() => window.marks.gone && window.marks['real on the map'], null, 30000);
        const m = await p.page.evaluate(() => window.marks);
        const took = Math.max(m.gone ?? now(), m['real on the map'] ?? now());
        await p.page.waitForTimeout(2500);
        table('Keep', t0, [['busy', m.busy], ['real on the map', m['real on the map']], ['card gone', m.gone], ['said so', (await p.page.evaluate(() => window.marks))['said so']]], took);
        const left = (await waits()).filter((x) => !before.includes(x));
        if (left.length) console.log(`    came by it: ${left.join(' | ')}`);
      }
      const left = await waits();
      if (left.length) console.log(`  still there after all were kept: ${left.join(' | ')}`);
      if (!has('late')) continue;
      await p.page.waitForTimeout(13_000);
      const later = (await waits()).filter((x) => !left.includes(x));
      if (later.length) console.log(`  back after 13 s: ${later.join(' | ')}`);
    }
  }
  if (p.errors.length) console.log(`  mistakes of the page: ${p.errors.slice(0, 3)}`);
  await p.page.evaluate(() => void window.browser.calls.leave());
  await p.page.waitForTimeout(1500);
  await context.close();
}
for (const k of kinds) for (const ms of opt('line', '0').split(',').map(Number)) await one(k, ms).catch((e) => console.log(`${k} ${ms}: did not run to its end: ${String(e.message).split('\n')[0]}`));
if (opt('out')) writeFileSync(opt('out'), JSON.stringify(results));
await browser.close();
wire.close();
process.exit(0);
