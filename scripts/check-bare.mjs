/**
 * A space one joins while the service that knows the keys of people does not answer: its kinds are held back by the node.
 * The page says so, and has them by itself when the service is back. Over `people-world.mjs`, whose own store it stops for a while.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-bare.mjs [folder for pictures]
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Ad4mClient, counter, launch, person, sourceOf } from './lib.mjs';
const { SHACLShape, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const [lev, yuki, mira] = ['lev', 'yuki', 'mira'].map((n) => new Ad4mClient(world[n].url, world[n].admin));
const store = world.pids.map(([p]) => p).find((p) => { try { return /identity-store/.test(readFileSync(`/proc/${p}/cmdline`, 'utf8')); } catch { return false; } });
const { shapes } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
const by = (await mira.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;
// Lev: whom the other node has not heard of.
const p = await lev.perspective.add('Held back');
await p.registerShapes(shapes.map((s) => SHACLShape.fromJSON(s)));
const lang = await lev.languages.applyTemplateAndPublish(by, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'held' }));
const url = await lev.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
const browser = await launch();
const page = await person(await browser.newContext({ viewport: { width: 1500, height: 900 }, permissions: ['camera', 'microphone'] }), { ...world.yuki, shots: process.argv[2], name: 'yuki-', shut: true });
process.kill(store, 'SIGSTOP');
process.on('exit', () => process.kill(store, 'SIGCONT'));
const { uuid } = await yuki.neighbourhood.joinFromUrl(url);
const here = `${sourceOf(world.yuki, uuid)}|`;
await page.until((i) => window.browser.world.links('home').some((l) => l.child === i), here, 20000);
await page.go(here);
const said = () => page.page.locator('[data-wants]').innerText();
ok('at first it says that it waits for the others, or already why', await page.until(() => /Waiting for|can not check/.test(document.querySelector('[data-wants]').innerText), null, 15000), await said());
ok('then that the node can not check who wrote it', await page.until(() => /can not check yet who wrote it/.test(document.querySelector('[data-wants]').innerText), null, 60000), await said());
await page.settle();
await page.shot('90-held-back');
await page.page.locator('.bar [data-call]').click();
ok('there is no call to begin, and a press says the same', (await page.until(() => /Call: What is in this space has come, but your node can not check yet/.test(document.body.innerText), null, 4000)) && !(await page.page.evaluate(() => window.browser.calls.on)));
process.kill(store, 'SIGCONT');
const t0 = Date.now();
ok('when the service answers again the kinds are there by themselves, and a call', await page.until(() => document.querySelector('[data-wants]').hidden && document.querySelector('.bar [data-call]')?.textContent.trim() === 'Call', null, 120000), [await said(), (await (await yuki.perspective.all()).find((x) => x.uuid === uuid).shapes()).length]);
console.log(`     after ${Math.round((Date.now() - t0) / 1000)} s`);
ok('no mistakes on the page', !page.errors.length, page.errors);
await browser.close();
end();
