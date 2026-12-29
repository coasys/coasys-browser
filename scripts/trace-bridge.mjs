/**
 * One view and one press, followed through every layer: what the engine asks the source, what the source asks the executor, what
 * comes back, what the engine makes of it, and what is in the page. `docs/bridge.md` is written from this. The view is `trees/polls.tree`,
 * over a place with two polls and a vote. Nothing in the page is changed for it: the calls are listened to where they cross a border.
 *
 *   AD4M_WORLD=… PORT=… node scripts/trace-bridge.mjs [folder for a picture]       after `people-world.mjs` and `world-readme.mjs questions`
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, launch, person, sourceOf } from './lib.mjs';
process.env.WAYS = 'one';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const source = sourceOf(world.mira, world.questions.uuid);
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => {
  const heard = (window.crossed = []);
  const say = (what, more) => heard.push({ at: performance.timeOrigin + performance.now(), what, ...more });
  let it;
  Object.defineProperty(window, 'browser', { configurable: true, get: () => it, set(v) {
    it = v;
    const { engine } = v;
    const [add, flush] = [engine.addPort.bind(engine), engine.flush.bind(engine)];
    engine.addPort = (name, port) => add(name, Object.fromEntries(Object.entries(port).map(([k, f]) => [k, (...a) => { const out = f(...a); say(k, { source: name, a, out }); return out; }])));
    engine.flush = (id) => { const out = flush(id); if (out) say('flush', { id, out }); return out; };
  } });
});
const wire = [];
context.on('page', (page) => page.on('websocket', (ws) => {
  ws.on('framesent', ({ payload }) => { const m = JSON.parse(payload); wire.push({ at: Date.now(), way: 'sent', ...m }); });
  ws.on('framereceived', ({ payload }) => { const m = JSON.parse(payload); wire.push({ at: Date.now(), way: 'came', ...m }); });
}));
const p = await person(context, { ...world.mira, one: true, shut: true, strip: true, shots: process.argv[2] });
const { page } = p;
await p.go(`${source}|`);
await p.until((s) => window.browser.world.map(`${s}|`)?.things.length >= 2, source, 15000);
const id = `${source}|Poll`;
const mark = async () => { await page.evaluate(() => { window.crossed.length = 0; }); wire.length = 0; return Date.now(); };
/** As a tree is written, but on one line. */
const text = (t) => (typeof t === 'string' ? text(JSON.parse(t)) : !t ? 'nothing' : `${t[0]}${t[1] === null ? '' : ` ${t[2] ? `<${t[1]}>` : JSON.stringify(t[1])}`}${t[3].length ? ` ( ${t[3].map(text).join(', ')} )` : ''}`);
const tell = async (t0) => {
  const lines = (await page.evaluate(() => window.crossed)).filter((c) => c.what === 'flush' || c.source === source).map((c) => ({ at: c.at, say: c.what === 'flush' ? `ENGINE patches of session ${c.id}: ${c.out}` : c.what === 'open' ? `PORT   open(${JSON.stringify(c.a[0])}, ${c.a[1] ? text(c.a[1]) : 'nothing'})\n         → ${text(c.out)}` : c.what === 'act' ? `PORT   act(${text(c.a[0])})\n         → ${text(c.out)}` : `PORT   changes(${c.a[0]})\n         → ${JSON.stringify(((j) => [j[0], j[1].map(([a, t, g]) => [a, t ? text(t) : null, ...(g === undefined ? [] : [g])])])(JSON.parse(c.out)))}` }));
  for (const w of wire) if (w.way === 'sent' ? /model|mutate|subject/i.test(w.type) : w.type?.startsWith('link-') || wire.some((s) => s.way === 'sent' && s.id === w.id && /model|mutate|subject/i.test(s.type))) lines.push({ at: w.at, say: `WIRE   ${w.way} ${JSON.stringify(w.way === 'sent' ? { id: w.id, type: w.type, params: w.params } : Object.fromEntries(Object.entries(w).filter(([k]) => !['at', 'way'].includes(k))))}` });
  let last = '';
  for (const l of lines.sort((a, b) => a.at - b.at)) { const short = l.say.slice(0, Number(process.env.MOST ?? 6000)); if (short !== last) console.log(`+${Math.round(l.at - t0)} ms  ${short}`); last = short; }
};

console.log('==== the view is opened ====');
let t0 = await mark();
await page.evaluate((i) => window.browser.map.show(i), id);
const box = page.locator(`.map-place[data-id="${id}"]`);
for (let i = 0; i < 5 && !(await box.count()); i++) { await page.evaluate(() => window.browser.plane.zoomBy(1.4)); await p.settle(1400); }
if (!(await box.count())) {
  // On a map of all things a kind has no place: the level of the kind is mounted by itself, as the page does it.
  await page.evaluate((i) => { const el = Object.assign(document.createElement('div'), { id: 'traced', style: 'position:fixed;left:190px;top:90px;width:1060px;height:760px;overflow:auto;z-index:50' }); document.querySelector('#app').append(el); const w = window.browser.world; window.traced = w.mountPlace({ id: i, view: 'polls', card: false }, el, () => {}); window.traced.setLive(true); }, id);
} else await box.locator('.switch button[data-to=view]').evaluate((e) => e.click());
const root = (await box.count()) ? `.map-place[data-id="${id}"] .live` : '#traced';
await page.waitForFunction((r) => /yes · 1/.test(document.querySelector(r)?.innerText ?? ''), root, { timeout: 10000 });
await page.waitForTimeout(400);
await tell(t0);
console.log('in the page:', await page.locator(root).evaluate((e) => e.innerHTML.replace(/<!--.*?-->/g, '').slice(0, 5000)));
await p.shot('polls');

console.log('\n==== Mira presses “yes” ====');
t0 = await mark();
await page.locator(`${root} we-button`, { hasText: 'yes ·' }).first().click();
await page.waitForFunction((r) => /yes · 2/.test(document.querySelector(r)?.innerText ?? ''), root, { timeout: 10000 });
await page.waitForTimeout(700);
await tell(t0);

console.log('\n==== Yuki, at the other node, writes a new question ====');
t0 = await mark();
const yuki = new Ad4mClient(world.yuki.url, world.yuki.admin);
await (await yuki.perspective.byUUID(world.questions.yuki)).mutate([{ op: 'create', class: 'Poll', id: `work://swing-${t0.toString(36)}`, values: { question: 'A swing by the pond?', status: 'open' } }]);
await page.waitForFunction((r) => /swing/.test(document.querySelector(r)?.innerText ?? ''), root, { timeout: 15000 });
await page.waitForTimeout(500);
await tell(t0);
console.log('errors:', p.errors);
await browser.close();
process.exit(0);
