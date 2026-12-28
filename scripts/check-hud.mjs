/**
 * What stands around the canvas: the outline at the left with a tree of its own, what is chosen at the right, the tray only when nothing
 * is, the call under the bar. And that nothing on the canvas moves for any of it, but the camera.
 *
 *   PORT=… node scripts/check-hud.mjs [folder for pictures]
 */
import { counter, launch, person } from './lib.mjs';
import { written } from './written.mjs';
const { ok, end } = counter();
const browser = await launch();
const p = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { shots: process.argv[2], shut: true });
const { page } = p;
const stands = () => page.evaluate(() => JSON.stringify(window.browser.world.links(window.browser.plane.current).map((l) => [l.child, l.x.toFixed(4), l.y.toFixed(4), l.d.toFixed(4)]).sort()));
const rows = () => page.locator('.o-row').evaluateAll((l) => l.map((r) => ({ at: Number(/\((\d+)/.exec(r.style.transform)?.[1] ?? 0), text: r.querySelector('.w').textContent, n: r.querySelector('small')?.textContent ?? '', deep: Number(r.style.getPropertyValue('--deep')), open: r.getAttribute('aria-expanded'), here: r.hasAttribute('aria-current') })).sort((a, b) => a.at - b.at));
const row = (t) => page.locator('.o-row', { has: page.locator('.w', { hasText: new RegExp(`^${t}$`) }) });
const corner = (id) => page.evaluate((i) => { const r = [...document.querySelectorAll('.frame.near')].find((e) => e.dataset.path.endsWith(`/${i}`)).querySelector('.disc').getBoundingClientRect(); return [r.x + 24, r.y + 12]; }, id);
const see = async (id) => page.evaluate((i) => { const r = [...document.querySelectorAll('.frame.near')].find((e) => e.dataset.path.endsWith(`/${i}`)).querySelector('.disc').getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round); }, id);

// ---- the outline ----
await p.go('hall|', 'hall|Task');
await p.settle(400);
const before = await stands();
await page.locator('.bar [data-here]').click();
await p.settle(300);
const first = await rows();
ok('a press on the way in the bar drops down a tree of the space', (await page.locator('.west .outline').isVisible()) && first.some((r) => r.text === 'Person' && r.n === '4') && first.some((r) => r.text === 'Task' && r.here), first);
ok('open where one is, with its real tree', first.some((r) => r.text === 'The roof before winter' && r.n === '3') && !first.some((r) => r.text === 'Hooks for the sail'), first);
await p.shot('01-outline');
await row('The roof before winter').locator('.arrow').click();
await row('Tie the old sail over the hole').locator('.arrow').click();
ok('it unfolds by itself, as deep as one likes', (await rows()).some((r) => r.text === 'Hooks for the sail' && r.deep === 2), await rows());
ok('and nothing moves or opens on the canvas for it', (await stands()) === before);
await row('Hooks for the sail').click();
await p.settle(500);
ok('a press chooses the thing on the canvas, and no thing moves', (await page.locator('.frame.near.picked').getAttribute('data-path')).endsWith('hall|t-hooks') && (await stands()) === before);
await page.locator('.outline input').fill('mira');
await page.waitForTimeout(150);
ok('typing a name offers what that person made', (await page.locator('.outline .found button').innerText()) === 'What Mira made', await page.locator('.outline .found').innerText());
await page.locator('.outline .found button').click();
await page.waitForTimeout(150);
const hers = await rows();
ok('and shows it', hers.some((r) => r.text === 'The roof before winter') && (await row('Fetch forty tiles').getAttribute('class')).includes('apart') && !(await row('The roof before winter').getAttribute('class')).includes('apart'), hers);
await page.locator('.outline .found .on').click();
await page.locator('.outline input').fill('ladder');
await page.waitForTimeout(150);
ok('a word finds things of every kind', (await rows()).filter((r) => /ladder/.test(r.text)).length === 2, await rows());
ok('and hides nothing on the canvas', (await stands()) === before && !(await page.evaluate(() => [...document.querySelectorAll('.frame.near')].some((f) => Number(getComputedStyle(f).opacity) < 1))));
await page.locator('.outline input').fill('');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowRight');
ok('it can be used with the keys alone', (await page.locator('.o-row.cursor').count()) === 1);
await page.keyboard.press('Escape');
ok('Esc puts it away, and not the level', (await page.locator('.west').isHidden()) && (await p.at()) === 'hall|Task', await p.at());
await page.keyboard.press('Escape');
ok('then what was chosen', !(await page.locator('.frame.near.picked').count()) && (await p.at()) === 'hall|Task', await p.at());
await page.keyboard.press('o');
await page.locator('.west .pin').click();
await p.settle(500);
const clear = await page.evaluate(() => { const x = document.querySelector('.west').getBoundingClientRect().right; return [...document.querySelectorAll('.frame.near .disc')].every((d) => d.getBoundingClientRect().x >= x); });
ok('with the pin it is a column, and the things keep clear of it', clear);
await p.shot('02-pinned');
await row('Person').locator('.arrow').click();
await row('Mira').click();
await p.settle(900);
ok('a thing that stands elsewhere: the camera goes there', (await p.at()) === 'hall|Person' && (await page.locator('.frame.near.picked').getAttribute('data-path')).endsWith('hall|h-mira'), await p.at());
await row('Asha').dblclick();
await p.settle(900);
ok('pressed twice, one is in it', (await p.at()) === 'hall|h-asha', await p.at());
await page.locator('.west .pin').click();
await page.keyboard.press('Escape');
await p.go('hall|', 'hall|Task');
await p.settle(500);
ok('without the pin everything is where it was', (await stands()) === before);

// ---- what is chosen ----
ok('nothing chosen: the tray is there and no panel', (await page.locator('.tray').isVisible()) && (await page.locator('.dock').isHidden()));
await page.mouse.click(...(await corner('hall|t-tiles')));
await p.settle(500);
const text = (await page.locator('.inspector').innerText()).replace(/\s+/g, ' ');
ok('chosen: its fields, what it belongs to, what it is connected with, who made it, what can be done', /TASK/i.test(text) && /Fetch forty tiles/.test(text) && /Tomas/.test(text) && /is needed first for this/.test(text) && /BELONGS TO/i.test(text) && /The roof before winter/.test(text) && /Made by Tomas/.test(text) && /put back/.test(text), text);
ok('the parts in one order, and an empty one is left out', (await page.locator('.inspector h3').allInnerTexts()).map((s) => s.replace(/ ·.*/, '').toLowerCase()).join() === 'connections,belongs to,inside,history,what you can do', await page.locator('.inspector h3').allInnerTexts());
ok('the tray goes, and nothing moves', (await page.locator('.tray').isHidden()) && (await stands()) === before);
await p.shot('03-chosen');
await page.locator('.inspector .row', { hasText: 'hours' }).locator('button.value').click();
await page.locator('.inspector .edit textarea, .inspector .edit input').fill('5');
await page.keyboard.press('Enter');
await p.settle(400);
ok('a field is written where it stands', /hours 5/i.test((await page.locator('.inspector').innerText()).replace(/\s+/g, ' ')), await page.locator('.inspector').innerText());
await page.locator('.inspector [data-to$="t-roof"]').click();
await p.settle(500);
ok('a name in it goes to that thing', /3$/.test((await page.locator('.inspector h3', { hasText: /inside/i }).innerText())) && (await page.locator('.inspector h2').innerText()) === 'The roof before winter', await page.locator('.inspector h2').innerText());
await page.locator('.inspector [data-add]').first().click();
await page.locator('.inspector .edit textarea').fill('Sweep the gutter');
await page.keyboard.press('Enter');
await p.settle(500);
ok('each kind can be added once', new Set(await page.locator('.inspector [data-add]').allInnerTexts()).size === (await page.locator('.inspector [data-add]').count()), await page.locator('.inspector [data-add]').evaluateAll((l) => l.map((b) => b.dataset.add)));
ok('something new inside it, from there', /Sweep the gutter/.test(await page.locator('.inspector').innerText()), await page.locator('.inspector').innerText());
// The one farthest to the right would lie under the panel.
await page.keyboard.press('Escape');
await page.mouse.click(...(await corner('hall|t-ladder')));
await p.settle(700);
const [, , right] = await see('hall|t-ladder');
ok('what is chosen is never under the panel', right <= (await page.evaluate(() => document.querySelector('.dock').getBoundingClientRect().x)), right);
await page.keyboard.press('Escape');
await p.settle(500);

// ---- all of it at once ----
await page.locator('.bar [data-talk]').isVisible().then(() => p.go('hall|'));
await p.settle(500);
await page.locator('.bar [data-talk]').click();
await page.locator('.bar [data-call]').click();
await p.settle(700);
const call = await page.locator('.call').boundingBox();
ok('nothing of the browser lies over the call', !(await page.locator('.horizon b').isVisible()));
ok('the call is a strip under the bar, and covers no panel', call && call.y >= 60 && call.y < 80 && call.height < 190, call);
await page.mouse.click(...(await corner('hall|t-roof')));
await p.settle(700);
ok('talk, call and what is chosen, all three at once', (await page.locator('.west .side').isVisible()) && (await page.locator('.call').isVisible()) && (await page.locator('.inspector').isVisible()));
await p.shot('04-all');
const seen = await written(page);
ok('nothing is smaller than 11 px', !seen.some((t) => t.size < 10.9), seen.filter((t) => t.size < 10.9).slice(0, 5));
const pale = seen.filter((t) => !t.off && t.contrast < (t.size >= 24 || (t.bold && t.size >= 18.6) ? 3 : 4.5));
ok('and all of it can be read', !pale.length, pale.slice(0, 5));
await page.locator('.call [data-leave]').click();
await page.locator('.bar [data-person]').nth(1).click();
await p.settle(800);
ok('a face in the bar is that person', /Mira|not|known/i.test(`${await p.at()} ${await page.locator('.saying').innerText().catch(() => '')}`), [await p.at(), await page.locator('.saying').innerText().catch(() => '')]);

const m = await person(await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), { shots: process.argv[2], name: 'phone-', shut: true });
await m.go('hall|', 'hall|Task');
await m.page.locator('.bar [data-here]').tap();
await m.settle(400);
ok('phone: the outline is a sheet', await m.page.evaluate(() => { const r = document.querySelector('.west').getBoundingClientRect(); return r.width >= 380 && r.bottom >= 840; }));
await m.shot('05-outline');
await m.page.locator('.o-row', { hasText: 'Soup for Saturday' }).tap();
await m.settle(500);
await m.shot('06-chosen');
ok('phone: no errors', !m.errors.length, m.errors);
ok('no errors in the page', !p.errors.length, p.errors);
await browser.close();
end();
