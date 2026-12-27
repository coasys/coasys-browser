/** 600 things on a level: what it takes to place them, and the frames of a zoom. `node scripts/measure-crowd.mjs` over `scripts/serve.sh`. */
import { launch, person } from './lib.mjs';
const N = 600;
const tree = (room) => `NEIGHBOURHOOD crowd
  NAME "Crowd"
  DNA
    MAY ( VALUE create, VALUE place )
    SHAPE
      NAME Job
      ARRANGE ( MODE tree, FOLLOW ( REL Job.of, DEPTH 3 ), ROOM ${room} )
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME of, SHAPE Job )
  GROUP
    OF Job
${Array.from({ length: N }, (_, i) => `    RECORD j${i} ( title "Job ${i}"${i % 4 ? `, of <j${i - 1}>` : ''}, AT 2026-01-01T${9999 - i} )`).join('\n')}
`;
const browser = await launch();
for (const [room, mode] of [[40, 'tree'], [40, 'grow'], [600, 'tree'], [600, 'grow']]) {
  const p = await person(await browser.newContext({ viewport: { width: 1600, height: 900 } }), {});
  await p.page.evaluate((t) => window.browser.world.hold('crowd', t), tree(room).replace('MODE tree', `MODE ${mode}`));
  await p.go('crowd|');
  const placed = await p.page.evaluate(() => { const { world } = window.browser; const draw = world.onChange; world.onChange = undefined; world.tidy('crowd|Job'); const t = performance.now(); const n = world.links('crowd|Job').length; const ms = performance.now() - t; world.onChange = draw; return [n, ms]; });
  const more = await p.page.evaluate(() => { const { world } = window.browser; const draw = world.onChange; world.onChange = undefined; for (let i = 0; i < 20; i++) world.port.send('crowd', 'Job', 'create', { title: `New ${i}` }); const t = performance.now(); world.links('crowd|Job'); const ms = performance.now() - t; world.onChange = draw; return ms; });
  await p.page.evaluate(() => (window.browser.motions.length = 0));
  for (let i = 0; i < 6; i++) { await p.go('crowd|', 'crowd|Job'); await p.go('crowd|'); }
  const { list, after } = await p.page.evaluate(() => ({ list: window.browser.motions.flatMap((m) => m.frames), after: window.browser.motions.map((m) => Math.max(...m.after)) }));
  list.sort((a, b) => a - b);
  const drop = list.reduce((s, ms) => s + Math.max(0, Math.round(ms / (1000 / 60)) - 1), 0);
  console.log(`${mode}, room ${room}: ${placed[0]} circles placed in ${placed[1].toFixed(0)} ms, with 20 more ${more.toFixed(0)} ms; ${list.length} frames, median ${list[list.length >> 1].toFixed(1)}, p95 ${list[Math.floor(list.length * 0.95)].toFixed(1)}, worst ${list.at(-1).toFixed(1)}, dropped ${drop}; arrival worst ${Math.max(...after).toFixed(0)} ms${p.errors.length ? ` ERRORS ${p.errors[0]}` : ''}`);
  await p.page.context().close();
}
await browser.close();
