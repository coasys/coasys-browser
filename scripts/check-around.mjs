/**
 * Who is where, between separate people at two executors, over the world of `people-world.mjs`.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-around.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const { dids, garden } = world;
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const browser = await launch();
const wide = () => browser.newContext({ viewport: { width: 1500, height: 900 }, permissions: ['camera', 'microphone'] });
const at = { mira: sourceOf(world.mira, garden.uuid), tomas: sourceOf(world.tomas, garden.tomas), yuki: sourceOf(world.yuki, garden.yuki) };
const topic = (n) => [`${at[n]}|`, `${at[n]}|Topic`];
const hedge = (n) => [...topic(n), `${at[n]}|${enc('work://hedge')}`];
const outside = new Ad4mClient(world.mira.url, world.mira.admin);
const before = (await outside.perspective.queryLinks(garden.uuid, {})).length;

const mira = await person(await wide(), { ...world.mira, shots, name: 'mira-', shut: true });
const yuki = await person(await wide(), { ...world.yuki, shots, name: 'yuki-', shut: true });
const row = (p) => p.page.evaluate(() => ({ hidden: document.querySelector('.whohere').hidden, who: [...document.querySelectorAll('.whohere [data-who]')].map((b) => ({ did: b.dataset.who, text: b.innerText.trim().split('\n').pop(), here: b.classList.contains('here'), title: b.title })), text: document.querySelector('.whohere').innerText }));
const faceOn = (p, did, id, ms = 6000) => p.until(([d, i]) => { const { plane } = window.browser; const e = [...document.querySelectorAll('.others .who')].find((x) => x.dataset.did === d); const f = document.querySelector(`.frame[data-path="${CSS.escape(`${plane.currentPath.join('/')}/${i}`)}"] > .disc`); if (!e || !f) return false; const [a, b] = [e.getBoundingClientRect(), f.getBoundingClientRect()]; return a.x >= b.x - 30 && a.x <= b.right && a.y >= b.y && a.y <= b.bottom + 30; }, [did, id], ms);

ok('at the first level nobody is in the row', (await row(mira)).hidden);
// Somebody whose program was killed just before, by another check, is still here for a while.
await mira.until(() => !document.querySelector('.others .who'), null, 30000);
let t0 = Date.now();
await yuki.go(...hedge('yuki'));
ok('somebody in a space of another executor: their face is on its circle, seen from the first level', await faceOn(mira, dids.yuki, `${at.mira}|`));
await mira.settle();
await mira.shot('40-face-from-outside');
await mira.go(`${at.mira}|`);
ok('one level in, on the group they went into, or on the thing where it stands there itself', (await faceOn(mira, dids.yuki, `${at.mira}|Topic`, 2500)) || (await faceOn(mira, dids.yuki, `${at.mira}|${enc('work://hedge')}`)), await row(mira));
await mira.shot('41-face-on-a-group');
await mira.go(...topic('mira'));
ok('and on the thing itself', await faceOn(mira, dids.yuki, `${at.mira}|${enc('work://hedge')}`));
ok('the row says who, by the name they gave themselves, and where', (await row(mira)).who[0]?.text === 'Yuki Tanaka' && /Plant the hedge/.test((await row(mira)).who[0].title), await row(mira));
ok('and she sees me too', await yuki.until((d) => [...document.querySelectorAll('.whohere [data-who]')].some((b) => b.dataset.who === d), dids.mira), await row(yuki));

// pointers
await yuki.go(...topic('yuki'));
ok('on the same level the row says so', await mira.until(() => document.querySelector('.whohere [data-who].here')), await row(mira));
const spot = await yuki.page.evaluate((i) => { const f = [...document.querySelectorAll('.frame')].find((e) => e.dataset.path === `${window.browser.plane.currentPath.join('/')}/${i}`).querySelector('.disc').getBoundingClientRect(); return [f.x + f.width * 0.3, f.y + f.height * 0.6]; }, `${at.yuki}|${enc('work://hedge')}`);
await yuki.page.mouse.move(spot[0] - 40, spot[1] - 40);
await yuki.page.waitForTimeout(150);
t0 = Date.now();
await yuki.page.mouse.move(...spot);
const pointer = await mira.until(([d, i]) => { const e = [...document.querySelectorAll('.others .points')].find((x) => x.dataset.did === d); const f = [...document.querySelectorAll('.frame')].find((x) => x.dataset.path === `${window.browser.plane.currentPath.join('/')}/${i}`)?.querySelector('.disc').getBoundingClientRect(); if (!e || !f) return false; const p = e.getBoundingClientRect(); return Math.abs((p.x - f.x) / f.width - 0.3) < 0.03 && Math.abs((p.y - f.y) / f.height - 0.6) < 0.03; }, [dids.yuki, `${at.mira}|${enc('work://hedge')}`]);
ok('their pointer is at the same spot of the same thing, with their name', pointer && /Yuki/.test(await mira.page.locator('.others .points').innerText()));
console.log(`     after ${Date.now() - t0} ms`);
await mira.shot('42-pointer');

// follow
await mira.page.locator(`.whohere [data-who="${dids.yuki}"]`).click();
ok('one can follow somebody', /Following/.test((await row(mira)).text), await row(mira));
await yuki.go(...hedge('yuki'));
ok('and goes where they go', await poll(async () => (await mira.at()) === `${at.mira}|${enc('work://hedge')}`), await mira.at());
await yuki.go(`${at.yuki}|`);
ok('also out again', await poll(async () => (await mira.at()) === `${at.mira}|`), await mira.at());
await mira.settle();
await mira.shot('43-following');
await mira.page.mouse.move(700, 860);
await mira.page.mouse.wheel(0, 40);
ok('until my own first move', await poll(async () => !/Following/.test((await row(mira)).text)), await row(mira));
await yuki.go(...topic('yuki'));
await mira.page.waitForTimeout(1500);
ok('then I stay', (await mira.at()) === `${at.mira}|`, await mira.at());

// a hosted user sees the main agent of its host, which the online list does not tell it
const tomas = await person(await wide(), { ...world.tomas, shots, name: 'tomas-', shut: true });
await tomas.go(`${at.tomas}|`);
ok('a user of an executor sees its main agent too', await tomas.until((d) => [...document.querySelectorAll('.whohere [data-who]')].some((b) => b.dataset.who === d), dids.mira), await row(tomas));

// not seen
await tomas.page.locator('.whohere .eye').click();
ok('who does not want to be seen is not, at once', await mira.until((d) => ![...document.querySelectorAll('.whohere [data-who]')].some((b) => b.dataset.who === d), dids.tomas), await row(mira));
await tomas.page.locator('.whohere .eye').click();
ok('and again when they want to', await mira.until((d) => [...document.querySelectorAll('.whohere [data-who]')].some((b) => b.dataset.who === d), dids.tomas), await row(mira));
await tomas.go();
ok('who leaves the space is gone at once', await mira.until((d) => ![...document.querySelectorAll('.whohere [data-who]')].some((b) => b.dataset.who === d), dids.tomas, 2000), await row(mira));

// a call, seen from elsewhere
await yuki.go(`${at.yuki}|`);
await yuki.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call'; }, null, 20000);
await yuki.page.locator('.bar [data-call]').click();
await yuki.until(() => window.browser.calls.where);
await mira.go();
ok('a space with a call glows on the first level and says who is in it', await mira.until(() => /Call · Yuki Tanaka/.test(document.querySelector('.others .ringing')?.innerText ?? ''), null, 15000));
ok('the place on the land says it itself, and its card who is in it', await mira.until((i) => { const f = window.browser.plane.element(['home', i]); if (!f?.hasAttribute('data-call') || !/Call · 1/.test(f.querySelector('.under-it').innerText)) return false; window.browser.home.light(i); return /A call is open · Yuki Tanaka/.test(document.querySelector('.land-card').innerText); }, `${at.mira}|`, 20000), await mira.page.evaluate((i) => [window.browser.world.seen(i).call, document.querySelector('.land-card').innerText], `${at.mira}|`));
await mira.settle();
await mira.shot('44-a-call-from-outside');
await mira.page.evaluate(() => window.browser.home.light(undefined));
await yuki.go();
await mira.page.waitForTimeout(500);
ok('who is in a call and looks elsewhere is still in it', await mira.page.locator('.others .ringing').count() === 1);
await yuki.page.locator('.call [data-leave]').click();
ok('after leaving it glows no more', await mira.until(() => !document.querySelector('.others .ringing')));
ok('and the place on the land says so no more', await mira.until((i) => !window.browser.plane.element(['home', i]).hasAttribute('data-call'), `${at.mira}|`, 40000));

// a line that dies
await yuki.go(`${at.yuki}|`);
await mira.go(`${at.mira}|`);
await mira.until((d) => [...document.querySelectorAll('.whohere [data-who]')].some((b) => b.dataset.who === d), dids.yuki);
const c = await yuki.page.context().newCDPSession(yuki.page);
await Promise.race([c.send('Page.crash').catch(() => {}), new Promise((r) => setTimeout(r, 1000))]);
t0 = Date.now();
ok('a machine that goes off without a word is gone after 25 s', (await mira.until((d) => ![...document.querySelectorAll('.whohere [data-who]')].some((b) => b.dataset.who === d), dids.yuki, 40000)) && Date.now() - t0 < 30_000, Date.now() - t0);
console.log(`     after ${Math.round((Date.now() - t0) / 1000)} s`);

// no signals
const shed = sourceOf(world.mira, world.shed.uuid);
await mira.go(`${shed}|`);
ok('a space without signals says so and shows nobody', await mira.until(() => /carries no signals/.test(document.querySelector('.whohere').innerText)), await row(mira));
await mira.settle();
await mira.shot('45-no-signals');
const written = (await outside.perspective.queryLinks(garden.uuid, {})).filter((l) => /presence#/.test(l.data.predicate ?? ''));
ok('nothing of it was written as a record', written.length === 0 && before > 0, written);
ok('no mistakes on the pages', mira.errors.length + tomas.errors.length === 0, [mira.errors, tomas.errors]);
await browser.close();
end();
