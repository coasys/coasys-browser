/**
 * A space looks the same at everybody: people say "the violet one". Two nodes that know nothing of each other but the link server
 * between them, over the world of `people-world.mjs`. Compared are the colour, the ground, the orb and the picture of the ground.
 *
 *   AD4M_WORLD=… PORT=… node scripts/check-same.mjs [folder for pictures]
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const { Literal, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const at = { mira: new Ad4mClient(world.mira.url, world.mira.admin), yuki: new Ad4mClient(world.yuki.url, world.yuki.admin) };
const browser = await launch();
const open = async (who) => person(await browser.newContext({ viewport: { width: 1280, height: 720 } }), { ...world[who], shots: process.argv[2], name: `${who}-`, shut: true });
const [mira, yuki] = [await open('mira'), await open('yuki')];

/** What one sees of a place from inside it, and from Home. */
const inside = async (p, source) => {
  await p.go(`${source}|`);
  await p.settle(500);
  return p.page.evaluate((id) => {
    const g = document.querySelector('.ground .of-space:last-child');
    const { hue } = window.browser.world.label(id);
    return { hue, tint: g.dataset.tint, x: g.style.getPropertyValue('--gx'), y: g.style.getPropertyValue('--gy'), orb: window.browser.world.sameId(id), bar: [...document.querySelectorAll('.bar we-avatar')].map((a) => a.hash ?? a.getAttribute('hash')).find((h) => h?.endsWith('|')) };
  }, `${source}|`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- one without a record of itself: made and shared by some other program ----
const garden = [await inside(mira, sourceOf(world.mira, world.garden.uuid)), await inside(yuki, sourceOf(world.yuki, world.garden.yuki))];
ok('a shared space without a record of itself looks the same at who made it and at another node', garden[0].tint && garden[0].bar === garden[0].orb && same(...garden), garden);
await mira.shot('garden');
await yuki.shot('garden');

// ---- one that was mine first, and has the record the browser writes at sharing ----
for (const name of ['Violet one', 'Another one']) {
  const { uuid } = await at.mira.perspective.add(name);
  const M = sourceOf(world.mira, uuid);
  await mira.until((s) => window.browser.world.has(`${s}|`), M, 15000);
  const mine = await inside(mira, M);
  const lang = await at.mira.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await at.mira.neighbourhood.publishFromPerspective(uuid, lang.address, new Perspective([]));
  const id = `ad4m://obj/${randomUUID()}`;
  const said = (predicate, word) => ({ source: id, predicate, target: Literal.from(word).toUrl() });
  await at.mira.perspective.addLinks(uuid, [{ source: id, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', name), said('we://uuid', uuid), said('we://url', url.replace('neighbourhood://', ''))]);
  await mira.until((s) => window.browser.world.tree(`${s}|`)?.[0] === 'NEIGHBOURHOOD', M, 15000);
  await mira.settle(1500);
  const shared = await inside(mira, M);
  ok(`${name}: shared, it looks to its maker as it did before`, same(mine, shared), [mine, shared]);
  const Y = sourceOf(world.yuki, (await at.yuki.neighbourhood.joinFromUrl(url)).uuid);
  ok(`${name}: who joins finds its name`, await yuki.until(([s, n]) => window.browser.world.has(`${s}|`) && window.browser.world.label(`${s}|`).name === n, [Y, name], 40000));
  const theirs = await inside(yuki, Y);
  ok(`${name}: and it looks to them as it does to its maker, though its uuid is another one there`, M.split('/')[1] !== Y.split('/')[1] && same(theirs, shared), [theirs, shared]);
  await mira.shot(name.split(' ')[0].toLowerCase());
  await yuki.shot(name.split(' ')[0].toLowerCase());
  await yuki.page.reload();
  await yuki.until((s) => window.browser?.world.has(`${s}|`), Y, 20000);
  ok(`${name}: after a start too`, same(await inside(yuki, Y), shared), shared);
}
ok('no errors in either page', !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
await browser.close();
Object.values(at).forEach((c) => c.close());
end();
