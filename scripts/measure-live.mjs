/**
 * What a busy space costs the page and the executor: one shape with 1,000 records, somebody else writing
 * into it all the time, and this page looking at it, through a template and as circles.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/measure-live.mjs [--records=1000] [--rate=20] [--seconds=30]
 *
 * Over the throwaway world of `ad4m-world.mjs`; it adds the missing records to its Tool Library itself.
 * With `--subscribe` the executor follows the questions itself (`trial.live` in `reader.ts`): the same page, the other way.
 * `rate` is link events per second, counted by a client outside the page and printed.
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, launch, person, poll } from './lib.mjs';
const opt = (n, d) => Number(process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d);
const [records, rate, seconds] = [opt('records', 1000), opt('rate', 20), opt('seconds', 30)];
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const outside = new Ad4mClient(world.url, world.admin);
const T = world.spaces.tools.uuid;
const space = await outside.perspective.byUUID(T);
const count = async () => (await outside.perspective.modelQuery(T, 'tool://Item', JSON.stringify({ limit: 0, count: true }))).totalCount;
for (let have = await count(); have < records; have = await count())
  await space.mutate(Array.from({ length: Math.min(100, records - have) }, (_, i) => ({ op: 'create', class: 'Item', id: `tool://many-${have + i}`, values: { name: `Tool ${have + i}`, category: 'garden', condition: 'good', owner: world.me, description: 'One of many.' } })), { returns: { kind: 'none' } });

let events = 0;
for (const e of ['link-added', 'link-removed', 'link-updated']) outside.on(e, () => events++, { perspective: T });
/** Seconds of processor time the executor has used. */
const cpu = () => { const f = readFileSync(`/proc/${world.pid}/stat`, 'utf8').replace(/^.*\) /, '').split(' '); return (Number(f[11]) + Number(f[12])) / 100; };

const browser = await launch();
for (const mode of ['view', 'data']) {
  const p = await person(await browser.newContext({ viewport: { width: 1600, height: 900 } }), { url: world.url, token: world.token, query: process.argv.includes('--subscribe') ? 'subscribe=1&' : '' });
  let bytes = 0;
  const cdp = await p.page.context().newCDPSession(p.page);
  await cdp.send('Network.enable');
  cdp.on('Network.webSocketFrameReceived', (e) => (bytes += e.response.payloadData.length));
  await cdp.send('Performance.enable');
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize').value / 1e6; };
  const busy = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])).TaskDuration;
  const level = await p.page.evaluate((u) => window.browser.world.links('home').map((l) => l.child).find((i) => i.endsWith(`${u}|`)), T);
  await p.go(level);
  await p.page.evaluate(([i, m]) => { window.browser.world.setMode(i, m); window.browser.plane.refresh(); }, [level, mode]);
  if (mode === 'data') await p.go(level, `${level}Item`);
  await p.settle(3000);
  // How late the page answers: what somebody who types would feel.
  await p.page.evaluate(() => { const late = (window.late = []); let t = performance.now(); setInterval(() => { const now = performance.now(); late.push(now - t - 10); t = now; }, 10); });
  // The newest record is on both: it is what is written to.
  const shown = [];
  const id = `tool://many-${records - 1}`;
  const [e0, c0, t0, b0, h0, n0] = [events, cpu(), Date.now(), await busy(), await heap(), p.wire.length];
  bytes = 0;
  let turn = 0;
  let per = 1;
  while (Date.now() - t0 < seconds * 1000) {
    const at = Date.now();
    const before = events;
    // Different records, as several people would; every twentieth is the one that is watched.
    const watched = turn % 20 === 0;
    const text = `AA ${turn}.`;
    await space.mutate([{ op: 'update', class: 'Item', id: watched ? id : `tool://many-${50 + ((turn * 37) % 900)}`, set: { name: text } }]);
    if (watched && mode === 'view') void p.until((t) => document.querySelector('.frame.current .rect')?.textContent.includes(t), text, 9000).then((ok) => shown.push(ok ? Date.now() - at : Infinity));
    turn++;
    // As many writes as make `rate` events.
    per = Math.max(1, events - before) * 0.2 + per * 0.8;
    await new Promise((r) => setTimeout(r, Math.max(0, t0 + (events - e0) * (1000 / rate) - Date.now())));
  }
  const took = (Date.now() - t0) / 1000;
  const [e1, c1, b1] = [events, cpu(), await busy()];
  const asked = {};
  for (const w of p.wire.slice(n0)) asked[w.type] = (asked[w.type] ?? 0) + 1;
  const late = (await p.page.evaluate(() => window.late)).sort((a, b) => a - b);
  await poll(() => false, 1500);
  const h1 = await heap();
  shown.sort((a, b) => a - b);
  console.log(JSON.stringify({
    mode, records: await count(), 'link events/s': +((e1 - e0) / took).toFixed(1), seconds: +took.toFixed(1),
    asked, 'MB received': +(bytes / 1e6).toFixed(2), 'page busy %': +((100 * (b1 - b0)) / took).toFixed(1), 'executor busy %': +((100 * (c1 - c0)) / took).toFixed(1),
    'page answers late, ms': { p95: +late[Math.floor(late.length * 0.95)].toFixed(0), worst: +late.at(-1).toFixed(0) },
    'heap MB': [+h0.toFixed(1), +h1.toFixed(1)], 'write to screen, ms': shown.length ? { median: shown[Math.floor(shown.length / 2)], worst: shown.at(-1), of: shown.length } : undefined, errors: p.errors.length,
  }));
  await p.page.context().close();
}
await browser.close();
outside.close();
process.exit(0);
