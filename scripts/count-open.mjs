/**
 * What is asked of the executor when somebody opens a place: every message on each line of the page, how often it went out, how large the
 * answers were, and after how long the map had all of it. Once with 40 things and once with 650, of the same kind and form.
 * Each time in a new page, that has done nothing before but show the home.
 * Which of the two lines a message is on is seen by its id: `node/rpc.ts` counts them as `n1`, `n2` and so on.
 *
 * What was written in the last day before one was there last is asked for too (`since.ts`), and in a world that was just made that is
 * everything. So with DAYS=3 the clock of the page is three days on, and nothing new was written.
 *
 *   AD4M_WORLD=… PORT=… [DAYS=3] [SAY=1] node scripts/count-open.mjs [rounds]       after `people-world.mjs` and `world-readme.mjs forty many`
 */
import { readFileSync } from 'node:fs';
import { launch, person, sourceOf } from './lib.mjs';
process.env.WAYS = 'one';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const rounds = Number(process.argv[2] ?? 3);
const browser = await launch();
const middle = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];

async function once(place, n) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  if (process.env.DAYS) await context.addInitScript((ms) => { const Real = Date; window.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + ms); } static now() { return Real.now() + ms; } }; }, Number(process.env.DAYS) * 86_400_000);
  const sent = new Map();
  const seen = [];
  let on = false;
  context.on('page', (page) => page.on('websocket', (ws) => {
    ws.on('framesent', ({ payload }) => { const { id, type, params } = JSON.parse(payload); const one = { type, params, by: /^n\d+$/.test(id) ? 'node' : 'reader', on, bytes: 0 }; sent.set(`${ws.url().split('?')[0]} ${/^n\d+$/.test(id) ? 'n' : 'r'} ${id}`, one); if (on) seen.push(one); });
    ws.on('framereceived', ({ payload }) => { const { id } = JSON.parse(payload); const one = id !== undefined && sent.get(`${ws.url().split('?')[0]} ${/^n\d+$/.test(id) ? 'n' : 'r'} ${id}`); if (one) one.bytes += Buffer.byteLength(payload); });
  }));
  const p = await person(context, { ...world.mira, one: true, shut: true, strip: true });
  await p.settle(2500);
  const before = await p.page.evaluate(() => ({ ...window.browser.traffic.sent }));
  on = true;
  const level = `${sourceOf(world.mira, place.uuid)}|`;
  const t0 = Date.now();
  await Promise.all([p.go(level), p.until((x) => window.browser.world.map(window.browser.plane.current)?.things.length >= x, n, 60000)]);
  const ms = Date.now() - t0;
  // What comes a moment later belongs to it too. What goes on by the clock does not stop: so it is cut here.
  await p.page.waitForTimeout(Math.max(0, 5000 - (Date.now() - t0)));
  on = false;
  await p.page.waitForTimeout(300);
  const after = await p.page.evaluate(() => ({ ...window.browser.traffic.sent }));
  const out = { ms, seen, traffic: Object.fromEntries(Object.entries(after).map(([k, v]) => [k, v - (before[k] ?? 0)]).filter(([, v]) => v)) };
  await context.close();
  return out;
}
for (const [key, n] of [['forty', 40], ['many', 650]]) {
  const all = [];
  for (let i = 0; i < rounds; i++) all.push(await once(world[key], n));
  console.log(`\n${n} things: on the map after ${all.map((a) => a.ms).join(', ')} ms`);
  for (const by of ['reader', 'node']) {
    const types = [...new Set(all.flatMap((a) => a.seen.filter((s) => s.by === by).map((s) => s.type)))].sort();
    for (const type of types) {
      const each = all.map((a) => a.seen.filter((s) => s.by === by && s.type === type));
      console.log(`  ${by.padEnd(7)}${type.padEnd(34)} ${each.map((e) => e.length).join('/').padEnd(10)} ${(middle(each.map((e) => e.reduce((s, x) => s + x.bytes, 0))) / 1000).toFixed(1)} kB`);
    }
    const sum = all.map((a) => a.seen.filter((s) => s.by === by));
    console.log(`  ${by}: ${middle(sum.map((s) => s.length))} messages, ${(middle(sum.map((s) => s.reduce((t, x) => t + x.bytes, 0))) / 1000).toFixed(1)} kB`);
  }
  console.log('  reader.ts traffic:', JSON.stringify(all.at(-1).traffic));
  if (process.env.SAY) for (const s of all.at(-1).seen) console.log('   ', s.by, s.type, s.bytes, JSON.stringify(s.params)?.slice(0, 330));
}
await browser.close();
