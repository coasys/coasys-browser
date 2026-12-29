/**
 * What a call says at a node with no model: neither the speech nor the language model of Yuki's node is there. Last of the
 * checks over `people-world.mjs`, for it takes them away.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-nomodel.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const admin = new Ad4mClient(world.yuki.url, world.yuki.admin);
for (const m of await admin.ai.getModels()) await admin.ai.removeModel(m.id);
const browser = await launch();
const yuki = await person(await browser.newContext({ viewport: { width: 1500, height: 950 }, permissions: ['camera', 'microphone'] }), { ...world.yuki, shots: process.argv[2], name: 'yuki-', shut: true });
await yuki.go(`${sourceOf(world.yuki, world.team.yuki)}|`);
await yuki.until(() => document.querySelector('.bar [data-call]')?.textContent.trim() === 'Call', null, 40000);
await yuki.page.locator('.bar [data-call]').click();
await yuki.until(() => window.browser.calls.where, null, 15000);
const where = await yuki.at();
await yuki.page.locator('.call [data-do=find]').click();
const text = () => yuki.page.locator('.call').innerText();
ok('no speech model: it says so, and that the others are still written down', await yuki.until(() => /no speech model yet.*What you say is not written down/s.test(document.querySelector('.call').innerText), null, 15000), await text());
ok('no language model: it says so too', await yuki.until(() => /no language model/.test(document.querySelector('.call [data-no]')?.innerText ?? ''), null, 15000), await text());
await yuki.settle();
ok('“Interpret” does not move the map', (await yuki.at()) === where, [where, await yuki.at()]);
ok('and how to get a language model is offered, as for speech', await yuki.until(() => /Set up a language model/.test(document.querySelector('.call [data-do=setupModel]')?.innerText ?? ''), null, 8000), await text());
await yuki.shot('80-no-models');
await yuki.page.locator('.call [data-do=setup]').click();
await yuki.settle();
const area = () => yuki.page.locator('.frame.current .sheet nav [aria-current=true] .blabel').innerText().catch(() => '');
ok('and leads to “AI & connections”, where models are set up', (await yuki.at()).endsWith('/node|') && (await yuki.until(() => /Where models run/.test(document.querySelector('.frame.current .sheet main')?.innerText ?? ''), null, 8000)) && (await area()) === 'AI & connections', [await yuki.at(), await area()]);
await yuki.shot('81-setup');
// Already on that page, at another part of it: the same press brings the part.
await yuki.page.locator('.frame.current .sheet nav button', { hasText: 'Overview' }).click();
await yuki.page.locator('.call [data-do=setupModel]').dispatchEvent('click');
ok('also when one is on the page of the node already', await yuki.until(() => document.querySelector('.frame.current .sheet nav [aria-current=true] .blabel')?.textContent === 'AI & connections', null, 5000), await area());
await yuki.page.locator('.call [data-leave]').click();
await yuki.page.waitForTimeout(1000);
await browser.close();
end();
