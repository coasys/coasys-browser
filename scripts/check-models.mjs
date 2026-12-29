/**
 * Changing the models of a shared place, by two people at two nodes (`people-world.mjs`): what is written, what the other one sees, what happens to
 * the things that are there, and two who change the same model at the same moment. Read back with AD4M's own client.
 *
 *   PORT=… AD4M_WORLD=… node scripts/check-models.mjs [folder for pictures]
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const { Perspective, Literal } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
setTimeout(() => { console.error('It took more than three minutes'); process.exit(1); }, 180_000).unref();
const [mc, yc] = [world.mira, world.yuki].map((n) => new Ad4mClient(n.url, n.admin));
const own = await mc.perspective.add('Models yard');
const server = (await mc.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;
const lang = await mc.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'Models yard' }));
const url = await mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
const theirs = await yc.neighbourhood.joinFromUrl(url);
const said = (predicate, word) => ({ source: `ad4m://obj/${own.uuid}`, predicate, target: Literal.from(word).toUrl() });
await mc.perspective.addLinks(own.uuid, [{ source: `ad4m://obj/${own.uuid}`, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', 'Models yard'), said('we://uuid', own.uuid), said('we://url', url.replace(/^\w+:\/\//, ''))]);
const at = { mira: sourceOf(world.mira, own.uuid), yuki: sourceOf(world.yuki, theirs.uuid) };
const browser = await launch();
const open = async (name, n) => person(await browser.newContext({ viewport: { width: 1440, height: 1000 } }), { url: n.url, token: n.token, shots, name: `${name}-`, shut: true, one: true });
const [mira, yuki] = await Promise.all([open('mira', world.mira), open('yuki', world.yuki)]);
for (const w of [mira, yuki]) w.page.setDefaultTimeout(10_000);
const on = (w, s, word) => w.page.evaluate(([x, y]) => window.browser.flip.open(x, { word: y }), [s, word]).then(() => w.settle(200));
await Promise.all([mira.go(`${at.mira}|`), yuki.go(`${at.yuki}|`)]);
const bundle = await mira.page.evaluate(() => window.browser.sets.find((x) => x.key === 'tasks').bundle);
await mira.page.evaluate(([s, t]) => window.browser.change(s, '', 'bring', t, true), [at.mira, bundle]);
const CLS = 'coasys://dna/tasks/Task';
const proxy = async (c, uuid) => (await c.perspective.all()).find((x) => x.uuid === uuid);
const shape = async (c, uuid) => (await (await proxy(c, uuid)).shapes([CLS]))[0]?.shape.toJSON();
const prop = async (c, uuid, name) => (await shape(c, uuid))?.properties.find((p) => p.name === name);
await poll(async () => Boolean(await shape(yc, theirs.uuid)), 30_000);
for (const [title, notes] of [['Rake the leaves', 'by the gate'], ['Fix the tap', undefined]]) await (await proxy(mc, own.uuid)).mutate([{ op: 'create', class: CLS, id: `task://${title.replace(/ /g, '-')}`, values: { title, ...(notes ? { notes } : {}) } }], { returns: { kind: 'none' } });
const things = async (c, uuid) => ((await c.perspective.modelQuery(uuid, CLS, JSON.stringify({ limit: 50 }))).instances);
await poll(async () => (await things(yc, theirs.uuid)).length === 2, 30_000);
const hasCard = (w) => poll(async () => (await w.page.locator('[data-model=Task] .md-row').count()) >= 5, 30_000);
await Promise.all([on(mira, at.mira, '@tasks'), on(yuki, at.yuki, '@tasks')]);
ok('both see the model with its properties', (await hasCard(mira)) && (await hasCard(yuki)), await mira.page.locator('.dna').innerText());
const row = (w, name) => w.page.locator(`[data-model=Task] [data-row="${name}"]`);
const text = (w, q) => w.page.evaluate((x) => [...document.querySelectorAll(x)].map((e) => e.innerText).join('\n'), q);
const name = async (w, r, to) => { await row(w, r).locator('.md-name').click(); await w.page.keyboard.press('Control+A'); await w.page.keyboard.type(to); };
const take = (w) => w.page.locator('.md-bar .dna-yes').click();
const done = (w) => poll(async () => !(await w.page.locator('.md-bar').count()), 25_000);

// ---- real things on the river: one moves a thing on, the other sees it go to the next stretch ----
/** The stretch of its river a thing stands over, counted from the left by the seams; undefined while it is not there. */
const stretch = (w, title) => w.page.evaluate((t) => {
  const thing = [...document.querySelectorAll('.dna-water .rv-thing')].find((e) => e.querySelector('text').textContent === t);
  if (!thing) return undefined;
  const x = thing.querySelector('circle').getBoundingClientRect().x;
  return { at: [...document.querySelectorAll('.dna-water .rv-seam')].filter((e) => e.getBoundingClientRect().x < x).length, colour: getComputedStyle(thing.querySelector('circle')).fill };
}, title);
const stands = (w, title, at) => poll(async () => (await stretch(w, title))?.at === at, 30_000);
const step = async (w, source, title, action) => {
  const address = await w.page.evaluate(([s, t]) => { const id = window.browser.world.allOf(s).things.find((x) => x.name === t).id; return decodeURIComponent(id.slice(s.length + 1)); }, [source, title]);
  // What can be done with it is known when it has been read.
  await poll(async () => (await w.tree(source, address)).includes(action), 20_000);
  return w.page.evaluate(([s, id, a]) => window.browser.send(s, id, a, {})[0], [source, address, action]);
};
ok('tasks of the real space stand where their flow begins, for both', (await stands(mira, 'Rake the leaves', 0)) && (await stands(yuki, 'Rake the leaves', 0)) && (await stands(yuki, 'Fix the tap', 0)), [await stretch(mira, 'Rake the leaves'), await stretch(yuki, 'Rake the leaves')]);
const before_ = await stretch(yuki, 'Rake the leaves');
await yuki.shot('0-task-open');
const sent = await step(mira, at.mira, 'Rake the leaves', 'Doing.begin');
ok('one moves a task on: the other one sees it go to the next stretch, on the open page', await stands(yuki, 'Rake the leaves', 1), [sent, await stretch(yuki, 'Rake the leaves')]);
ok('with another colour, and the other task has not moved', (await stretch(yuki, 'Rake the leaves'))?.colour !== before_?.colour && (await stretch(yuki, 'Fix the tap'))?.at === 0, [before_, await stretch(yuki, 'Rake the leaves')]);
ok('and who moved it sees it there too', await stands(mira, 'Rake the leaves', 1), await stretch(mira, 'Rake the leaves'));
await yuki.shot('0-task-doing');

await mira.page.evaluate(([s, t]) => window.browser.change(s, '', 'bring', t, true), [at.mira, await mira.page.evaluate(() => window.browser.sets.find((x) => x.key === 'decisions').bundle)]);
const DECISION = 'coasys://dna/decisions/Decision';
await poll(async () => (await (await proxy(yc, theirs.uuid)).shapes([DECISION])).length === 1, 30_000);
await (await proxy(mc, own.uuid)).mutate([{ op: 'create', class: DECISION, id: 'decision://shed', values: { title: 'One shed for all' } }], { returns: { kind: 'none' } });
await Promise.all([on(mira, at.mira, '@decisions'), on(yuki, at.yuki, '@decisions')]);
ok('a decision stands where it is proposed, for both', (await stands(mira, 'One shed for all', 0)) && (await stands(yuki, 'One shed for all', 0)), [await stretch(mira, 'One shed for all'), await stretch(yuki, 'One shed for all')]);
await step(mira, at.mira, 'One shed for all', 'Deciding.agree');
await yuki.page.waitForTimeout(6000);
ok('one of two has said yes: it has not moved', (await stretch(yuki, 'One shed for all'))?.at === 0 && (await stretch(mira, 'One shed for all'))?.at === 0, [await stretch(mira, 'One shed for all'), await stretch(yuki, 'One shed for all')]);
await step(yuki, at.yuki, 'One shed for all', 'Deciding.agree');
ok('the second says yes: it goes on to agreed, for both', (await stands(yuki, 'One shed for all', 1)) && (await stands(mira, 'One shed for all', 1)), [await stretch(mira, 'One shed for all'), await stretch(yuki, 'One shed for all')]);
await mira.shot('0-decision-agreed');
await Promise.all([on(mira, at.mira, '@tasks'), on(yuki, at.yuki, '@tasks')]);
ok('turned to the tasks again, the moved one is where it was', await stands(yuki, 'Rake the leaves', 1), await stretch(yuki, 'Rake the leaves'));

// ---- another word ----
await name(mira, 'due', 'ready by');
await take(mira);
ok('another word for a property is written', await done(mira), await text(mira, '.md-bar'));
ok('and the other one reads it', await poll(async () => /ready by/i.test(await text(yuki, '[data-row=due]')), 25_000), await text(yuki, '[data-model=Task]'));
ok('in the DNA it is the property it was', Boolean(await prop(yc, theirs.uuid, 'due')), (await shape(yc, theirs.uuid))?.properties.map((p) => p.name));

// ---- two at the same moment, two properties ----
await name(mira, 'who', 'who takes it');
await mira.page.locator('[data-model=Task] .md-add button').first().click();
await mira.page.keyboard.type('Cost');
await name(yuki, 'notes', 'what to know');
await yuki.page.locator('[data-model=Task] .md-add button').first().click();
await yuki.page.keyboard.type('Tools');
await Promise.all([take(mira), take(yuki)]);
ok('two change the model at the same moment: both go in', (await done(mira)) && (await done(yuki)), [await text(mira, '.md-bar'), await text(yuki, '.md-bar')]);
const all = async (w) => { const t = await text(w, '[data-model=Task]'); return ['who takes it', 'cost', 'what to know', 'tools', 'ready by'].every((x) => t.toLowerCase().includes(x)); };
ok('and both see all of it', (await poll(() => all(mira), 25_000)) && (await poll(() => all(yuki), 25_000)), [await text(mira, '[data-model=Task]'), await text(yuki, '[data-model=Task]')]);
await mira.shot('1-both');

// ---- the same property ----
await name(mira, 'cost', 'price');
await name(yuki, 'cost', 'euros');
await take(mira);
await done(mira);
await poll(async () => (await yuki.page.evaluate((s) => window.browser.world.about(s, 'Task')?.each?.fields.find((f) => f.name === 'cost')?.label, at.yuki)) === 'price', 25_000);
await take(yuki);
ok('the same property: the second one is told what it is now, and nothing is written over', (await poll(async () => /Somebody changed “price” meanwhile/.test(await text(yuki, '.md-bar')), 15_000)) && (await poll(async () => /price/.test(await text(mira, '[data-row=cost]')) || /Price/.test(await text(mira, '[data-row=cost]')), 3000)), [await text(yuki, '.md-bar'), await text(mira, '[data-row=cost]')]);
await yuki.shot('2-somebody-else');
await yuki.page.locator('.md-bar .dna-pill').click();

// ---- what is in things ----
await row(mira, 'notes').locator('.md-name').click();
await row(mira, 'notes').getByRole('switch', { name: 'needed' }).click();
await take(mira);
ok('needed while one lacks it: refused, with how many', await poll(async () => /1 of “task” has no “what to know”/.test(await text(mira, '.md-bar')), 15_000), await text(mira, '.md-bar'));
await mira.page.locator('.md-bar .dna-pill').click();
// That it is refused for a reason: written past the page, the thing without a value is not found any more.
const before = await shape(mc, own.uuid);
await mc.perspective.registerShapes(own.uuid, [{ ...before, properties: before.properties.map((p) => (p.name === 'notes' ? { ...p, min_count: 1 } : p)) }]);
const lacking = await poll(async () => (await things(mc, own.uuid)).length === 1, 5000);
ok('and that is what AD4M would do: the thing without one is not found', lacking, (await things(mc, own.uuid)).length);
await mc.perspective.registerShapes(own.uuid, [before]);
ok('it is found again when that is taken back', await poll(async () => (await things(mc, own.uuid)).length === 2, 10_000));
await poll(async () => !(await prop(yc, theirs.uuid, 'notes'))?.min_count, 20_000);

// ---- hidden, and taken away ----
await mira.page.waitForTimeout(800);
await row(mira, 'notes').locator('.md-name').click();
await row(mira, 'notes').locator('.md-hide').click();
await take(mira);
ok('hidden: the other one is not shown it either', (await done(mira)) && (await poll(async () => /what to know/i.test(await text(yuki, '.md-away')) && !(await row(yuki, 'notes').count()), 25_000)), [await text(mira, '.md-bar'), await text(yuki, '[data-model=Task]')]);
ok('and its value is where it was', (await things(yc, theirs.uuid)).some((t) => t.notes === 'by the gate'), await things(yc, theirs.uuid));
await yuki.page.locator('.md-away button').first().click();
await take(yuki);
ok('the other one shows it again', (await done(yuki)) && (await poll(async () => (await row(mira, 'notes').count()) === 1, 25_000)), await text(yuki, '.md-bar'));

// ---- a choice, with a colour, and the order ----
await row(mira, 'tools').locator('.md-name').click();
await row(mira, 'tools').locator('.md-kind').click();
await row(mira, 'tools').locator('.md-pick button', { hasText: 'choice' }).click();
for (const t of ['rake', 'spade']) { await row(mira, 'tools').locator('input[name=word]').fill(t); await mira.page.keyboard.press('Enter'); }
await row(mira, 'tools').locator('.md-chip', { hasText: 'spade' }).click();
await row(mira, 'tools').locator('.md-word [data-tint=water]').click();
await take(mira);
ok('a text becomes a choice: the words are in the shape', (await done(mira)) && (await poll(async () => JSON.stringify((await prop(yc, theirs.uuid, 'tools'))?.in?.map((x) => x.value)) === '["rake","spade"]', 25_000)), [await text(mira, '.md-bar'), await prop(yc, theirs.uuid, 'tools')]);
ok('with the colour somebody gave one', await poll(async () => (await yuki.page.locator('[data-row=tools] .md-words i[data-tint=water]').count()) === 1, 25_000), await yuki.page.locator('[data-row=tools]').innerHTML());
await row(mira, 'tools').locator('.md-name').click();
for (let i = 0; i < 6; i++) await mira.page.keyboard.press('Alt+ArrowUp');
await take(mira);
ok('the order is the same for both', (await done(mira)) && (await poll(async () => (await yuki.page.locator('[data-model=Task] .md-row').first().getAttribute('data-row')) === 'tools', 25_000)), [await text(mira, '.md-bar'), await text(yuki, '[data-model=Task]')]);
await mira.shot('3-end');
await yuki.shot('3-end');
// ---- the two facts of a flow, and the sentence ----
const flowNow = (w, a) => w.page.evaluate((x) => { const f = window.browser.world.about(x, 'Task')?.each?.flows[0]; return f && [f.name, f.gives, f.many, f.says, f.states.length, f.steps.length]; }, a);
ok('the sentence of the set is at the flow, at both', (await poll(async () => (await flowNow(yuki, at.yuki))?.[3] === 'A task gets done', 15_000)) && (await flowNow(mira, at.mira))?.[3] === 'A task gets done', [await flowNow(mira, at.mira), await flowNow(yuki, at.yuki)]);
const n = (s, v, ...c) => [s, v ?? null, false, c];
const no = await mira.page.evaluate(([a, t]) => window.browser.change(a, '', 'flow', t, true), [at.mira, n('FLOW', null, n('NAME', 'Doing'), n('FOR', 'Task'), n('GIVES', 'Task'), n('MANY', 'out'), n('SAYS', 'One task becomes several'))]);
ok('what comes out, one or many, and other words: written, and the other one reads it', no === '' && (await poll(async () => JSON.stringify(await flowNow(yuki, at.yuki)) === '["Doing",["Task"],"out","One task becomes several",3,4]', 25_000)), [no, await flowNow(yuki, at.yuki)]);
const flow = await (await proxy(yc, theirs.uuid)).getFlow('Doing');
ok('AD4M reads what comes out with its own word for it, and the flow is whole', JSON.stringify(flow.outputTypes) === JSON.stringify([CLS]) && flow.states.length === 3 && flow.transitions.length === 4, [flow.outputTypes, flow.states.length, flow.transitions.length]);
ok('what was made is all there', (await things(yc, theirs.uuid)).length === 2 && (await things(mc, own.uuid)).length === 2);
ok('nothing went wrong on the pages', !mira.errors.length && !yuki.errors.length, [...mira.errors, ...yuki.errors]);
await browser.close();
end();
