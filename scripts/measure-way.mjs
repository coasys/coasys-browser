/**
 * The way from the home into a place and out again: how long it takes, how many pictures are lost, and whether one of them is nearly empty.
 * Over a small place and a big one, shared and private. It counts time: nothing else may run beside it. About forty seconds.
 *
 *   PORT=… node scripts/measure-way.mjs [folder for the pictures of the way] [--json]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { put } from './home-places.mjs';
import { launch, person } from './lib.mjs';

/** A place with so many things, each fifth of them holding the next four. */
const big = (id, kind, name, n) => `${kind} ${id}\n  NAME "${name}"\n  COLOUR 150\n  ME did:x:me\n${kind === 'NEIGHBOURHOOD' ? '  MEMBER did:x:jo ( NAME "Jo" )\n  MEMBER did:x:lev ( NAME "Lev" )\n  SYNC in-order\n' : ''}  DNA\n    MAY ( VALUE create, VALUE edit, VALUE place )\n    SHAPE\n      NAME Thing\n      LABEL "thing"\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n      PROPERTY ( NAME in, TYPE Thing )\n  GROUP\n    OF Thing\n${Array.from({ length: n }, (_, i) => `    RECORD ${id}-${i} ( title "Thing number ${i}"${i % 5 ? `, in ${id}-${i - (i % 5)}` : ''}, BY did:x:me, AT 2026-12-${String(1 + (i % 27)).padStart(2, '0')}T10:00:00Z )`).join('\n')}\n`;

/** `{ [place]: { in, out: { ms, frames, p95, late, thin } } }`: `thin` is the emptiest picture against the emptier end of the way, 1 is as full. */
/** `beside`: each way is also gone as it was before the land moved, for the difference (`was`). */
export async function measureWay(browser, shots, { tries = 4, places: which, beside = false } = {}) {
  const page = (await person(await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }), { shut: true })).page;
  await page.evaluate(() => localStorage.setItem('ways', 'one'));
  await page.reload();
  await page.waitForFunction(() => window.browser?.plane.settled());
  await put(page, 12, 'https://host.example');
  await page.evaluate((list) => { const { world } = window.browser; for (const [id, t] of list) world.hold(id, t); world.connect([...world.land.stays.filter((s) => !s.far).map((s) => s.id.slice(0, -1)), ...list.map(([id]) => id)], ['carrier'], 'carrier|Place'); }, [['bigshared', big('bigshared', 'NEIGHBOURHOOD', 'Big and shared', 650)], ['bigown', big('bigown', 'PERSPECTIVE', 'Big and mine', 650)]]);
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page);
  let seen = [];
  cdp.on('Page.screencastFrame', (f) => { seen.push({ size: f.data.length, data: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  const go = async (to, before = false) => {
    if (beside) await page.evaluate((old) => { const { plane, mySide } = window.browser; window.pace ??= plane.pace; plane.pace = old ? undefined : window.pace; if (old) mySide.sail = () => {}; else delete mySide.sail; }, before);
    const it = await page.evaluate((path) => new Promise((done) => {
      const ticks = [];
      let last = 0;
      let on = true;
      const f = (t) => { if (last) ticks.push(t - last); last = t; if (on) requestAnimationFrame(f); };
      requestAnimationFrame(f);
      const t0 = performance.now();
      void window.browser.plane.go(path).then(() => { const ms = performance.now() - t0; setTimeout(() => { on = false; done({ ms, ticks }); }, 60); });
    }), to);
    await page.waitForFunction(() => window.browser.plane.settled());
    await page.waitForTimeout(500);
    return it;
  };
  const sum = (runs) => { const t = runs.flatMap((r) => r.ticks).sort((a, b) => a - b); const m = runs.map((r) => r.ms).sort((a, b) => a - b); return { ms: Math.round(m[m.length >> 1]), frames: t.length, p95: Number(t[Math.floor(t.length * 0.95)].toFixed(1)), late: t.filter((x) => x > 25).length }; };
  const out = {};
  const { mine, shared } = await page.evaluate(() => { const { stays } = window.browser.world.land; return { mine: stays.find((s) => s.side === 'mine' && !s.id.startsWith('big')).id, shared: stays.find((s) => s.side === 'out' && !s.far && !s.id.startsWith('big')).id }; });
  for (const [name, id] of [['shared', shared], ['private', mine], ['big shared', 'bigshared|'], ['big private', 'bigown|']].filter(([n]) => !which || which.includes(n))) {
    const runs = { in: [], out: [] };
    const old = { in: [], out: [] };
    // Once for nothing: what is drawn for the first time is another thing than the way.
    for (let i = 0; i <= (beside ? 0 : tries); i++) for (const way of ['in', 'out']) { const r = await go(way === 'in' ? ['home', id] : ['home']); if (i) runs[way].push(r); }
    if (beside) for (let i = 0; i < tries; i++) for (const before of [true, false]) for (const way of ['in', 'out']) (before ? old : runs)[way].push(await go(way === 'in' ? ['home', id] : ['home'], before));
    out[name] = { in: sum(runs.in), out: sum(runs.out) };
    if (beside) for (const way of ['in', 'out']) out[name][way].was = sum(old[way]).ms;
    // The pictures are taken on a way of their own: taking them costs time.
    for (const way of ['in', 'out']) {
      seen = [];
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, everyNthFrame: 1 });
      await page.waitForTimeout(200);
      await go(way === 'in' ? ['home', id] : ['home']);
      await cdp.send('Page.stopScreencast');
      const ends = Math.min(seen[0].size, seen.at(-1).size);
      out[name][way].thin = Number((Math.min(...seen.map((s) => s.size)) / ends).toFixed(2));
      out[name][way].pictures = seen.length;
      if (shots) { mkdirSync(shots, { recursive: true }); seen.forEach((s, i) => writeFileSync(`${shots}/${name.replace(' ', '-')}-${way}-${String(i).padStart(2, '0')}.jpg`, Buffer.from(s.data, 'base64'))); }
    }
  }
  await page.context().close();
  return out;
}
if (process.argv[1]?.endsWith('measure-way.mjs')) {
  const browser = await launch();
  const all = await measureWay(browser, process.argv.slice(2).find((a) => !a.startsWith('--')));
  await browser.close();
  if (process.argv.includes('--json')) console.log(JSON.stringify(all));
  else for (const [name, w] of Object.entries(all)) for (const way of ['in', 'out']) console.log(`${name.padEnd(12)} ${way.padEnd(3)} ${w[way].ms} ms, 95 % of the pictures within ${w[way].p95} ms, ${w[way].late} of ${w[way].frames} late, emptiest ${w[way].thin}`);
}
