/**
 * Opening things where they stand, with something like a call: 6 topics, one of them with 9 in it, three of which hold 3 each.
 *
 *   PORT=… node scripts/check-open.mjs [folder for pictures]
 */
import { counter, covered, launch, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p = await person(context, { shots: process.argv[2], shut: true });
const { page } = p;
const list = [...['The old staging', 'Testing the build', 'Check-in', 'Local app', 'Turn server', 'Mirror check'].map((t, i) => [`g${i}`, t]), ...Array.from({ length: 9 }, (_, i) => [`t${i}`, `What was said about part ${i} of it`, 'g1']), ...Array.from({ length: 9 }, (_, i) => [`s${i}`, `Somebody says number ${i} about that`, `t${i % 3}`])];
const text = `NEIGHBOURHOOD talk
  NAME "A talk"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place )
    SHAPE
      NAME Part
      ARRANGE ( MODE grow, FOLLOW ( REL Part.of, DEPTH 0 ), ROOM 40 )
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME of, SHAPE Part )
  GROUP
    OF Part
${list.map(([id, t, of], i) => `    RECORD ${id} ( title "${t}"${of ? `, of <${of}>` : ''}, AT 2026-12-21T10:00:${String(i).padStart(2, '0')}Z )`).join('\n')}
`;
const L = 'talk|Part';
const go = async () => { await page.evaluate((t) => window.browser.world.hold('talk', t), text); await p.go('talk|', L); await p.settle(600); };
await go();
const stands = () => page.evaluate((l) => Object.fromEntries(window.browser.world.links(l).map((x) => [x.child.split('|')[1], [x.x.toFixed(4), x.y.toFixed(4), x.d.toFixed(4)].join()])), L);
const corner = (id) => page.evaluate((i) => { const r = [...document.querySelectorAll('.frame.near')].find((e) => e.dataset.path.endsWith(`|${i}`)).querySelector('.disc').getBoundingClientRect(); return [r.x + 30, r.y + 12]; }, id);
const kept = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);
const saying = () => page.locator('.saying').innerText();

const before = await stands();
ok('closed: a card with a number', Object.keys(before).length === 6 && (await page.locator('.frame.near[data-path$="|g1"] > .kids').getAttribute('data-n')) === '9', before);
await page.mouse.click(...(await corner('g1')));
await p.settle(200);
await page.locator('.opening [data-levels="1"]').click();
await p.settle(700);
const one = await stands();
ok('opened: nine under it, and nobody moved', Object.keys(one).length === 15 && kept(before, one), one);
ok('with a line to each of them', (await page.evaluate(() => [...document.querySelectorAll('.strings path:not(.plan)')].reduce((n, e) => n + e.getAttribute('d').match(/M/g).length, 0))) === 9);
const sizes = await page.evaluate(() => Object.fromEntries(['g1', 't0'].map((i) => { const t = document.querySelector(`.frame.near[data-path$="|${i}"] > .cap .t`); return [i, parseFloat(getComputedStyle(t).fontSize)]; })));
ok('a bit smaller, and still to be read', sizes.t0 < sizes.g1 && sizes.t0 >= 11, sizes);
await p.shot('01-one-level');
await page.locator('.opening [data-levels="2"]').click();
await p.settle(700);
ok('no room for the next level: it says so, and offers what one can do', /No room here to show 9 more/.test(await saying()) && (await page.locator('.saying button').allInnerTexts()).join() === 'Make room,Go in', await saying());
ok('and still nobody moved', kept(one, await stands()) && Object.keys(await stands()).length === 15);
await p.shot('02-no-room');
await page.locator('.saying button', { hasText: 'Make room' }).click();
await p.settle(800);
const all = await stands();
ok('asked for, room is made: all 24 are here', Object.keys(all).length === 24, Object.keys(all));
const clash = await page.evaluate(() => { const r = [...document.querySelectorAll('.frame.near .disc')].map((e) => e.getBoundingClientRect()); return r.flatMap((a, i) => r.slice(i + 1).filter((b) => a.x < b.right - 1 && b.x < a.right - 1 && a.y < b.bottom - 1 && b.y < a.bottom - 1)).length; });
ok('nothing lies on anything', clash === 0, clash);
const small = await page.evaluate(() => [...document.querySelectorAll('.frame.near > .cap .t')].map((e) => parseFloat(getComputedStyle(e).fontSize)).sort((a, b) => a - b)[0]);
ok('three levels can be read at once', small >= 11, small);
const under = await page.evaluate(() => { const r = document.querySelector('.rail').getBoundingClientRect(); return [...document.querySelectorAll('.frame.near .disc')].filter((e) => { const b = e.getBoundingClientRect(); return b.x < r.right && b.y < r.bottom && b.bottom > r.y; }).length; });
ok('and nothing is under the rail', under === 0, under);
ok('no card is under anything fixed', !(await covered(page)).length, await covered(page));
await p.shot('03-room');
await p.go();
await p.go('talk|', L);
await p.settle(500);
ok('back again it is as it was', kept(all, await stands()) && Object.keys(await stands()).length === 24);
await page.reload();
await p.settle(800);
await go();
ok('and after a new start of the page too', kept(all, await stands()) && Object.keys(await stands()).length === 24, await stands());

// ---- closing ----
await page.locator('.frame.near[data-path$="|g1"] > .kids').click();
await p.settle(600);
ok('closed, the whole branch is in it, and nobody moved', Object.keys(await stands()).length === 6 && kept(await stands(), all));
await page.locator('.frame.near[data-path$="|g1"] > .kids').click();
await p.settle(600);
ok('opened, it is as it was inside', kept(all, await stands()) && Object.keys(await stands()).length === 24);
// Its whole branch goes with it.
const [x, y] = await corner('g5');
await page.mouse.move(x, y);
await page.mouse.down();
await page.mouse.move(x + 200, y + 10, { steps: 8 });
await page.mouse.up();
await p.settle(600);
const { g5: _, ...others } = all;
ok('another one moved: the open branch stays', kept(others, await stands()));
await page.mouse.dblclick(...(await corner('g1')));
await p.settle(600);
ok('a double click goes in, open or not', (await p.at()) === 'talk|g1', await p.at());
await page.keyboard.press('Escape');
await p.settle(600);

// ---- too small for words, and nearer ----
const phone = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { shut: true });
await phone.page.evaluate((t) => window.browser.world.hold('deep', t.replaceAll('talk', 'deep')), `NEIGHBOURHOOD talk
  NAME "Deep"
  DNA
    MAY ( VALUE place )
    SHAPE
      NAME Part
      ARRANGE ( MODE tree, FOLLOW ( REL Part.of, DEPTH 9 ), ROOM 40 )
      PROPERTY ( NAME title, TYPE string )
      RELATION ( NAME of, SHAPE Part )
  GROUP
    OF Part
${Array.from({ length: 30 }, (_, i) => `    RECORD d${i} ( title "Number ${i} of a long chain"${i % 6 ? `, of <d${i - 1}>` : ''}, AT 2026-12-21T10:00:${String(i).padStart(2, '0')}Z )`).join('\n')}
`);
await phone.go('deep|', 'deep|Part');
await phone.settle(500);
const tiny = () => phone.page.locator('.frame.near[data-size=tiny]').count();
const was = await tiny();
ok('the deepest ones are too small for words: an icon each', was > 0 && !(await phone.page.locator('.frame.near[data-size=tiny] > .cap .t').first().isVisible()), was);
await phone.shot('04-tiny');
await phone.page.mouse.move(720, 600);
for (let i = 0; i < 5; i++) { await phone.page.mouse.wheel(0, -60); await phone.page.waitForTimeout(30); }
await phone.settle(700);
ok('nearer they have their words, on the same level', (await tiny()) < was && (await phone.at()) === 'deep|Part', [was, await tiny(), await phone.at()]);
ok('no errors', !p.errors.length && !phone.errors.length, [...p.errors, ...phone.errors]);
await browser.close();
end();
