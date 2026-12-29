/**
 * What I did last is taken back, step by step, and done again: made, words, colour, who, deleted. Two people at two nodes see the same, a
 * thing somebody deleted comes back as it was, from who made it, and what somebody else changed since stays. Over `people-world.mjs` and
 * `world-hand.mjs`; moved, put below and connected are in `check-hand.mjs`.
 *
 *   PORT=… AD4M_WORLD=… node scripts/check-undo.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { atMap, outside, poll } from './hands.mjs';
import { Ad4mClient, counter, launch } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const browser = await launch();
const shots = process.argv[2];
const [mira, yuki] = await Promise.all(['mira', 'yuki'].map((n) => atMap(browser, world, n, world.hand, { shots })));
await Promise.all([mira.open(10), yuki.open(10)]);
const node = outside(new Ad4mClient(world.mira.url, world.mira.admin), world.hand.uuid);
const theirs = outside(new Ad4mClient(world.yuki.url, world.yuki.admin), world.hand.yuki);
const { page } = mira;
const sees = (p, name) => async () => (await p.names()).includes(name);
const none = (p, name) => async () => !(await p.names()).includes(name);

ok('nothing was done: no Undo stands there, and the key does nothing', (await mira.undoTitle()) === '' && (await mira.back(), await mira.names()).length >= 10);

// ---- made ----
await mira.choose('Everybody knows three songs');
await page.keyboard.press('Tab');
await page.waitForSelector('.writer textarea', { timeout: 3000 });
await page.keyboard.type('The song sheets are printed');
await page.keyboard.press('Escape');
ok('a state is made, and the other one sees it below the same one', await poll(async () => (await yuki.up('The song sheets are printed')) === 'Everybody knows three songs', 10000), await yuki.up('The song sheets are printed'));
ok('the button says what it takes back', await poll(async () => (await mira.undoTitle()) === 'Undo: The song sheets are printed made'), await mira.undoTitle());
await mira.shot('1-made');
const made = (await mira.id('The song sheets are printed')) ?? '';
await mira.settle(300);
await mira.back();
ok('Ctrl+Z: it is gone, for both', await poll(async () => (await none(mira, 'The song sheets are printed')()) && (await none(yuki, 'The song sheets are printed')()), 8000), [await mira.names(), await yuki.names()]);
ok('and it is said what was taken back', /^Taken back: The song sheets are printed made/.test(await mira.says()), await mira.says());
await mira.shot('2-taken-back');
await mira.again();
ok('Ctrl+Shift+Z: there again for both, below the same one, and the same thing as before', await poll(async () => (await yuki.up('The song sheets are printed')) === 'Everybody knows three songs' && (await mira.id('The song sheets are printed')) === made, 8000), [await yuki.up('The song sheets are printed'), await mira.id('The song sheets are printed'), made]);

// ---- words, colour, who: three steps ----
await mira.choose('Lamps hang in the trees');
await page.keyboard.press('F2');
await page.waitForSelector('.writer textarea, .writer input', { timeout: 3000 });
await page.keyboard.press('Control+A');
await page.keyboard.type('Lanterns hang in the trees');
await page.keyboard.press('Control+z');
ok('where somebody writes the key is for the text', (await page.evaluate(() => document.querySelector('.writer textarea, .writer input')?.value ?? '')) !== 'Lanterns hang in the trees' && (await sees(mira, 'The song sheets are printed')()));
await page.keyboard.press('Control+A');
await page.keyboard.type('Lanterns hang in the trees');
await page.keyboard.press('Enter');
await poll(sees(mira, 'Lanterns hang in the trees'), 6000);
if (!(await mira.chosen())) await mira.choose('Lanterns hang in the trees');
await page.locator('.map-strip [data-say=yellow]').click();
await poll(async () => (await node.value('soa://lamp', 'soa://status')) === 'yellow');
ok('the title is of the last step', await poll(async () => (await mira.undoTitle()) === 'Undo: Lanterns hang in the trees set to yellow'), await mira.undoTitle());
await page.locator('.map-strip .takes button[data-who][aria-label="Mira Okafor"]').click();
await poll(async () => (await node.value('soa://lamp', 'soa://assignee')) === 'Mira Okafor');
ok('and of who has it', await poll(async () => /taken by Mira Okafor$/.test(await mira.undoTitle())), await mira.undoTitle());
await mira.back(3);
const lamp = async (at) => [await at.value('soa://lamp', 'soa://title'), await at.value('soa://lamp', 'soa://status'), await at.value('soa://lamp', 'soa://assignee')].join('|');
ok('three presses at once: name, colour and face are as they were, at both nodes', await poll(async () => (await lamp(node)) === 'Lamps hang in the trees|red|' && (await lamp(theirs)) === 'Lamps hang in the trees|red|', 10000), [await lamp(node), await lamp(theirs)]);
await mira.again(3);
ok('and three times again', await poll(async () => (await lamp(theirs)) === 'Lanterns hang in the trees|yellow|Mira Okafor', 10000), await lamp(theirs));
await mira.back(3);
await poll(async () => (await lamp(theirs)) === 'Lamps hang in the trees|red|', 10000);

// ---- a delete ----
await mira.settle(400);
const was = await theirs.signed('soa://rain');
await mira.choose('We stay dry when it rains');
await page.locator('.inspector button[data-act=Delete]').click();
await page.locator('.inspector .edit button.danger').click();
ok('a state of the other one is deleted, for both', await poll(async () => (await none(yuki, 'We stay dry when it rains')()) && (await none(mira, 'We stay dry when it rains')()), 8000));
ok('a line says so, with Undo in it', /^Deleted “We stay dry when it rains”\.Undo$/.test(await mira.says()), await mira.says());
await mira.shot('3-deleted');
await page.locator('.saying button', { hasText: 'Undo' }).click();
ok('one press, and it is there again for both, below what it was below', await poll(async () => (await yuki.up('We stay dry when it rains')) === 'The harvest supper is a feast' && (await mira.up('We stay dry when it rains')) === 'The harvest supper is a feast', 10000), [await yuki.up('We stay dry when it rains'), await mira.names()]);
ok('as it was: every statement from who made it, with its time', await poll(async () => (await theirs.signed('soa://rain')) === was && (await node.signed('soa://rain')) === was, 6000), [was, await theirs.signed('soa://rain')]);

// ---- somebody else was there since ----
await mira.choose('There are benches for sixty');
await page.locator('.map-strip [data-say=red]').click();
await poll(async () => (await theirs.value('soa://benches', 'soa://status')) === 'red', 8000);
await yuki.choose('There are benches for sixty');
await yuki.page.locator('.map-strip [data-say=purple]').click();
await poll(async () => (await node.value('soa://benches', 'soa://status')) === 'purple', 8000);
await mira.settle(500);
await mira.back();
ok('what the other one changed since stays, and it says so', (await poll(async () => /changed by somebody else since\. It stays/.test(await mira.says()), 5000)) && (await node.value('soa://benches', 'soa://status')) === 'purple', [await mira.says(), await node.value('soa://benches', 'soa://status')]);
await mira.shot('4-somebody-else');
await yuki.back();
ok('the other one can take back their own', await poll(async () => (await node.value('soa://benches', 'soa://status')) === 'red', 8000), await node.value('soa://benches', 'soa://status'));

// ---- ten seconds ----
await mira.choose('The song sheets are printed');
await page.locator('.inspector button[data-act=Delete]').click();
await page.locator('.inspector .edit button.danger').click();
await poll(none(mira, 'The song sheets are printed'), 6000);
ok('a delete stands in the button', await poll(async () => (await mira.undoTitle()) === 'Undo: The song sheets are printed deleted', 3000), await mira.undoTitle());
await page.waitForTimeout(10_300);
ok('after ten seconds it is not offered any more, and the line is gone', !/deleted/.test(await mira.undoTitle()) && (await mira.says()) === '', [await mira.undoTitle(), await mira.says()]);

// ---- on a phone ----
const phone = await atMap(browser, world, 'mira', world.hand, { shots, name: 'phone-', phone: true, light: true });
await phone.open(9);
await phone.choose('Everybody knows three songs');
await phone.page.locator('.map-strip [data-say=green]').click();
await poll(async () => (await node.value('soa://songs', 'soa://status')) === 'green');
await phone.page.keyboard.press('Escape');
await phone.settle(500);
await phone.shot('5-undo');
ok('and stands whole in the window, also beside long names', await phone.page.evaluate(() => [...document.querySelectorAll('.tools button')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })), await phone.page.evaluate(() => [...document.querySelectorAll('.tools button')].map((b) => [b.innerText, Math.round(b.getBoundingClientRect().right)])));
await phone.page.locator('.tools [data-tool=undo]').click();
ok('on a phone the arrow in the row takes it back', await poll(async () => (await node.value('soa://songs', 'soa://status')) === 'red', 6000), await node.value('soa://songs', 'soa://status'));
ok('no mistakes on the pages', ![mira, yuki, phone].some((p) => p.errors.length), [mira.errors, yuki.errors, phone.errors]);
await browser.close();
end();
