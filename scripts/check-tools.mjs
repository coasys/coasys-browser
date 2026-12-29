/**
 * The tools of a place and writing with the keys, on the examples: a kind in the hand and what lights up, Enter and Tab, Esc, 1 and 0,
 * undo, who may only read, and a phone. Over a node the same is `check-write.mjs`.
 *
 *   PORT=… node scripts/check-tools.mjs [folder for pictures]
 */
import { counter, launch, misread, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const open = async (width, height, more = {}) => person(await browser.newContext({ viewport: { width, height }, ...more }), { one: true, shut: true, strip: true, shots: process.argv[2], name: `${width}-` });
const p = await open(1440, 900);
const { page } = p;
const hang = () => page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return m && Object.fromEntries(m.things.map((t, i) => [t.name, m.by[i] < 0 ? '' : m.things[m.by[i]].name])); });
const at = (name) => page.evaluate((n) => { const { map, world, plane } = window.browser; const id = world.map(plane.current).things.find((t) => t.name === n).id; const s = map.placeOf(id); const r = document.querySelector('.stage').getBoundingClientRect(); return [s.x + r.x, s.y + r.y]; }, name);
const boxes = () => page.locator('.writer textarea').count();
const press = async (...keys) => { for (const k of keys) await page.keyboard.press(k), await page.waitForTimeout(60); };
const write = async (text) => page.keyboard.type(text);
const kinds = () => page.locator('.tools [data-kind] .w').allInnerTexts();
const after = () => p.settle(700);

await p.go('hall|');
await p.settle(900);
ok('the kinds of the place stand at the left, most used first, and not what the browser makes itself', (await kinds()).join() === 'Task,Person,Poll' && (await page.locator('.tools').boundingBox()).x < 40, await kinds());
ok('how near one looks is at the lower right', (await page.locator('.zoomer button').allInnerTexts()).map((s) => s.split('\n')[0]).join() === '−,+,All of it');
ok('nothing was made: no undo', (await page.locator('.tools [data-tool=undo]').count()) === 0);
await p.shot('01-bar');

// ---- a kind in the hand ----
const task = 'The roof before winter';
await page.locator('.tools [data-kind]', { hasText: 'Task' }).click();
ok('a kind pressed is in the hand, and nothing is written yet', (await boxes()) === 0 && (await page.locator('.aim').isVisible()));
const [x, y] = await at(task);
await page.mouse.move(x + 6, y + 6, { steps: 5 });
ok('the thing near the hand lights up and is named', (await page.locator('.aim-lit').isVisible()) && (await page.locator('.aim-tag').innerText()).includes(task), await page.locator('.aim-tag').innerText());
await p.shot('02-aim');
await page.mouse.click(x + 6, y + 6);
ok('pressed, the box stands beside it', (await boxes()) === 1 && (await page.locator('.writer .what').innerText()) === `Task below “${task}”` && !(await page.locator('.aim').isVisible()));
const lies = await page.evaluate(([x, y]) => { const r = document.querySelector('.writer').getBoundingClientRect(); return x > r.x && x < r.right && y > r.y && y < r.bottom; }, [x, y]);
ok('and not over it', !lies);
await write('Count the tiles');
await press('Enter');
await write('Call the roofer');
await press('Tab');
ok('Tab keeps it and goes one deeper', (await page.locator('.writer .what').innerText()) === 'Task below “Call the roofer”', await page.locator('.writer .what').innerText());
await write('Find the number');
await press('Enter', 'Escape');
await after();
const made = await hang();
ok('each hangs where it was written', made['Count the tiles'] === task && made['Call the roofer'] === task && made['Find the number'] === 'Call the roofer', made);
ok('Esc ends', (await boxes()) === 0);
await press('Tab');
ok('and Tab goes from button to button again', (await boxes()) === 0 && (await page.evaluate(() => document.activeElement !== document.body)));

// ---- dragged out of the bar, and a double press on the ground ----
await p.go('hall|');
await p.settle(500);
const chip = await page.locator('.tools [data-kind]', { hasText: 'Task' }).boundingBox();
const [tx, ty] = await at(task);
await page.mouse.move(chip.x + 20, chip.y + 20);
await page.mouse.down();
await page.mouse.move(tx + 8, ty + 8, { steps: 8 });
ok('dragged, what it would hang on lights up', await page.locator('.aim-lit').isVisible());
await page.mouse.up();
ok('and let go it is written there', (await boxes()) === 1 && (await page.locator('.writer .what').innerText()) === `Task below “${task}”`, await page.locator('.writer').innerText());
await press('Escape');
await p.settle(500);
await page.mouse.dblclick(300, 200);
await p.settle(300);
ok('a double press on empty ground writes one there, and stays here', (await boxes()) === 1 && (await p.at()) === 'hall|', [await boxes(), await p.at()]);
await press('Escape');

// ---- with a thing chosen ----
await p.go('hall|');
await p.settle(500);
const [cx, cy] = await at(task);
await page.mouse.click(cx, cy);
await p.settle(500);
await press('1');
ok('1 writes the first kind under what is chosen', (await page.locator('.writer .what').innerText()) === `Task below “${task}”`);
await press('Escape');
await p.settle(400);
await page.evaluate(() => document.querySelector('.map-near').focus());
await page.evaluate((n) => { const { world, plane, hands } = window.browser; hands.choosing(); hands.choosing(world.map(plane.current).things.find((t) => t.name === n).id); }, 'Count the tiles');
await p.settle(400);
await press('Shift+Enter');
ok('Shift+Enter writes one beside it', (await boxes()) === 1 && (await page.locator('.writer .what').innerText()) === `Task below “${task}”`, await page.locator('.writer').innerText());
await press('Escape');
await p.settle(400);
await press('F2');
ok('F2 changes its words', (await page.locator('.writer textarea').inputValue()) === 'Count the tiles', await page.locator('.writer').innerText());
await press('Escape');

// ---- the camera ----
await page.locator('.zoomer button[aria-label=Nearer]').click();
await p.settle(400);
const near = await page.evaluate(() => window.browser.plane.eye()?.k);
await press('0');
await p.settle(400);
ok('0 shows all of it again', near > 1.2 && (await page.evaluate(() => window.browser.plane.eye())) === undefined, near);

// ---- Esc and “done” keep what stands in the box ----
await p.go('hall|');
await p.settle(500);
for (const [words, how] of [['Sweep the yard', () => press('Escape')], ['Oil the hinges', () => page.locator('.writer [data-key=Esc]').click()]]) {
  await page.mouse.dblclick(300, 200);
  await p.settle(300);
  await write(words);
  await how();
  await after();
  ok(`${words === 'Sweep the yard' ? 'Esc' : 'the button “done”'} keeps the words in the box, and ends`, words in (await hang()) && (await boxes()) === 0, Object.keys(await hang()));
  const had = Object.keys(await hang()).length;
  await press('Escape');
  await after();
  ok('a second Esc keeps nothing, and stays here', (await p.at()) === 'hall|' && Object.keys(await hang()).length === had && (await boxes()) === 0, [await p.at(), had]);
}
const count = Object.keys(await hang()).length;
await page.mouse.dblclick(300, 200);
await p.settle(300);
await press('Escape');
await after();
ok('with nothing in the box Esc only ends', (await p.at()) === 'hall|' && Object.keys(await hang()).length === count && (await boxes()) === 0, [count, await hang(), await p.at()]);

// ---- long words in circles ----
await page.evaluate(() => window.browser.world.hold('long', `NEIGHBOURHOOD long
  NAME "Long words"
  DNA
    MAY ( VALUE create, VALUE edit )
    SHAPE
      NAME Aim
      LABEL "aim"
      ARRANGE ( MODE tree, FOLLOW ( REL Aim.under, DEPTH 1 ) )
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME under, SHAPE Aim )
  GROUP
    OF Aim
    RECORD top ( title "Neighbourhoodwide celebrations", AT 2026-12-28T04:00 )
    RECORD a ( title "Responsibilities acknowledged", under <top>, AT 2026-12-28T04:01 )
    RECORD b ( title "Accommodation", under <a>, AT 2026-12-28T04:02 )
    RECORD c ( title "Refreshments", under <a>, AT 2026-12-28T04:03 )
    RECORD d ( title "Entertainment", under <top>, AT 2026-12-28T04:04 )
`));
await p.go('long|');
await p.settle(900);
for (const nearer of [false, true]) {
  if (nearer) { await page.locator('.zoomer button[aria-label=Nearer]').click(); await p.settle(900); }
  const read = await misread(page);
  ok(`long words${nearer ? ', nearer' : ''}: none is cut in its middle, on a circle, a card or beside a point`, !read.cut.length && !read.strange.length, read);
  await p.shot(`long-${nearer ? 'near' : 'far'}`);
}

// ---- taking back, where the place lets one delete ----
ok('where nothing can be deleted there is no undo', (await page.locator('.tools [data-tool=undo]').count()) === 0);
await page.evaluate(() => window.browser.world.hold('plot', `NEIGHBOURHOOD plot
  NAME "Plot"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE delete )
    SHAPE
      NAME Bed
      LABEL "bed"
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME beside, SHAPE Bed )
  GROUP
    OF Bed
    RECORD a ( title "Beans", AT 2026-12-28T04:00 )
`));
await p.go('plot|');
await p.settle(700);
await press('1');
await write('Leeks');
await press('Enter', 'Escape');
await p.until(() => document.querySelector('.tools [data-tool=undo]'));
ok('something was made: undo stands there', (await page.locator('.tools [data-tool=undo]').count()) === 1);
await page.locator('.tools [data-tool=undo]').click();
await after();
ok('it takes away what was made last, and is gone when there is nothing more', !('Leeks' in (await hang())) && 'Beans' in (await hang()) && (await page.locator('.tools [data-tool=undo]').count()) === 0, await hang());

// ---- another thing is found by writing, and taken with Enter ----
await press('1');
await write('Onions');
await press('Enter', 'Escape');
await after();
await page.evaluate(() => { const { world, plane, map } = window.browser; map.choose(world.map(plane.current).things.find((t) => t.name === 'Beans').id); });
await p.settle(900);
await page.locator('.inspector .row', { hasText: /beside/i }).locator('.value').click();
await p.settle(400);
await write('Onio');
await press('Enter');
await p.settle(700);
const beside = await page.locator('.inspector .row', { hasText: /beside/i }).innerText();
ok('Enter takes the one that is left', /Onions/.test(beside) && !(await page.locator('.inspector .edit').count()), beside);

// ---- who may only read ----
await p.go('shelf|');
await p.settle(500);
ok('who may only read has no tools, and a line says why', (await page.locator('.tools').isHidden()) && (await page.locator('.tools-note').innerText()) === 'You can only read here');
await press('1');
ok('and no key writes', (await boxes()) === 0);
ok('no errors in the page', !p.errors.length, p.errors);

// ---- a phone ----
const m = await open(390, 844, { hasTouch: true, isMobile: true });
await m.go('hall|');
await m.settle(900);
ok('on a phone they wait behind the plus of the row at the bottom', (await m.page.locator('.tools').isHidden()) && (await m.page.locator('.askline [data-do=plus]').isVisible()));
await m.page.locator('.askline [data-do=plus]').tap();
const bar = await m.page.locator('.tools').boundingBox();
ok('pressed they are a row over it, two kinds and More', bar.y > 700 && bar.width === 390 && (await m.page.locator('.tools [data-kind] .w').allInnerTexts()).join() === '+ Task,+ Person', bar);
await m.page.locator('.tools [data-kind]').first().tap();
const sheet = await m.page.locator('.writer').boundingBox();
ok('a press opens a sheet with one field and its three buttons', (await m.page.locator('.writer textarea').count()) === 1 && sheet.y + sheet.height === 844 && (await m.page.locator('.writer .keys button:visible').allInnerTexts()).map((s) => s.trim()).join() === 'Keep, one more,Below it,Done', sheet);
await m.page.locator('.writer textarea').fill('From the phone');
await m.page.locator('.writer [data-key=Tab]').tap();
ok('Below it keeps and goes deeper', (await m.page.locator('.writer .what').innerText()) === 'Task below “From the phone”', await m.page.locator('.writer .what').innerText());
await m.shot('sheet');
await m.page.locator('.writer [data-key=Esc]').tap();
await m.settle(600);
ok('after Done no frame stands round the canvas, which is for keys', await m.page.evaluate(() => !document.querySelector('.stage:focus, .stage :focus')), await m.page.evaluate(() => document.activeElement?.className));
ok('phone: no errors', !m.errors.length, m.errors);
await browser.close();
end();
