/**
 * The things of a level stand beside the window of a call, and not behind it: with many of them, before and after it opens,
 * in each of its sizes, and in windows of other widths. Over `people-world.mjs` and `world-coasys.mjs`.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-beside.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const mira = new Ad4mClient(world.mira.url, world.mira.admin);
const team = (await mira.perspective.all()).find((p) => p.uuid === world.team.uuid);
await team.mutate(['Order the plants', 'Mend the gate', 'Call the nursery', 'Paint the fence', 'Clear the shed', 'Sharpen the saw', 'Turn the compost'].map((title, i) => ({ op: 'create', class: 'we://TaskBlock', id: `work://beside-${i}-${Date.now()}`, values: { title } })));
const browser = await launch();
for (const width of [1500, 1280, 1900]) {
  const p = await person(await browser.newContext({ viewport: { width, height: 900 }, permissions: ['camera', 'microphone'] }), { ...world.mira, shots: process.argv[2], name: `beside-${width}-`, shut: true });
  const at = sourceOf(world.mira, world.team.uuid);
  await p.go(`${at}|`, `${at}|TaskBlock`);
  await p.until(() => /^(Call|Join)/.test(document.querySelector('.bar [data-call]')?.textContent.trim()), null, 40000);
  const covered = () => p.page.evaluate(() => { const c = document.querySelector('.call').getBoundingClientRect(); const { plane } = window.browser; const all = [...document.querySelectorAll('.frame')].filter((f) => f.dataset.path.startsWith(`${plane.currentPath.join('/')}/`)).map((f) => f.querySelector(':scope > .disc').getBoundingClientRect()).filter((r) => r.width > 20); return { all: all.length, behind: all.filter((r) => r.x < c.right && r.right > c.x && r.y < c.bottom && r.bottom > c.y).length, out: all.filter((r) => r.right > innerWidth + 1).length }; });
  await p.page.locator('.bar [data-call]').click();
  await p.page.waitForSelector('.call [data-leave]', { state: 'visible' });
  await p.settle(900);
  for (const size of ['middle', 'small']) {
    if (size === 'small') await p.page.locator('.call [data-do=smaller]').click(), await p.settle(900);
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
