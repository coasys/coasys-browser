/**
 * The DNA page is the map of a place: flows, kinds and views. Hall has a roof and no permission to
 * change it. The field guide has no DNA. A made-up space has 40 kinds, 14 of them built in.
 *
 *   PORT=… node scripts/check-dna-map.mjs [folder for pictures]
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { counter, launch, person, poll, sourceOf } from './lib.mjs';

const shots = process.argv[2] || '/mnt/hdd/work/browser-qa/map-m5/shots';
mkdirSync(shots, { recursive: true });
const { ok, end } = counter();
const browser = await launch();
const textOf = (page, q) => page.locator(q).innerText();
const shot = (page, name) => page.screenshot({ path: `${shots}/${name}.png` });
const labels = (page) => page.locator('.dna-col').nth(1).locator('.dna-card b').allTextContents();
const press = async (page, q) => { await page.locator(q).evaluate((el) => el.scrollIntoView({ block: 'center' })); await page.locator(q).click(); };

const plumbing = ['we://ModelRun', 'we://Template', 'we://Theme', 'we://Space', 'we://Shape', 'we://Policy', 'we://Role', 'we://Signal', 'we://Placement', 'we://Amendment', 'we://Wiring', 'we://BundleListing', 'ad4m://one', 'ad4m://two'];
const shape = (name, address = '') => `    SHAPE\n      NAME ${name}\n      LABEL "${name}"\n${address ? `      ADDRESS "${address}"\n` : ''}      PROPERTY ( NAME name, TYPE string )\n      RELATION ( NAME part_of, SHAPE ${name} )\n`;
const many = `PERSPECTIVE many
  NAME "Many kinds"
  WHAT_FOR "A space with more kinds than fit in one glance"
  DNA
    MAY ( VALUE dna )
${Array.from({ length: 26 }, (_, i) => shape(`Kind${i}`)).join('')}${plumbing.map((a, i) => shape(`Built${i}`, a)).join('')}`;

const wide = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: '/tmp/map-m5-video', size: { width: 1440, height: 900 } } });
const w = await person(wide, { shut: true });
const { page } = w;

await w.go('hall|', 'hall|/?');
const hall = await textOf(page, '.dna');
ok('hall: what the place is, then its kinds and the flow', /what this space is about/i.test(hall) && /roof of the hall/.test(hall) && /Task/.test(hall) && /Person/.test(hall) && /Work/.test(hall), hall.slice(0, 700));
ok('hall: no offer to add a kind', !/add a kind of thing/.test(hall), hall.slice(0, 400));
ok('hall: a line joins what belongs together', (await page.locator('.dna-ink path').count()) > 2);
ok('hall: wide, the sentences sit beside the map', await page.evaluate(() => { const d = document.querySelector('.dna'); const p = d?.querySelector('.dna-side')?.getBoundingClientRect(); const b = d?.querySelector('.dna-board')?.getBoundingClientRect(); return Boolean(d && !d.classList.contains('compact') && p && b && p.width > 200 && p.left >= b.right - 8); }));
await shot(page, '01-hall-wide');
await press(page, '[data-card="kind:Task"]');
await page.waitForTimeout(200);
const task = await textOf(page, '.dna-side');
ok('hall: pressing a kind says what it is for', /one of us does for all of us/.test(task) && /what this place is/.test(task) === false, task.slice(0, 400));
await shot(page, '02-hall-kind');
await press(page, '[data-card="flow:Work"]');
await page.waitForTimeout(200);
ok('hall: pressing a flow says how it moves', /how a task moves on|takes it from/.test(await textOf(page, '.dna-side')));

await w.go('field-guide|', 'field-guide|/?');
const guide = await textOf(page, '.dna');
ok('field guide: the place, with no DNA and no built-in pile', /Levels Naturalists/.test(guide) && !/add a kind of thing/.test(guide) && !/Built in/.test(guide), guide.slice(0, 500));
await shot(page, '03-field-guide-wide');

await page.evaluate((t) => window.browser.world.hold('many', t), many);
await w.go('many|', 'many|/?');
const closed = await labels(page);
ok('forty kinds: the space’s own first, and the built-in ones closed', closed.length === 27 && closed.at(-1) === 'Built in: 14' && closed[0] === 'Kind0', closed);
await shot(page, '04-forty-closed');
await press(page, '[data-builtin="closed"]');
await page.waitForTimeout(250);
const opened = await labels(page);
ok('forty kinds: opening them shows each one, fainter', !opened.includes('Built in: 14') && opened.length === 40 && (await page.locator('.dna-card[data-faint]').count()) === 14, opened.slice(-16));
await shot(page, '05-forty-open');
await page.locator('[data-word="!kind"]').last().click();
ok('a new kind is still the form it was', (await page.locator('dialog.kind').count()) === 1 && /new kind of thing/i.test(await textOf(page, 'dialog.kind')));
await page.locator('dialog.kind button', { hasText: 'Close' }).click();

await w.go('notes|', 'notes|/?');
const notes = await textOf(page, '.dna');
ok('notes: adding a kind is still said, for who may', /add a kind of thing/.test(notes), notes.slice(0, 500));
await page.locator('.dna [data-word="!kind"]').last().click();
ok('notes: and it opens the same form', (await page.locator('dialog.kind').count()) === 1);
await page.locator('dialog.kind button', { hasText: 'Close' }).click();
await shot(page, '06-notes-wide');
await w.go('notes|', 'notes|/?Note');
ok('a kind is said beside the map, and is lit on it', /thought, before it is lost/.test(await textOf(page, '.flipside .dna-side')) && (await page.locator('.flipside [data-card="kind:Note"][aria-pressed=true]').count()) === 1, await textOf(page, '.flipside .dna-side'));
ok('nothing went wrong on the page', w.errors.length === 0, w.errors);
await page.close();
await wide.close();

const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p = await person(phone, { shut: true });
await p.go('hall|', 'hall|/?');
ok('hall on a phone: the sentences sit under the map', await p.page.evaluate(() => { const d = document.querySelector('.dna'); const pane = d?.querySelector('.dna-side')?.getBoundingClientRect(); const board = d?.querySelector('.dna-board')?.getBoundingClientRect(); return Boolean(d?.classList.contains('compact') && pane && board && pane.width > 100 && pane.top >= board.bottom - 8); }));
await shot(p.page, '07-hall-phone');
await press(p.page, '[data-card="kind:Person"]');
await p.page.waitForTimeout(200);
await shot(p.page, '08-hall-phone-kind');
await p.go('field-guide|', 'field-guide|/?');
await shot(p.page, '09-field-guide-phone');
await p.page.evaluate((t) => window.browser.world.hold('many', t), many);
await p.go('many|', 'many|/?');
ok('forty kinds on a phone stay closed', (await labels(p.page)).at(-1) === 'Built in: 14');
await shot(p.page, '10-forty-phone');
ok('nothing went wrong on the phone', p.errors.length === 0, p.errors);
await p.page.close();
await phone.close();

// Once, over a throwaway executor: the same page, of a space the node really holds.
if (process.env.AD4M_WORLD && existsSync(`${process.env.AD4M_WORLD}/world.json`)) {
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const s = sourceOf(world, world.spaces.river.uuid);
  const live = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { url: world.url, token: world.token, shut: true });
  await live.go(`${s}|`, `${s}|/?`);
  const seen = await poll(async () => /Place/.test(await textOf(live.page, '.dna')), 20000);
  const body = await textOf(live.page, '.dna');
  ok('a real space: what it is, and the kinds it holds', seen && /what this space is about/i.test(body) && /river watch/i.test(body) && /Observation/.test(body), body.slice(0, 700));
  await shot(live.page, '12-ad4m-river');
  const phoneLive = await person(await browser.newContext({ viewport: { width: 390, height: 844 } }), { url: world.url, token: world.token, shut: true });
  await phoneLive.go(`${s}|`, `${s}|/?`);
  await poll(async () => /Place/.test(await textOf(phoneLive.page, '.dna')), 20000);
  ok('a real space on a phone: the sentences sit under the map', await phoneLive.page.evaluate(() => { const d = document.querySelector('.dna'); const pane = d?.querySelector('.dna-side')?.getBoundingClientRect(); const board = d?.querySelector('.dna-board')?.getBoundingClientRect(); return Boolean(d?.classList.contains('compact') && pane && board && pane.top >= board.bottom - 8); }));
  await shot(phoneLive.page, '13-ad4m-river-phone');
  ok('a real space: nothing went wrong on the page', live.errors.length === 0 && phoneLive.errors.length === 0, [...live.errors, ...phoneLive.errors]);
  await live.page.close();
  await phoneLive.page.close();
}

await browser.close();
end();
