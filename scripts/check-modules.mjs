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
import { garden, kitchen, VIEW } from './modules-street.mjs';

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
  await page.evaluate((k) => window.browser.world.hold('kitchen', k), kitchen());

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
  await poll(async () => (await page.locator('.rv-thing').count()) > 0, 5000);
  const real = await page.evaluate(() => { const all = window.browser.world.allOf('garden|'.slice(0, -1)).things.filter((t) => t.kind === 'task' || t.state); const n = {}; for (const t of all) if (t.state) n[t.state] = (n[t.state] ?? 0) + 1; return { n, shown: [...document.querySelectorAll('.rv-thing')].map((e) => [e.dataset.thing, e.querySelector('text').textContent, e.querySelector('circle').getBoundingClientRect().x]), more: [...document.querySelectorAll('.rv-more')].map((e) => e.textContent), seams: [...document.querySelectorAll('.rv-seam')].map((e) => e.getBoundingClientRect().x) }; });
  const inState = await page.evaluate((ids) => ids.map((id) => window.browser.world.allOf('garden').things.find((t) => t.id === id)?.state), real.shown.map((x) => x[0]));
  const stretch = (x) => ['open', 'doing', 'done'][real.seams.filter((s) => s < x).length];
  ok('tasks of the space stand over the stretch they are in', real.shown.length === 9 && real.shown.every((x, i) => stretch(x[2]) === inState[i]), [real, inState]);
  ok('the line is at the bottom again, and there is one', await page.evaluate(() => { const l = document.querySelectorAll('.askline'); return l.length === 1 && l[0].parentElement === document.body && l[0].getBoundingClientRect().bottom > innerHeight - 40; }));
  await shot(page, '2-module');
  await press('.river g[data-word=Task]');
  ok('a press on a kind: what it is for, its fields and what one may do with it', (await word()) === 'Task' && /somebody says needs doing/.test(await text(page, '.dna-side')) && /due/i.test(await text(page, '.dna-side')) && (await page.locator('.dna-side [data-word^="!"]').count()) === 3 && (await page.locator('.dna-side .md-add button').count()) === 2, await text(page, '.dna-side'));
  await shot(page, '3-kind');
  await press('.river g[data-word="Task>Doing"]');
  ok('a press on a flow: its states and the steps between them', /begin → doing/.test(await text(page, '.dna-side')) && /nobody has begun/.test(await text(page, '.dna-side')), await text(page, '.dna-side'));
  await page.keyboard.press('Alt+ArrowLeft');
  await w.settle(150);
  ok('back leads to the one before', (await word()) === 'Task', await word());
  await press('.md h3 button');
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
  await to('@tasks');
  const thing = page.locator('.rv-thing').first();
  const id = await thing.getAttribute('data-thing');
  await thing.click();
  ok('a press on one turns the page, and it is chosen on the map', await poll(() => page.evaluate((i) => !window.browser.flip.at && !window.browser.flip.turning && window.browser.hands.chosen === i, id), 8000), [id, await page.evaluate(() => window.browser.hands.chosen)]);
  await shot(page, '11-on-the-map');
  await w.go('garden|', 'garden|/?@affairs');
  const said2 = await page.locator('.dna-water .river text').allTextContents();
  ok('two flows of one kind are two rivers, or one that runs on, and its model tells itself', (await page.locator('.dna-water .rv-water').count()) > 6 && ['Break down', 'Build'].every((w) => said2.includes(w)) && /How far it is/.test(await text(page, '[data-model=StateOfAffair]')) && /green/.test(await text(page, '[data-model=StateOfAffair]')), await text(page));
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
  await page.locator('.dna-about > summary').click();
  ok('field guide: what was read from what is in it, and that is said; no way to add, and nothing built in', /Levels Naturalists/.test(await text(page)) && /says nothing about itself/.test(await text(page)) && !(await page.locator('.dna-add, [data-word="@built-in"]').count()), await text(page));
  await w.go('many|', 'many|/?');
  ok('forty kinds: one module, and the built-in ones are a quiet word', (await page.locator('.dna-module').count()) === 1 && /Built in: 14/.test(await text(page, '.dna-next')), await text(page));
  await press('[data-word="@built-in"]');
  ok('behind it is each of them', (await page.locator('[data-model^=Built]').count()) === 14);
  await to('@own');
  ok('and all of its own are in the other', (await page.locator('[data-model^=Kind]').count()) === 26);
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

/** Changing the models in their rows, the diagram of them, and the views. */
async function edits() {
  const w = await person(await browser.newContext({ viewport: { width: 1440, height: 1000 } }), { shut: true, one: true });
  const { page } = w;
  page.setDefaultTimeout(6000);
  await page.evaluate(([a, b, c]) => { window.browser.world.hold('garden', a); window.browser.world.hold('kitchen', b); window.browser.world.hold('read', c); }, [garden(), kitchen(), garden({ may: 'VALUE create' }).replace('NEIGHBOURHOOD garden', 'NEIGHBOURHOOD read')]);
  const to = async (source, word) => { await page.evaluate(([s, x]) => window.browser.flip.open(s, { word: x }), [source, word]); await w.settle(150); };
  const card = (kind) => page.locator(`[data-model=${kind}]`);
  const row = (kind, name) => page.locator(`[data-model=${kind}] [data-row="${name}"]`);
  const says = (q) => text(page, q);
  const dna = () => page.evaluate(() => JSON.stringify((window.browser.world.about('garden', 'Task')?.each?.fields ?? []).map((f) => [f.name, f.label, f.type, f.required, f.options.map((o) => o.label)])));
  await w.go('garden|');
  await to('garden', '@tasks');
  await row('Task', 'due').locator('.md-name').click();
  ok('a press on a name: one writes it there, with no form and no box', (await page.locator('dialog[open]').count()) === 0 && (await page.evaluate(() => document.activeElement.matches('[data-row=due] input.md-name'))));
  await page.keyboard.press('Control+A');
  await page.keyboard.type('ready by');
  ok('it is a draft: the row is marked, one bar says so, and the place does not have it', (await row('Task', 'due').getAttribute('data-draft')) === '' && /1 change, for everybody here/.test(await says('.md-bar')) && !/ready by/.test(await dna()), await says('.md-bar'));
  await page.keyboard.press('Escape');
  ok('Esc takes the row back', !(await page.locator('.md-bar').count()) && /Due by/.test(await says('[data-row=due]')) && Boolean(await w.at().then((a) => /@tasks/.test(a))), await says('[data-model=Task]'));
  await row('Task', 'title').locator('.md-name').click();
  await page.keyboard.press('ArrowDown');
  ok('the arrows go through the rows', await page.evaluate(() => document.activeElement.closest('[data-row]')?.dataset.row === 'notes'), await page.evaluate(() => document.activeElement.outerHTML.slice(0, 90)));
  await page.keyboard.press('Alt+ArrowUp');
  ok('with Alt the row goes instead, and that is a change too', (await page.locator('[data-model=Task] .md-row').first().getAttribute('data-row')) === 'notes' && /1 change/.test(await says('.md-bar')));
  await row('Task', 'due').locator('.md-name').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('ready by');
  await row('Task', 'due').getByRole('switch', { name: 'needed' }).click();
  await card('Task').locator('.md-add button').first().click();
  for (const t of ['Cost', 'Tools']) { await page.keyboard.type(t); await page.keyboard.press('Enter'); }
  await page.keyboard.press('Escape');
  ok('new properties like a list: a name, Enter, the next', (await page.locator('[data-model=Task] [data-row^="+"]').count()) === 2 && /“Cost”, “Tools” are still empty in the 41 of “task”/.test(await says('.md-bar')), await says('.md-bar'));
  await page.locator('.md-bar .dna-yes').click();
  await poll(async () => /no “/.test(await says('.md-bar')), 3000);
  ok('what would make things vanish is refused, with how many, and the draft stays', /41 of “task” have no “due”/.test(await says('.md-bar')) && (await page.locator('.md-row[data-draft]').count()) >= 3 && !/ready by|cost/.test(await dna()), [await says('.md-bar'), await dna()]);
  await shot(page, '9-refused');
  await row('Task', 'due').locator('.md-name').click();
  await row('Task', 'due').getByRole('switch', { name: 'needed' }).click();
  await page.locator('.md-bar .dna-yes').click();
  ok('taken in: all of it is there, and nobody is asked twice', (await poll(async () => /ready by/.test(await dna()) && /"cost"/.test(await dna()) && /"tools"/.test(await dna()), 4000)) && !(await page.locator('dialog[open]').count()) && !(await page.locator('.md-bar').count()), [await dna(), await says('.md-bar')]);
  ok('in the order somebody gave it', JSON.parse(await dna())[0][0] === 'notes', await dna());
  await row('Task', 'title').locator('.md-name').click();
  ok('what a thing is called by stays, and that is said', /is called by it/.test(await says('[data-row=title]')) && !(await row('Task', 'title').locator('.md-hide').count()), await says('[data-row=title]'));
  await row('Task', 'who').locator('.md-name').click();
  ok('what can not be taken away says so there, and is hidden', /can not be taken away/.test(await says('[data-row=who]')), await says('[data-row=who]'));
  await row('Task', 'who').locator('.md-hide').click();
  await page.locator('.md-bar .dna-yes').click();
  ok('hidden: it is told, and can be shown again', (await poll(async () => /Who does it/.test(await says('.md-away')) && !(await page.locator('.md-bar').count()), 4000)) && !(await row('Task', 'who').count()), await says('[data-model=Task]'));
  // Somebody else changes the same property while one writes.
  await row('Task', 'notes').locator('.md-name').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('what to know');
  await page.evaluate(() => { const n = (s, v, ...c) => [s, v ?? null, false, c]; return window.browser.change('garden', '', 'shape', n('SHAPE', null, n('NAME', 'Task'), n('CHANGE', null, n('NAME', 'notes'), n('TO', null, n('LABEL', 'remarks')), n('WAS', null, n('LABEL', 'notes')))), true); });
  await page.locator('.md-bar .dna-yes').click();
  ok('somebody else changed the same meanwhile: it is said, and neither is lost', (await poll(async () => /Somebody changed “remarks” meanwhile/.test(await says('.md-bar')), 3000)) && /remarks/.test(await dna()) && (await page.locator('.md-row[data-draft]').count()) === 1, [await says('.md-bar'), await dna()]);
  await page.locator('.md-bar .dna-yes').click();
  ok('and pressed once more, now that one knows, it goes in', await poll(async () => /what to know/.test(await dna()), 3000), await dna());

  // ---- a relation, and a model that is not there yet ----
  await card('Task').locator('.md-add button').nth(1).click();
  await page.keyboard.type('needs');
  await card('Task').locator('input[name=make]').fill('garden tool');
  await page.locator('.md-bar .dna-yes').click();
  ok('a relation to a new model: both are there', await poll(async () => /garden tool/i.test(await says('[data-model=Task]')) && (await page.evaluate(() => window.browser.world.about('garden', 'GardenTool')?.each?.label)) === 'garden tool', 4000), await says('[data-model=Task]'));
  await to('garden', 'GardenTool');
  await poll(async () => (await page.locator('[data-model=GardenTool] .md-row').count()) === 1, 3000);
  ok('of a model nothing is made of, all can be changed', (await page.locator('[data-model=GardenTool] .md-row').count()) === 1);

  // ---- who may not ----
  await w.go('read|');
  await to('read', '@tasks');
  ok('who may not change it sees all of it, without a handle', /Due by/.test(await says('[data-model=Task]')) && !(await page.locator('.md-add').count()) && (await page.locator('.md-kind:not(.md-to):enabled').count()) === 0, await says('[data-model=Task]'));

  // ---- the diagram ----
  await w.go('kitchen|');
  await to('kitchen', '@own');
  await page.locator('.dna-switch button', { hasText: 'Diagram' }).click();
  await w.settle(200);
  const chart = await page.evaluate(() => ({ boxes: document.querySelectorAll('.bx-box').length, lines: [...document.querySelectorAll('.bx-line')].map((e) => e.getAttribute('aria-label')).sort(), over: [...document.querySelectorAll('.bx text')].filter((e) => { const r = e.getBoundingClientRect(); const f = document.querySelector('.bx').getBoundingClientRect(); return r.left < f.left || r.right > f.right || r.top < f.top || r.bottom > f.bottom; }).map((e) => e.textContent) }));
  ok('the diagram: a box for each model, a line for each relation, one or many, all in the frame', chart.boxes === 6 && chart.lines.join() === 'cooks: many,from: one,helper: one,menu: many,needs: many,shifts: many' && !chart.over.length, chart);
  await shot(page, '10-diagram');
  const seen = () => page.locator('.bx > svg').getAttribute('viewBox');
  const was = await seen();
  await page.evaluate(() => { document.querySelector('.flipside .dna').style.minHeight = '2000px'; });
  const at = await page.locator('.bx').boundingBox();
  await page.mouse.move(at.x + 300, at.y + 60);
  await page.mouse.wheel(0, 120);
  ok('the wheel over it is the page’s', (await poll(() => page.evaluate(() => document.querySelector('.flipside > .page').scrollTop > 40), 2000)) && (await seen()) === was);
  await page.locator('.bx [aria-label=Nearer]').click();
  ok('its button comes nearer, and another shows all of it again', (await seen()) !== was && (await page.locator('.bx [aria-label="All of it"]').click(), (await seen()) === was));
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.bx [aria-label="Save as a picture"]').click()]);
  const svg = readFileSync(await file.path(), 'utf8');
  ok('it can be saved as a picture', /^<svg/.test(svg) && /Ingredient/.test(svg) && !/NaN/.test(svg) && /\.svg$/.test(file.suggestedFilename()), svg.slice(0, 200));
  await page.locator('.bx-box[data-box=Dish]').click();
  await w.settle(200);
  ok('a press on a box opens the same card, to change it there', /Diet/.test(await says('[data-model=Dish]')) && (await card('Dish').locator('.md-add').count()) === 1);
  await page.locator('.dna-switch button', { hasText: 'Cards' }).click();

  // ---- the views ----
  await w.go('garden|');
  await page.evaluate((v) => window.browser.install('garden', v, {}, true), VIEW);
  await to('garden', '@tasks');
  ok('the views: map, list, and what somebody made here, each with a likeness', (await poll(async () => (await page.locator('.vw-one').count()) === 3, 3000)) && (await page.locator('.vw-one').last().locator('rect').count()) > 4 && /Tasks as cards/.test(await says('.vw')) && /editor for views comes later/.test(await says('.vw')), await says('.vw'));
  await page.locator('.vw-name[data-word]').click();
  await w.settle(150);
  ok('its name leads to its versions', /This is version 1/.test(await says('.dna-side')), await says('.dna-side'));
  await to('garden', '@tasks');
  await page.locator('.vw-open').nth(1).click();
  await w.settle(400);
  ok('a press opens it on the front', await page.evaluate(() => !window.browser.flip.at && window.browser.world.modeOf(window.browser.plane.current) === 'list'), await w.at());
  ok('nothing went wrong while changing', !w.errors.length, w.errors);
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
  ok('opened, they are drawn', await poll(async () => (await w.page.locator('[data-model=Observation] .md-row').count()) >= 1, 5000));
  await shot(w.page, '8-ad4m-opened');
  ok('a real space: nothing went wrong on the page', !w.errors.length, w.errors);
}
await wide();
await edits();
await phone();
if (process.env.AD4M_WORLD && existsSync(`${process.env.AD4M_WORLD}/world.json`)) await live();
await browser.close();
end();
