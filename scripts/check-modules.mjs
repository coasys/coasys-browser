/**
 * The DNA page: the modules that are installed, each with a sign of what happens in it, and an opened one as the river of its flows. All that
 * could be changed on the page before can be reached (`BEFORE`, counted on the page as it was on 29 December with `deeds.mjs`). Hall gives
 * no permission to change it, the field guide has no DNA, a made-up space has 40 kinds, 14 of them built in, and a made-up garden street has
 * our sets. With AD4M_WORLD also a space a node really holds.
 *
 *   PORT=… node scripts/check-modules.mjs [folder for pictures]
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { deedsOf } from './deeds.mjs';
import { counter, launch, person, poll, sourceOf } from './lib.mjs';
import { garden } from './modules-street.mjs';

const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const { ok, end } = counter();
const browser = await launch();
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const text = (page, q = '.flipside .dna') => page.evaluate((x) => [...document.querySelectorAll(x)].map((e) => e.innerText ?? e.textContent).join('\n'), q);
const DEEDS = (kinds) => kinds.flatMap((k) => [`!edit ${k}`, `!field ${k}`, `!flow ${k}`, `!make ${k}`]);
const BEFORE = {
  notes: [...['affairs', 'coasys', 'decisions', 'events', 'lending', 'library', 'lines', 'talk', 'tasks', 'topics'].map((k) => `!bundle ${k}`), '!kind', ...DEEDS(['Note', 'Subject', 'Thread'])],
  hall: ['Gathering', 'Person', 'Poll', 'Task', 'Thread', 'Word'].map((k) => `!make ${k}`),
};
const plumbing = ['we://ModelRun', 'we://Template', 'we://Theme', 'we://Space', 'we://Shape', 'we://Policy', 'we://Role', 'we://Signal', 'we://Placement', 'we://Amendment', 'we://Wiring', 'we://BundleListing', 'ad4m://one', 'ad4m://two'];
const shape = (name, address = '') => `    SHAPE\n      NAME ${name}\n      LABEL "${name}"\n${address ? `      ADDRESS "${address}"\n` : ''}      PROPERTY ( NAME name, TYPE string )\n      RELATION ( NAME part_of, SHAPE ${name} )\n`;
const many = `PERSPECTIVE many\n  NAME "Many kinds"\n  DNA\n    MAY ( VALUE dna )\n${Array.from({ length: 26 }, (_, i) => shape(`Kind${i}`)).join('')}${plumbing.map((a, i) => shape(`Built${i}`, a)).join('')}`;
/** Words that lie on other words of a drawing, and what of it is over the edge. */
const clear = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll('.dna-water .river text')].map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent, x: r.x, y: r.y + 3, r: r.right, b: r.bottom - 3 }; });
  const out = all.filter((a) => a.x < -1 || a.r > innerWidth + 1).map((a) => `${a.t} is over the edge`);
  all.forEach((a, i) => { for (const b of all.slice(i + 1)) if (a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1) out.push(`${a.t} on ${b.t}`); });
  return out;
});

async function wide() {
  const w = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { shut: true, one: true });
  const { page } = w;
  const to = async (word) => { await page.evaluate((x) => window.browser.flip.open(window.browser.flip.at.source, { word: x }), word); await w.settle(150); };
  const press = async (q) => { await page.locator(q).first().click(); await w.settle(150); };
  const word = () => page.evaluate(() => window.browser.flip.at?.word);
  await page.evaluate(([a, b]) => { window.browser.world.hold('garden', a); window.browser.world.hold('many', b); }, [garden(), many]);

  // ---- the first view ----
  await w.go('garden|', 'garden|/?');
  const names = await page.locator('.dna-module b').allInnerTexts();
  ok('the modules that are installed stand as cards, what nobody brought is “Made here”', names.join() === 'State of affairs,Tasks,Decisions,Made here', names);
  ok('each has a sign and one sentence', (await page.locator('.dna-module .sign circle').count()) >= 7 && (await page.locator('.dna-module small').allInnerTexts()).every((t) => t.length > 5));
  ok('and nothing else: no kind, no field and no set is told there', !/requires|What it brings|New kind/.test(await text(page)) && (await page.locator('.dna-offer').count()) === 0, await text(page));
  const line = await page.evaluate(() => { const r = document.querySelector('.askline').getBoundingClientRect(); const h = document.querySelector('.dna h1').getBoundingClientRect(); const c = document.querySelector('.dna-module').getBoundingClientRect(); return [document.querySelectorAll('.askline').length, r.top >= h.bottom, r.bottom <= c.top, Boolean(document.querySelector('.dna .askline'))]; });
  ok('the one line for the agent stands in the page, between the name and the modules', line.join() === '1,true,true,true', line);
  await shot(page, '1-first');

  // ---- a module ----
  await press('.dna-module[data-word="@tasks"]');
  ok('a press opens one: the river of its flow', (await word()) === '@tasks' && (await page.locator('.dna-water .rv-water').count()) > 3, await word());
  const said = await page.locator('.dna-water .river text').allTextContents();
  ok('its words are the names of the DNA', ['Doing', 'open', 'doing', 'done', 'task'].every((t) => said.includes(t)), said);
  ok('the line is at the bottom again, and there is one', await page.evaluate(() => { const l = document.querySelectorAll('.askline'); return l.length === 1 && l[0].parentElement === document.body && l[0].getBoundingClientRect().bottom > innerHeight - 40; }));
  await shot(page, '2-module');
  await press('.river g[data-word=Task]');
  ok('a press on a kind: what it is for, its fields and what one may do with it', (await word()) === 'Task' && /somebody says needs doing/.test(await text(page, '.dna-side')) && /due/i.test(await text(page, '.dna-side')) && (await page.locator('.dna-side [data-word^="!"]').count()) === 4, await text(page, '.dna-side'));
  await shot(page, '3-kind');
  await press('.river g[data-word="Task>Doing"]');
  ok('a press on a flow: its states and the steps between them', /begin → doing/.test(await text(page, '.dna-side')) && /nobody has begun/.test(await text(page, '.dna-side')), await text(page, '.dna-side'));
  await page.keyboard.press('Alt+ArrowLeft');
  await w.settle(150);
  ok('back leads to the one before', (await word()) === 'Task', await word());
  await press('.dna-x');
  ok('it is put away, and the module stays', (await word()) === '@tasks' && !(await page.locator('.dna-side').count()), await word());
  await page.locator('.river g[data-word=Task]').focus();
  await page.keyboard.press('Enter');
  await w.settle(150);
  ok('with the keys too', (await word()) === 'Task', await word());
  await press('.dna-back');
  ok('and back to all of them', (await word()) === '' && (await page.locator('.dna-module').count()) === 4, await word());
  await to('@decisions');
  ok('two people have to agree: said at the flow, and two dots on the line', (await page.locator('.rv-who').count()) === 2);
  await to('Decision>Deciding');
  ok('in words too', /2 people have to say so/.test(await text(page, '.dna-side')), await text(page, '.dna-side'));
  await to('@affairs');
  ok('a set without a flow has none on the page: a still disc, and the kind is read about', (await page.locator('.dna-water .rv-water').count()) === 0 && /State of affairs/.test(await text(page, '.dna-side')), await text(page));
  await to('@');
  const all = await page.locator('.dna-water .river text').allTextContents();
  ok('all together: every kind and every flow', ['Doing', 'Deciding', 'state of affairs', 'bed', 'plant', 'option'].every((t) => all.includes(t)), all);
  const over = await clear(page);
  ok('no word lies on another', !over.length, over);
  await shot(page, '4-together');

  // ---- the library ----
  await to('');
  await press('.dna-add');
  const sets = await page.locator('.dna-more .dna-offer').evaluateAll((l) => l.map((e) => e.dataset.bundle));
  ok('“Add” opens what one can bring in, at the side, without what is here', sets.length >= 6 && !sets.includes('tasks') && sets.includes('topics') && (await page.locator('.dna-module').count()) === 4, sets);
  await shot(page, '5-library');
  await press('.dna-more .dna-x');
  ok('and it is put away', !(await page.locator('.dna-more').count()));

  // ---- places of other sorts ----
  await w.go('hall|', 'hall|/?');
  await page.locator('.dna-about > summary').click();
  ok('hall: what it says of itself is there, one press away', /roof of the hall/.test(await text(page)) && /rules are kept by/.test(await text(page)), await text(page));
  ok('hall: nothing to add or to change', !(await page.locator('.dna-add, .dna [data-word="!kind"]').count()));
  await w.go('field-guide|', 'field-guide|/?');
  ok('field guide: the place, with no module, no way to add one and nothing built in', /Levels Naturalists/.test(await text(page)) && !(await page.locator('.dna-module, .dna-add, [data-word="@built-in"]').count()), await text(page));
  await w.go('many|', 'many|/?');
  ok('forty kinds: one module, and the built-in ones are a quiet word', (await page.locator('.dna-module').count()) === 1 && /Built in: 14/.test(await text(page, '.dna-next')), await text(page));
  await press('[data-word="@built-in"]');
  ok('behind it is each of them', (await page.locator('.river g[data-word^=Built]').count()) === 14);
  await to('@own');
  ok('and all of its own are in the other', (await page.locator('.river g[data-word^=Kind]').count()) === 26);
  await shot(page, '6-many');
  await press('.dna-head [data-word="!kind"]');
  ok('a new kind is still the form it was', /new kind of thing/i.test(await text(page, 'dialog.kind')));
  await page.locator('dialog.kind button', { hasText: 'Close' }).click();

  // ---- all that could be done before ----
  for (const [source, before] of Object.entries(BEFORE)) {
    await w.go(`${source}|`, `${source}|/?`);
    const now = await deedsOf(w, source);
    const lost = before.filter((d) => !now.includes(d));
    ok(`${source}: all ${before.length} things one could do on the page before are reached by pressing`, before.length > 5 && !lost.length, { lost });
    const more = now.filter((d) => !before.includes(d));
    ok(`${source}: and none is offered that was not`, !more.filter((d) => d !== '!look').length, more);
  }
  ok('nothing went wrong on the page', !w.errors.length, w.errors);
  await page.context().close();
}

async function phone() {
  const w = await person(await browser.newContext({ viewport: { width: 390, height: 844 } }), { shut: true, one: true });
  const { page } = w;
  await page.evaluate((a) => window.browser.world.hold('garden', a), garden({ flows: true }));
  await w.go('garden|', 'garden|/?');
  ok('phone: the modules stand under each other', await page.locator('.dna-module').evaluateAll((l) => l.every((e, i) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && (!i || r.top >= l[i - 1].getBoundingClientRect().bottom); })));
  await shot(page, '7-phone');
  for (const key of ['tasks', 'affairs', 'decisions']) {
    await page.evaluate((k) => window.browser.flip.open('garden', { word: `@${k}` }), key);
    await w.settle(200);
    const over = await clear(page);
    ok(`phone, ${key}: the river runs downwards, every word has its place`, !over.length && await page.evaluate(() => { const v = document.querySelector('.dna-water .river').viewBox.baseVal; return v.height > v.width; }), over);
    await shot(page, `7-phone-${key}`);
  }
  await page.evaluate(() => window.browser.flip.open('garden', { word: 'Task' }));
  await w.settle(400);
  ok('phone: what one asked for is led to, below the river', await page.evaluate(() => { const r = document.querySelector('.dna-side').getBoundingClientRect(); return r.top < innerHeight - 100 && r.width > 300 && r.top >= document.querySelector('.dna-water').getBoundingClientRect().bottom - 8; }));
  ok('nothing went wrong on the phone', !w.errors.length, w.errors);
  await page.context().close();
}

/** Over a throwaway executor: the same page, of a space the node really holds. */
async function live() {
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  if (!world.spaces?.river) return;
  const s = sourceOf(world, world.spaces.river.uuid);
  const w = await person(await browser.newContext({ viewport: { width: 1440, height: 900 } }), { url: world.url, token: world.token, shut: true, one: true });
  await w.go(`${s}|`, `${s}|/?`);
  ok('a real space: its name, and its kinds in a module', await poll(async () => /river watch/i.test(await text(w.page)) && (await w.page.locator('.dna-module[data-kinds~=Observation]').count()) === 1, 20000), await text(w.page));
  await shot(w.page, '8-ad4m');
  await w.page.locator('.dna-module[data-kinds~=Observation]').click();
  ok('opened, they are drawn', await poll(async () => (await w.page.locator('.river g[data-word=Observation]').count()) >= 1, 5000));
  await shot(w.page, '8-ad4m-opened');
  ok('a real space: nothing went wrong on the page', !w.errors.length, w.errors);
}
await wide();
await phone();
if (process.env.AD4M_WORLD && existsSync(`${process.env.AD4M_WORLD}/world.json`)) await live();
await browser.close();
end();
