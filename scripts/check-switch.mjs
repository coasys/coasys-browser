/**
 * The one switch for how one looks at a level, in the middle under the bar, and what stands around it: the column at the left with what
 * the colours say and the tilt, and the last line that was said in a call. In four sizes of the window, a phone among them. Nothing of it
 * lies on anything else, the switch is in one place only, the keys lead through it, and back and forward know what was open.
 *
 *   PORT=… node scripts/check-switch.mjs [folder for pictures]
 */
import { counter, launch, lookAs, onEachOther, openKey, person, poll, waysOf } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const on = (page) => page.evaluate(() => { const { world, map, plane } = window.browser; const id = plane.current; return [world.modeOf(id), world.modeOf(id) === 'data' && world.asTree(id) ? 'tree' : '', map.viewing ?? ''].filter(Boolean).join(' '); });
const box = (page, q) => page.evaluate((x) => { const r = document.querySelector(x)?.getBoundingClientRect(); return r && r.width ? [r.x, r.y, r.right, r.bottom].map(Math.round) : null; }, q);
const over = (a, b) => Boolean(a && b) && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const clear = async (p, what) => { let l = []; await poll(async () => !(l = await onEachOther(p.page)).length, 3000); ok(`${p.name}: ${what}: nothing lies on anything`, !l.length, l); await p.shot(what.replace(/[^a-z]+/gi, '-')); };
const said = (page, text) => page.evaluate((t) => { const { calls } = window.browser; clearTimeout(calls.in.fades); calls.in.latest = t; calls.fill(); }, text);

const one = async (width, height, more = {}) => {
  const p = await person(await browser.newContext({ viewport: { width, height }, permissions: ['camera', 'microphone'], ...more }), { one: true, shut: true, strip: true, shots: process.argv[2], name: `${width}x${height}-` });
  const { page } = p;
  p.name = `${width}x${height}`;
  const phone = width < 700;
  page.setDefaultTimeout(8000);
  await p.go('hall|');
  await page.locator('.hello button').click().catch(() => {});
  await page.evaluate(() => window.browser.plane.enter('hall|t-roof'));
  await p.settle(1300);

  // ---- one place for all of it ----
  const all = await waysOf(page);
  ok(`${p.name}: map, tree, record and list stand there in this order, and then the other views`, all.map((w) => w.says).join() === 'Map,Tree,Record,List,Card' && all.filter((w) => w.on).map((w) => w.key).join() === 'map', all);
  const elsewhere = await page.evaluate(() => [...document.querySelectorAll('button, we-button')].filter((b) => b.checkVisibility() && /^(Map|Round|Tree|Record|List)$/.test(b.textContent.trim()) && !b.closest('.viewswitch')).map((b) => b.outerHTML.slice(0, 120)));
  ok(`${p.name}: and nowhere else`, !elsewhere.length, elsewhere);
  const s = await box(page, '.viewswitch');
  ok(`${p.name}: ${phone ? 'it is one button' : 'in the middle, under the bar'}`, phone ? (await page.locator('.viewswitch button').count()) === 1 : Math.abs((s[0] + s[2]) / 2 - width / 2) < 3 && s[1] > 60 && s[3] < 110, s);
  await clear(p, 'map');
  for (const [way, is] of [['tree', 'data tree'], ['view:record', 'data tree record'], ['list', 'list'], ['view:record', 'data tree record'], ['map', 'data']]) {
    await lookAs(page, way);
    if (way === 'view:record') ok(`${p.name}: what is written of it is there at once`, await p.until(() => /roof before winter/i.test(document.querySelector('.map-place[data-held] .live')?.innerText ?? ''), null, 700));
    await p.settle(500);
    if (way === 'view:record') { const [row, live] = [await box(page, '.viewswitch'), await box(page, '.map-place[data-held] .live')]; ok(`${p.name}: and it begins right under the switch`, live[1] - row[3] >= 4 && live[1] - row[3] <= 20, [row, live]); }
    ok(`${p.name}: a press on ${way} shows it`, (await on(page)) === is && (await waysOf(page)).filter((w) => w.on).map((w) => w.key).join() === way, [await on(page), await waysOf(page)]);
    await clear(p, way.replace(':', ' '));
  }
  // ---- back and forward ----
  await lookAs(page, 'view:record');
  await p.settle(400);
  await lookAs(page, 'list');
  await p.settle(400);
  await page.keyboard.press('Alt+ArrowLeft');
  ok(`${p.name}: back leads to the record that was open`, await poll(async () => (await on(page)) === 'data record', 5000), await on(page));
  await p.settle(400);
  await page.keyboard.press('Alt+ArrowLeft');
  ok(`${p.name}: and then to the map`, await poll(async () => (await on(page)) === 'data', 5000), await on(page));

  // ---- the keys ----
  if (!phone) {
    await page.locator('.viewswitch [data-way=tree]').focus();
    await page.keyboard.press('Enter');
    await p.settle(500);
    ok(`${p.name}: after Enter the keys are still on it`, await page.evaluate(() => document.activeElement.dataset.way === 'tree' && document.activeElement.getAttribute('aria-pressed') === 'true'));
    await page.locator('.viewswitch [data-way=map]').click();
  } else {
    await page.locator('.viewswitch button').focus();
    await page.keyboard.press('Enter');
    ok(`${p.name}: Enter opens it, and it says that it is open`, (await page.locator('.viewswitch-all').isVisible()) && (await page.locator('.viewswitch button').getAttribute('aria-expanded')) === 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    ok(`${p.name}: the arrows lead through it`, (await page.evaluate(() => document.activeElement.dataset.way)) === 'tree');
    await page.keyboard.press('Escape');
    ok(`${p.name}: Esc puts it away and nothing else, and the keys are back on the button`, !(await page.locator('.viewswitch-all').isVisible()) && (await p.at()) === 'hall|t-roof' && (await page.evaluate(() => document.activeElement.dataset.way)) === 'all');
  }
  await page.evaluate(() => document.activeElement.blur());

  // ---- what stands under the tools ----
  await p.go('hall|');
  await p.settle(500);
  const [tools, side] = [await box(page, '.tools'), await box(page, '.map-side')];
  if (!phone) ok(`${p.name}: what the colours say stands under the tools, in one line with them and no wider`, side[0] === tools[0] && side[2] === tools[2] && side[1] - tools[3] === 8, [tools, side]);
  await openKey(page);
  await page.waitForTimeout(150);
  const wide = await box(page, '.side-in');
  ok(`${p.name}: one press shows all it has to say, inside the window and over no button at the edges`, wide[2] <= width && wide[3] <= height && !over(wide, await box(page, '.askline')) && !over(wide, await box(page, '.tools')) && /not begun/.test(await page.locator('.map-legend').innerText()), wide);
  await p.shot('key');
  await page.keyboard.press('Escape');
  ok(`${p.name}: Esc folds it again, and one is still there`, (await page.locator('.side-key').getAttribute('aria-expanded')) === 'false' && (await p.at()) === 'hall|');
  await openKey(page);
  await page.locator('.map-tilt [data-tilt]').click();
  await page.keyboard.press('Escape');
  await p.settle(700);
  ok(`${p.name}: the ground tips from there`, await page.evaluate(() => window.browser.map.tipped));
  await clear(p, 'tilted');
  await page.keyboard.press('t');
  await p.settle(700);

  // ---- in a call: the line that was said last ----
  await page.evaluate(() => window.browser.calls.press(window.browser.world.at('hall|'), []));
  await poll(() => page.evaluate(() => Boolean(window.browser.calls.in)), 6000);
  await page.evaluate(() => window.browser.calls.grow('small'));
  await p.settle(500);
  const before = await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.viewswitch, .map-side, .tools, .sift .show')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y]; })));
  await said(page, 'Mira: we could begin with the gutter on the north side, and the long ladder comes on Friday in the morning');
  await page.waitForTimeout(300);
  const line = await box(page, '.call [data-latest]');
  const on_ = await page.evaluate(() => { const q = document.querySelector('.call [data-latest]').getBoundingClientRect(); return [...document.querySelectorAll('button, we-button, a, input, select, textarea')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('[data-latest]')).filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.x < q.right - 1 && r.right > q.x + 1 && r.y < q.bottom - 1 && r.bottom > q.y + 1; }).map((e) => e.outerHTML.slice(0, 140)); });
  ok(`${p.name}: the last line of a call covers nothing one presses`, line && line[0] >= 0 && line[2] <= width && !on_.length, [line, on_]);
  ok(`${p.name}: and nothing moves for it`, before === (await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.viewswitch, .map-side, .tools, .sift .show')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y]; })))));
  await clear(p, 'call');
  await said(page, '');
  if (!phone) { await page.evaluate(() => window.browser.calls.grow('middle')); await p.settle(700); await clear(p, 'call window'); }
  ok(`${p.name}: no errors`, !p.errors.length, p.errors);
  await page.context().close();
};

// ---- more views than there is room for ----
const PLACE = `NEIGHBOURHOOD beds
  NAME "Beds"
  ADDRESS "neighbourhood://beds"
  ME did:tl:me
  DNA
    MAY ( VALUE create, VALUE edit, VALUE dna )
    SHAPE
      NAME Plant
      LABEL "plant"
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME bed, SHAPE Plant )
  GROUP
    OF Plant
    RECORD a1 ( title "Fern", AT 2026-12-01T09:00 )
    RECORD a2 ( title "Basil", bed a1, AT 2026-12-02T09:00 )
`;
const VIEW = (n) => `FRAGMENT\n  FORMAT 1\n  NAME "Look ${n}"\n  USES ( PREFIX we, ADDRESS builtin:we )\n  FOR Plant\n  SIZE large\n  BODY\n    we:text ( TEXT "look number ${n}" )\n`;
const many = async () => {
  const p = await person(await browser.newContext({ viewport: { width: 1280, height: 800 } }), { one: true, shut: true, strip: true, shots: process.argv[2], name: 'many-' });
  const { page } = p;
  await page.evaluate((t) => window.browser.world.hold('beds', t), PLACE);
  await p.go('beds|');
  const no = await page.evaluate((v) => window.browser.install('beds', v, {}, true), VIEW(1));
  const no2 = await page.evaluate((v) => window.browser.install('beds', v, {}, true), VIEW(2));
  await page.evaluate(() => window.browser.plane.enter('beds|a1'));
  await p.settle(1300);
  const shown = await waysOf(page);
  ok('of more ways than five the last are behind More', !no && !no2 && shown.map((w) => w.says).join() === 'Map,Tree,Record,List,More', [no, no2, shown]);
  await page.locator('.viewswitch [data-way=more]').click();
  ok('there they say their names, and whose they are', /Look 1/.test(await page.locator('.viewswitch-all').innerText()) && /Look 2/.test(await page.locator('.viewswitch-all').innerText()) && /the space's/.test(await page.locator('.viewswitch-all').innerText()), await page.locator('.viewswitch-all').innerText());
  await p.shot('more');
  await page.locator('.viewswitch-all button', { hasText: 'Look 2' }).click();
  await p.settle(500);
  ok('the one that is chosen is the one that is drawn, and More says its name', /look number 2/.test(await page.locator('.map-place[data-held] .live').innerText()) && /Look 2/.test(await page.locator('.viewswitch [data-way=more]').innerText()), await page.locator('.viewswitch').innerText());
  await page.locator('.viewswitch [data-way=more]').click();
  await page.locator('.viewswitch-all button', { hasText: 'Look 1' }).click();
  await p.settle(500);
  ok('and another one takes its place', /look number 1/.test(await page.locator('.map-place[data-held] .live').innerText()));
  await clear(p, 'more');
  await page.context().close();
};
await Promise.all([one(1440, 900), one(1280, 720), one(1024, 600), one(390, 844, { hasTouch: true, isMobile: true }), many()]);
await browser.close();
end();
