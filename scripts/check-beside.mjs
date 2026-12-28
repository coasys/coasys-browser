/**
 * The things of a level stand beside the window of a call, and not behind it: with many of them, before and after it opens,
 * in each of its sizes, and in windows of other widths. Over `people-world.mjs` and `world-coasys.mjs`.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-beside.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, poll, launch, person, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const mira = new Ad4mClient(world.mira.url, world.mira.admin);
const team = (await mira.perspective.all()).find((p) => p.uuid === world.team.uuid);
await team.mutate(['Order the plants', 'Mend the gate', 'Call the nursery', 'Paint the fence', 'Clear the shed', 'Sharpen the saw', 'Turn the compost'].map((title, i) => ({ op: 'create', class: 'we://TaskBlock', id: `work://beside-${i}-${Date.now()}`, values: { title } })));
// A talk of a minute, as We writes it: a call with what was spoken as texts under it, and one text that somebody typed.
const talk = `work://talk-${Date.now()}`;
await team.mutate([{ op: 'create', class: 'we://CollectionBlock', id: talk, values: { kind: 'call', mode: 'feed' } }]);
const typed = (await mira.perspective.modelQuery(world.team.uuid, 'we://TextBlock', '{}')).instances.filter((t) => t.source !== 'spoken').length;
await team.mutate(Array.from({ length: 25 }, (_, i) => ({ op: 'create', class: 'we://TextBlock', id: `${talk}/${i}`, values: { text: `Line ${i} of the talk`, source: 'spoken' }, parent: { id: talk, relation: 'children', model: 'we://CollectionBlock' } })));
await team.mutate([{ op: 'create', class: 'we://TextBlock', id: `${talk}/typed`, values: { text: 'A text of the place', source: 'typed' } }]);
const browser = await launch();
for (const width of [1500, 1280, 1900]) {
  const p = await person(await browser.newContext({ viewport: { width, height: 900 }, permissions: ['camera', 'microphone'] }), { ...world.mira, shots: process.argv[2], name: `beside-${width}-`, shut: true });
  const at = sourceOf(world.mira, world.team.uuid);
  await p.go(`${at}|`, `${at}|TaskBlock`);
  await p.until(() => /^(Call|Join)/.test(document.querySelector('.bar [data-call]')?.textContent.trim()), null, 40000);
  const count = () => p.page.evaluate((s) => window.browser.world.port.open(s, 'TextBlock')?.[3].find((c) => c[0] === 'COUNT')?.[1], at);
  ok('what was spoken in a call is not among the texts of the place', await poll(async () => (await count()) === typed + 1, 10000), [await count(), typed + 1]);
  const covered = () => p.page.evaluate(() => { const c = document.querySelector('.call').getBoundingClientRect(); const { plane } = window.browser; const all = [...document.querySelectorAll('.frame')].filter((f) => f.dataset.path.startsWith(`${plane.currentPath.join('/')}/`)).map((f) => f.querySelector(':scope > .disc').getBoundingClientRect()).filter((r) => r.width > 20); return { all: all.length, behind: all.filter((r) => r.x < c.right && r.right > c.x && r.y < c.bottom && r.bottom > c.y).length, out: all.filter((r) => r.right > innerWidth + 1).length }; });
  await p.page.locator('.bar [data-call]').click();
  await p.page.waitForSelector('.call [data-leave]', { state: 'visible' });
  await p.settle(900);
  for (const size of ['middle', 'small']) {
    if ((await p.page.evaluate(() => document.querySelector('.call').dataset.size)) !== size) await p.page.locator('.call [data-do=smaller]').click();
    await p.until((s) => document.querySelector('.call').dataset.size === s, size), await p.settle(900);
    const now = await covered();
    ok(`${width} wide, the call ${size}: none of the ${now.all} things is behind it or out of the window`, now.all >= 5 && now.behind === 0 && now.out === 0, now);
    await p.shot(size);
  }
  await p.page.locator('.call [data-leave]').click();
  await p.settle(900);
  ok('after it the things have the whole width again', await p.page.evaluate(() => { const { plane } = window.browser; const x = [...document.querySelectorAll('.frame')].filter((f) => f.dataset.path.startsWith(`${plane.currentPath.join('/')}/`)).map((f) => f.querySelector(':scope > .disc').getBoundingClientRect()).filter((r) => r.width > 20); const mid = (Math.min(...x.map((r) => r.x)) + Math.max(...x.map((r) => r.right))) / 2; return Math.abs(mid - innerWidth / 2) < innerWidth * 0.12; }));
  ok('no mistakes on the page', !p.errors.length, p.errors);
  await p.page.waitForTimeout(1500);
  await p.page.close();
}
await browser.close();
end();
