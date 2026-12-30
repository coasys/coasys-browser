/**
 * The two flows of “State of affairs”: where a thing stands is read from its colour, from its parts and from who carries it, and each step is one press.
 * In the page with a made-up street (`soa-street.mjs`); with AD4M_WORLD (`people-world.mjs` with MCP=1) also by two people at two nodes: a place that took
 * the set before there were flows, with 28 things in it, somebody who writes nothing but colours, as WE does, and a bot that has only the MCP tools.
 *
 * With MODEL_PORT, after `world-suggest.mjs`, also what a call suggests about a state that is there (`fake-model.mjs`).
 *
 *   PORT=… [AD4M_WORLD=…] [MODEL_PORT=…] [PART=dark|light|old|nodes|mend|talk] node scripts/check-stages.mjs [folder for pictures]
 */
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { proposal } from './flow-by-mcp.mjs';
import { Ad4mClient, counter, launch, person, poll, sourceOf, openKey } from './lib.mjs';
import { STATES, street } from './soa-street.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const browser = await launch();
const does = (part) => !process.env.PART || process.env.PART === part;
const open = async (more = {}, [width, height] = [1440, 900]) => quick(await person(await browser.newContext({ viewport: { width, height } }), { one: true, shut: true, strip: true, ...more }));
const quick = (p) => (p.page.setDefaultTimeout(8000), p);
const shot = (p, name) => shots && p.page.screenshot({ path: `${shots}/${name}.png` });
/** One thing by its name: where it stands, and what is said of it. */
const thing = (p, source, name) => p.page.evaluate(([s, n]) => { const m = window.browser.world.allOf(s); const t = m?.things.find((x) => x.name === n); return t ? { id: t.id, at: t.stage ? `${t.stage.flow}: ${t.stage.state}` : '', colour: m.marks[t.mark]?.value, off: t.off?.say ?? '', runs: Boolean(t.run), who: t.who?.name ?? '' } : null; }, [source, name]);
const pick = async (p, source, name) => { await p.page.evaluate(([s, n]) => { const { world, map } = window.browser; const it = world.allOf(s).things.find((t) => t.name === n); map.show(it.id); map.choose(it.id); }, [source, name]); await p.settle(350); };
/** What stands beside the chosen thing. */
const strip = (p) => p.page.evaluate(() => { const e = document.querySelector('.map-strip'); const q = (s) => [...e.querySelectorAll(s)]; return e.hidden ? null : { at: e.querySelector('.stands')?.textContent ?? '', steps: q('[data-step]').map((b) => b.textContent), dots: q('.dots [data-say]').map((b) => b.dataset.say), asks: q('.says:not(.dots) [data-say]').map((b) => b.textContent), shown: e.querySelector('.shown')?.textContent ?? '', link: e.querySelector('a.shown')?.href ?? '', note: e.querySelector('.note')?.textContent ?? '' }; });
const press = async (p, words) => { await p.page.locator('.map-strip [data-step]', { hasText: new RegExp(`^${words}$`) }).click(); await p.page.waitForTimeout(120); };
const stands = (p, source, name, at, ms = 8000) => poll(async () => (await thing(p, source, name))?.at === at, ms);

async function page(look) {
  const p = await open();
  const S = 'street';
  await p.page.evaluate(([t, l]) => { window.browser.look.choose(`glow-${l}`); window.browser.world.hold('street', t); }, [street(), look]);
  await p.go('street|');
  await poll(async () => thing(p, S, 'The gate closes by itself'), 8000);
  const all = Object.fromEntries(await Promise.all(STATES.map(async ([id, name]) => [id, await thing(p, S, name)])));
  ok(`${look}: red without parts is unclear, a leaf is ready, green is true, purple is in no flow`, [all.news, all.b3, all.b1, all.cut].map((t) => t.at).join() === 'BreakDown: unclear,Build: ready,Build: true,', all);
  ok(`${look}: a leaf that somebody carries is being built, one that was shown is to check, proposed parts stay red`, [all.w1, all.b2, all.party].map((t) => `${t.at} ${t.colour}`).join() === 'Build: being built leaf,Build: to check leaf,BreakDown: parts proposed red', [all.w1, all.b2, all.party]);
  ok(`${look}: only what is on its way has the ring of a flow`, Object.entries(all).filter(([, t]) => t.runs).map(([k]) => k).sort().join() === 'b2,party,w1', Object.entries(all).filter(([, t]) => t.runs).map(([k]) => k));
  ok(`${look}: a red part is said at all that are above it, a yellow one with nothing below too, and nobody else`, Object.entries(all).filter(([, t]) => t.off).map(([k]) => k).sort().join() === 'gate,top,water' && /far end” is red/.test(all.water.off) && /Water reaches every bed/.test(all.top.off), Object.entries(all).filter(([, t]) => t.off));
  await shot(p, `map-${look}`);

  await pick(p, S, 'The soil is turned over');
  let s = await strip(p);
  ok(`${look}: at the chosen thing stands where it is, what was shown, and the next step first`, s.at === 'to check' && s.link === 'https://example.org/beds/2' && s.steps.join() === 'It is true,Not yet', s);
  await shot(p, `to-check-${look}`);
  await press(p, 'It is true');
  ok(`${look}: a press makes it green in the same act`, await stands(p, S, 'The soil is turned over', 'Build: true') && (await thing(p, S, 'The soil is turned over')).colour === 'green');

  await pick(p, S, 'The strawberries have nets');
  await press(p, 'Take it');
  const mine = await thing(p, S, 'The strawberries have nets');
  ok(`${look}: taking it is one press, and says who`, mine.at === 'Build: being built' && mine.who === 'Yuki', mine);
  await press(p, 'Ready to check');
  ok(`${look}: then it is asked what there is to see`, await p.page.locator('.map-strip .words input').getAttribute('placeholder') === 'Show it: a link or a line');
  await p.page.locator('.map-strip .words input').fill('The nets lie on all four beds');
  await shot(p, `show-it-${look}`);
  await p.page.keyboard.press('Enter');
  await stands(p, S, 'The strawberries have nets', 'Build: to check');
  await p.settle(200);
  s = await strip(p);
  ok(`${look}: who built it does not say that it is true: it says somebody else does`, s.at === 'to check' && s.steps.join() === 'Not yet' && /Somebody else/.test(s.note) && /The nets lie/.test(s.shown), s);
  await p.page.locator('.map-strip .dots [data-say=yellow]').click();
  await p.settle(200);
  ok(`${look}: a colour by hand wins over what was said`, (await thing(p, S, 'The strawberries have nets')).at === 'BreakDown: broken down');
  await p.page.locator('.map-strip .dots [data-say=leaf]').click();
  await p.settle(200);
  ok(`${look}: and what was said before it does not come back`, (await thing(p, S, 'The strawberries have nets')).at === 'Build: being built', await thing(p, S, 'The strawberries have nets'));

  await pick(p, S, 'The neighbours meet in May');
  await shot(p, `parts-proposed-${look}`);
  await press(p, 'Agree to the parts');
  ok(`${look}: agreeing to the parts makes it yellow`, await stands(p, S, 'The neighbours meet in May', 'BreakDown: broken down') && (await thing(p, S, 'The neighbours meet in May')).colour === 'yellow');
  await pick(p, S, 'Water reaches every bed');
  s = await strip(p);
  ok(`${look}: what is not broken down any more says why, and what it can be`, s.steps.join() === 'Make it red' && /far end” is red/.test(s.note), s);
  await shot(p, `not-any-more-${look}`);
  await press(p, 'Make it red');
  ok(`${look}: then the one above it names that one`, await poll(async () => /“Water reaches every bed” is red/.test((await thing(p, S, 'Our street is a good place in spring')).off), 4000), await thing(p, S, 'Our street is a good place in spring'));
  await pick(p, S, 'Water reaches every bed');
  await press(p, 'Propose the parts');
  s = await strip(p);
  ok(`${look}: parts one proposed oneself are for somebody else to agree to`, s.at === 'parts proposed' && !s.steps.includes('Agree to the parts') && s.note.length > 10, s);
  await pick(p, S, 'The shed is in order');
  s = await strip(p);
  ok(`${look}: when all below is green it is offered, and nothing was changed`, s.asks.join() === 'green, it is true?' && (await thing(p, S, 'The shed is in order')).colour === 'yellow', s);
  await p.page.locator('.map-strip [data-say=green]').click();
  ok(`${look}: a person says it`, await stands(p, S, 'The shed is in order', 'Build: true'));
  await pick(p, S, 'The hedge stays low');
  ok(`${look}: purple takes no step`, (await strip(p)).steps.length === 0 && (await strip(p)).at === '', await strip(p));

  // ---- the other side ----
  await p.go('street|', 'street|/?@affairs');
  await poll(async () => (await p.page.locator('.rv-thing').count()) > 3, 5000);
  const words = await p.page.locator('.dna-water .river text').allTextContents();
  ok(`${look}: both rivers stand on the DNA page, with all their states`, ['unclear', 'parts proposed', 'broken down', 'ready', 'being built', 'to check', 'true'].every((w) => words.some((x) => x.includes(w))), words);
  ok(`${look}: with things of the place over the stretch they are in`, (await p.page.locator('.rv-thing').count()) > 5, await p.page.locator('.rv-thing').count());
  await shot(p, `rivers-${look}`);
  ok(`${look}: no error on the page`, !p.errors.length, p.errors);
}

/** A place in the page that took the set before. */
async function old() {
  const p = await open();
  const S = 'before';
  await p.page.evaluate((t) => window.browser.world.hold('before', t), street({ old: true, name: 'before' }));
  await p.go('before|');
  await poll(async () => thing(p, S, 'The gate closes by itself'), 8000);
  ok('before: there is no flow and no leaf, and a colour is set as ever', !(await thing(p, S, 'The rain barrel is clean')).at);
  const colours = () => p.page.evaluate(() => { const m = window.browser.world.allOf('before'); return m.things.filter((t) => t.id.includes('before-')).map((t) => m.marks[t.mark].value).join(); });
  const was = await colours();
  await p.go('before|', 'before|/?@affairs');
  const add = p.page.locator('.dna-fresh');
  ok('before: the module offers what the set has by now', /break down.*build.*leaf/i.test(await add.innerText()), await add.innerText());
  await shot(p, 'old-offers');
  await add.click();
  await shot(p, 'old-asks');
  await p.page.locator('dialog.trust button[name=do]').click();
  ok('before: after one press and one yes the flows are there', await poll(async () => (await thing(p, S, 'The rain barrel is clean'))?.at === 'BreakDown: broken down', 5000), await thing(p, S, 'The rain barrel is clean'));
  ok('before: and the offer is gone', (await add.count()) === 0);
  ok('before: no thing got another colour', (await colours()) === was, [was, await colours()]);
  await p.go('before|');
  await openKey(p.page);
  const all = p.page.locator('.map-legend [data-say=strays]');
  ok('before: old yellow ones with nothing below are named, and can all become leaves', /Make all 6 a leaf/.test(await all.innerText()), await all.innerText());
  await shot(p, 'old-yellow');
  await all.click();
  ok('before: then they are', await poll(async () => (await thing(p, S, 'The rain barrel is clean')).at === 'Build: being built' && (await thing(p, S, 'The strawberries have nets')).at === 'Build: ready', 5000));
  ok('before: no error on the page', !p.errors.length, p.errors);
}

async function nodes() {
  const { shapes } = await import('./affairs.mjs');
  const { LinkQuery, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const [mira, yuki] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));
  const affair = shapes()[0].toJSON();
  // As the set was: four colours, no word for who carries it left out, and no flow.
  const link = (predicate) => [{ action: 'setSingleTarget', source: 'this', predicate, target: 'value' }];
  if (!affair.properties.some((p) => p.name === 'assignee')) affair.properties.push({ path: 'soa://assignee', name: 'assignee', datatype: 'http://www.w3.org/2001/XMLSchema#string', max_count: 1, writable: true, setter: link('soa://assignee') });
  const cls = affair.target_class;
  const { SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
  const kinds = [SHACLShape.fromJSON(affair)];
  const mine = await mira.perspective.add('Old plan');
  await mine.registerShapes(kinds);
  const make = (id, title, status, needs, who) => ({ op: 'create', class: cls, id: `soa://t/${id}`, values: { title, ...(status ? { status } : {}), ...(needs ? { requires: needs.split(' ').map((n) => `soa://t/${n}`) } : {}), ...(who ? { assignee: who } : {}) } });
  const small = Array.from({ length: 21 }, (_, i) => make(`s${i}`, `Small state number ${i + 1}`, ['yellow', 'green', 'red'][i % 3]));
  await mine.mutate([...small, make('big', 'The big one', 'red', 'one two'), make('one', 'The first part', 'yellow'), make('two', 'The second part', 'yellow'), make('hook', 'The hook holds', 'red'), make('lamp', 'The lamp is bright', 'yellow'), make('deep', 'The deep one', 'red', 'bare hook'), make('bare', 'One without a colour')], { returns: { kind: 'none' } });
  const server = (await mira.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;
  const lang = await mira.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'Old plan' }));
  const url = await mira.neighbourhood.publishFromPerspective(mine.uuid, lang.address, new Perspective([]));
  const theirs = (await yuki.neighbourhood.joinFromUrl(url)).uuid;
  const said = async (c, uuid, id) => (await c.perspective.queryLinks(uuid, new LinkQuery({ source: `soa://t/${id}`, predicate: 'soa://status' }))).map((l) => String(l.data.target).split(':').pop()).join();
  await poll(async () => (await said(yuki, theirs, 'lamp')) === 'yellow', 30_000);
  const [m, y] = await Promise.all([world.mira, world.yuki].map((w) => open({ url: w.url, token: w.token ?? w.admin })));
  const [M, Y] = [sourceOf(world.mira, mine.uuid), sourceOf(world.yuki, theirs)];
  await Promise.all([m.go(`${M}|`), y.go(`${Y}|`)]);
  ok('nodes: 28 things that were made before', await poll(async () => (await m.page.evaluate((s) => window.browser.world.allOf(s)?.things.filter((t) => t.id.includes('soa')).length, M)) === 28, 20_000));
  const links = async () => (await mira.perspective.queryLinks(mine.uuid, new LinkQuery({}))).filter((l) => l.data.source.startsWith('soa://t/')).map((l) => `${l.data.source} ${l.data.predicate} ${l.data.target}`).sort().join('\n');
  const before = await links();

  // ---- one press ----
  await m.go(`${M}|`, `${M}|/?@affairs`);
  await poll(async () => (await m.page.locator('.dna-fresh').count()) === 1, 8000);
  await m.page.locator('.dna-fresh').click();
  await m.page.locator('dialog.trust button[name=do]').click();
  ok('nodes: one press brings the flows and the leaf', await poll(async () => (await thing(m, M, 'The hook holds'))?.at === 'BreakDown: unclear' && (await m.page.locator('.dna-fresh').count()) === 0, 25_000), await thing(m, M, 'The hook holds'));
  ok('nodes: not one statement about the 28 things is another', (await links()) === before);
  ok('nodes: the other one has it too', await poll(async () => (await thing(y, Y, 'The hook holds'))?.at === 'BreakDown: unclear', 25_000), await thing(y, Y, 'The hook holds'));
  const [pm, py] = await Promise.all([mira.perspective.byUUID(mine.uuid), yuki.perspective.byUUID(theirs)]);
  ok('nodes: AD4M itself offers both flows for such a thing', (await pm.availableFlows('soa://t/hook')).sort().join() === 'BreakDown,Build', await pm.availableFlows('soa://t/hook'));

  // ---- somebody who writes nothing but colours ----
  await m.go(`${M}|`);
  const colour = (id, status) => py.mutate([{ op: 'update', class: cls, id: `soa://t/${id}`, set: { status } }]);
  await colour('hook', 'leaf');
  ok('nodes: a colour the other one writes moves it here', await stands(m, M, 'The hook holds', 'Build: ready', 15_000), await thing(m, M, 'The hook holds'));
  await pick(m, M, 'The hook holds');
  if (process.env.WHY) console.log(await strip(m), await m.page.evaluate((s) => { const { world, engine } = window.browser; return engine.open(s, 'soa://t/hook')?.slice(0, 3000); }, M));
  await press(m, 'Take it');
  ok('nodes: taken here, it is being built there', await stands(y, Y, 'The hook holds', 'Build: being built', 15_000), await thing(y, Y, 'The hook holds'));
  await press(m, 'Ready to check');
  await m.page.locator('.map-strip .words input').fill('https://example.org/hook');
  await m.page.keyboard.press('Enter');
  ok('nodes: shown here, it is to check there, still a leaf', await stands(y, Y, 'The hook holds', 'Build: to check', 20_000) && (await said(yuki, theirs, 'hook')) === 'leaf', await thing(y, Y, 'The hook holds'));
  await stands(m, M, 'The hook holds', 'Build: to check', 10_000);
  await m.settle(300);
  ok('nodes: who built it is told that somebody else looks', !(await strip(m)).steps.includes('It is true') && /Somebody else/.test((await strip(m)).note), await strip(m));
  await colour('hook', 'red');
  ok('nodes: a colour by hand wins over the run, at both', await stands(m, M, 'The hook holds', 'BreakDown: unclear', 15_000) && await stands(y, Y, 'The hook holds', 'BreakDown: unclear', 15_000));
  await colour('hook', 'leaf');
  ok('nodes: and an old word does not come back with the old colour', await stands(m, M, 'The hook holds', 'Build: being built', 15_000), await thing(m, M, 'The hook holds'));
  await poll(async () => (await strip(m))?.steps.includes('Ready to check'), 8000);
  await press(m, 'Ready to check');
  await m.page.locator('.map-strip .words input').fill('Once more');
  await m.page.keyboard.press('Enter');
  await stands(y, Y, 'The hook holds', 'Build: to check', 20_000);
  await pick(y, Y, 'The hook holds');
  ok('nodes: the other one reads what was shown last', (await strip(y)).shown.endsWith('Once more'), await strip(y));
  await press(y, 'It is true');
  ok('nodes: and says that it is true: green at both', await stands(m, M, 'The hook holds', 'Build: true', 20_000) && (await said(mira, mine.uuid, 'hook')) === 'green');
  const run = async () => { const rows = await mira.perspective.queryLinks(mine.uuid, new LinkQuery({ predicate: 'ad4m://flow/base', target: 'soa://t/hook' })); const states = await mira.perspective.flowStates(mine.uuid); return rows.map((l) => states.find((s) => s.instance === l.data.source)?.currentState).join(); };
  ok('nodes: AD4M’s own run says the same', await poll(async () => (await run()) === 'true', 8000), await run());

  // ---- a bot with the MCP tools and nothing else ----
  const bot = await mcp(world.yuki, Number(new URL(world.mira.url).port) + 11);
  const P = { perspective_id: theirs };
  const told = await bot('describe_perspective', P);
  const flow = (n) => told.flows.find((f) => f.name === n);
  ok('bot: it finds the flows with a sentence for each state, and leaf among the values', flow('Build').states.every((s) => s.interpretation_hint?.length > 30) && told.classes.find((c) => c.name === 'StateOfAffair').properties.find((p) => p.name === 'status').allowed_values.some((v) => (v.value ?? v) === 'leaf'), told.flows.map((f) => f.name));
  const did = await bot('get_my_did', {});
  await colour('lamp', 'leaf');
  await bot('instance_update', { ...P, class_name: 'StateOfAffair', base_uri: 'soa://t/lamp', properties: { assignee: did } });
  ok('bot: take it', await stands(m, M, 'The lamp is bright', 'Build: being built', 15_000), await thing(m, M, 'The lamp is bright'));
  const start = async (about, name) => (await bot('instance_create', { ...P, class_name: 'FlowInstance', properties: { flowUri: flow(name).uri, subject: about } })).base_uri;
  const step = async (r, from, to, says) => bot('execute_commands', { ...P, ...proposal(did, r, from, to, says) });
  const lamp = await start('soa://t/lamp', 'Build');
  await step(lamp, 'ready', 'being built');
  await step(lamp, 'being built', 'to check', 'https://example.org/lamp');
  ok('bot: ready to check, with its link', await stands(m, M, 'The lamp is bright', 'Build: to check', 20_000), await thing(m, M, 'The lamp is bright'));
  await pick(m, M, 'The lamp is bright');
  ok('bot: a person sees what it shows, and can say that it is true', (await strip(m)).link === 'https://example.org/lamp' && (await strip(m)).steps[0] === 'It is true', await strip(m));
  const big = await start('soa://t/big', 'BreakDown');
  await step(big, 'unclear', 'parts proposed', 'These two make it true');
  const part = await bot('instance_create', { ...P, class_name: 'StateOfAffair', properties: { title: 'A third part', status: 'leaf' } });
  await bot('instance_add_to_collection', { ...P, class_name: 'StateOfAffair', base_uri: 'soa://t/big', collection: 'requires', item_uri: part.base_uri });
  ok('bot: propose parts', await stands(m, M, 'The big one', 'BreakDown: parts proposed', 20_000), await thing(m, M, 'The big one'));
  await poll(async () => Boolean(await thing(m, M, 'A third part')), 10_000);
  await pick(m, M, 'The big one');
  ok('bot: the two old yellow parts are not whole, so nobody can agree yet, and it says why', !(await strip(m)).steps.includes('Agree to the parts') && /not broken down to its end/.test((await strip(m)).note), await strip(m));
  await m.page.evaluate(() => window.browser.map.choose(undefined));
  await openKey(m.page);
  await m.page.locator('.map-legend [data-say=strays]').click();
  await m.page.keyboard.press('Escape');
  await poll(async () => (await thing(m, M, 'The second part'))?.at === 'Build: ready', 15_000);
  await pick(m, M, 'The big one');
  await poll(async () => (await strip(m))?.steps.includes('Agree to the parts'), 10_000);
  await press(m, 'Agree to the parts');
  ok('bot: a person agrees, and it is yellow at both', await stands(y, Y, 'The big one', 'BreakDown: broken down', 20_000) && (await said(yuki, theirs, 'big')) === 'yellow');
  const no = await start('soa://t/deep', 'BreakDown');
  await step(no, 'unclear', 'parts proposed');
  const why = await yuki.perspective.proposeFlowTransition(theirs, no, 'broken down').then(() => 'taken', (e) => e.data?.kind ?? String(e));
  ok('AD4M itself refuses to call it broken down with one part', why === 'guard-unmet', why);
  if (shots) await Promise.all([shot(m, 'nodes-mira'), shot(y, 'nodes-yuki')]);
  ok('nodes: no error on either page', !m.errors.length && !y.errors.length, [m.errors, y.errors]);
}
/** Flows written in the old way of this browser name the address of their kind, and AD4M looks for its name: they are read as before, and mended with one press. */
async function mend() {
  const { SHACLFlow, SHACLShape, Literal } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const mira = new Ad4mClient(world.mira.url, world.mira.admin);
  const p = await mira.perspective.add('Old tasks');
  const TASK = 'coasys://dna/tasks/Task';
  const type = { path: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', name: 'type', has_value: TASK, min_count: 1, max_count: 1 };
  const flag = [{ action: 'addLink', source: 'this', predicate: type.path, target: TASK }];
  await p.registerShapes([SHACLShape.fromJSON({ target_class: TASK, properties: [type, { path: `${TASK}.title`, name: 'title', datatype: 'http://www.w3.org/2001/XMLSchema#string', min_count: 1, max_count: 1, writable: true, setter: [{ action: 'setSingleTarget', source: 'this', predicate: `${TASK}.title`, target: 'value' }] }], constructor_actions: flag, destructor_actions: [{ ...flag[0], action: 'removeLink' }] })]);
  const flow = new SHACLFlow('Doing', 'coasys://dna/tasks/');
  flow.inputTypes = [TASK];
  ['open', 'doing', 'done'].forEach((name, value) => flow.addState({ name, value }));
  for (const [actionName, fromState, toState] of [['begin', 'open', 'doing'], ['put back', 'doing', 'open'], ['finish', 'doing', 'done'], ['open again', 'done', 'open']]) flow.addTransition({ actionName, fromState, toState, actions: [] });
  const name = Literal.from('Doing').toUrl();
  await p.addLinks([...flow.toLinks(), { source: 'ad4m://self', predicate: 'ad4m://has_flow', target: name }, { source: name, predicate: 'ad4m://flow_uri', target: flow.flowUri }]);
  await p.mutate([{ op: 'create', class: TASK, id: 'soa://t/task', values: { title: 'Sweep the yard' } }], { returns: { kind: 'none' } });
  const w = await open({ url: world.mira.url, token: world.mira.token ?? world.mira.admin });
  const at = sourceOf(world.mira, p.uuid);
  await w.go(`${at}|`);
  ok('old form: AD4M finds no flow for a task', (await p.availableFlows('soa://t/task')).length === 0);
  ok('old form: the page reads it all the same', await poll(async () => /NAME Doing.begin/.test(await w.tree(at, 'soa://t/task')), 15_000), await w.tree(at, 'soa://t/task'));
  await w.go(`${at}|`, `${at}|/?@tasks`);
  await w.page.locator('.dna-update').click();
  // First what AD4M looks for, and then what the set says more by now: each is asked.
  while (await w.page.waitForSelector('dialog.trust', { timeout: 2500 }).then(() => true, () => false)) { await w.page.locator('dialog.trust button[name=do]').click(); await w.page.waitForSelector('dialog.trust', { state: 'detached' }); }
  ok('old form: mended, AD4M finds it', await poll(async () => (await p.availableFlows('soa://t/task')).join() === 'Doing', 15_000), await p.availableFlows('soa://t/task'));
  ok('old form: and it is still one flow, with its states', await poll(async () => /NAME Doing.begin/.test(await w.tree(at, 'soa://t/task')), 8000) && (await p.sdnaFlows()).join() === 'Doing' && !w.errors.length, w.errors);
}
/** What a call suggests about states that are there: a leaf and a part more are kept by a person; that something is true is not even shown. */
async function talk() {
  const { ask } = await import('./ask-node.mjs');
  const { answer, idOf, under } = await import('./garden.mjs');
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const S = 'StateOfAffair';
  const [LEAF, DONE, UP] = ['The sand is clean', 'The hinges are new', 'The hedge is thick and green'];
  const word = `maple${Date.now() % 1e6}`;
  const file = `${process.env.AD4M_WORLD}/answers-stages.json`;
  const NEW = `The young plants of ${word} are in the ground`;
  writeFileSync(file, JSON.stringify([{ when: word, say: answer([{ class: S, id: idOf(LEAF), title: LEAF, status: 'leaf' }, { class: S, id: idOf(DONE), title: DONE, status: 'green' }], under(UP, NEW)) }]));
  const model = spawn(process.execPath, [new URL('./fake-model.mjs', import.meta.url).pathname, process.env.MODEL_PORT, file], { stdio: 'ignore' });
  process.on('exit', () => model.kill());
  const p = quick(await person(await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'] }), { ...world.mira, one: true, shut: true, strip: true }));
  const at = sourceOf(world.mira, world.count.uuid);
  await p.go(`${at}|`, `${at}|/?@affairs`);
  if (await poll(async () => (await p.page.locator('.dna-fresh').count()) === 1, 6000)) { await p.page.locator('.dna-fresh').click(); await p.page.locator('dialog.trust button[name=do]').click(); }
  await poll(async () => (await thing(p, at, LEAF))?.at, 20_000);
  const was = (await thing(p, at, LEAF)).colour;
  await p.go(`${at}|`);
  await p.until(() => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith('Call'), null, 20000);
  await p.page.locator('.bar [data-call]').click();
  await p.until(() => window.browser.calls.in?.session, null, 20000);
  const id = await p.page.evaluate(() => window.browser.calls.where.id);
  await p.page.locator('.call [data-do=mic]').click();
  await p.page.locator('.call [data-do=find-key]').click();
  await p.until(() => /STATE waiting/.test(window.browser.engine.open(window.browser.calls.where.source, `found:${window.browser.calls.where.id}`)), null, 20000);
  const node = await ask(world.mira);
  await node('perspective.mutate', { uuid: world.count.uuid, ops: [`So ${word} it is.`, 'The sand is small enough now, one of us does it in a day.', 'Then we write it down.'].map((text, i) => ({ op: 'create', class: 'Word', id: `w://${word}-${i}`, values: { text, on: id } })) });
  const begun = async (about) => (await node('perspective.queryLinks', { uuid: world.count.uuid, predicate: 'ad4m://flow/base', target: about })).length;
  const waits = () => p.page.evaluate(() => { const c = window.browser.calls.where; return window.browser.maybes.waiting(c.source, c.id).map((s) => [s.name, s.change ?? '', s.up?.name ?? '']); });
  const come = await poll(async () => (await waits()).length >= 2, 45_000);
  const list = await waits();
  ok('talk: “this is a leaf” is suggested at the state it is about, and a new part below its state', come && list.some(([n, c]) => n === LEAF && /leaf/.test(c)) && list.some(([n, c, up]) => n === NEW && !c && up === UP), list);
  ok('talk: that something is true no model suggests', !list.some(([n]) => n === DONE), list);
  const fresh = (await node('perspective.queryLinks', { uuid: world.count.uuid, predicate: 'soa://title' })).find((l) => decodeURIComponent(l.data.target).endsWith(NEW))?.data.source;
  ok('talk: no run is begun for the new one: AD4M does that only for flows a call was told to look after, and the browser names none', fresh && (await begun(fresh)) === 0, [fresh, fresh && await begun(fresh)]);
  ok('talk: until somebody keeps it the colour is as it was', (await thing(p, at, LEAF)).colour === was);
  await shot(p, 'talk-suggests');
  await p.page.evaluate(async (name) => { const { calls, maybes, world: w } = window.browser; const s = maybes.waiting(calls.where.source, calls.where.id).find((x) => x.name === name); await w.port?.answerTo?.(s.source, window.browser.send(s.source, s.address, 'keep', {})) ?? window.browser.send(s.source, s.address, 'keep', {}); }, LEAF);
  ok('talk: kept, it is a leaf', await stands(p, at, LEAF, 'Build: ready', 15_000) && await poll(async () => (await thing(p, at, LEAF)).colour === 'leaf', 8000), await thing(p, at, LEAF));
  ok('talk: and the other one is no greener', (await thing(p, at, DONE)).colour === 'yellow', await thing(p, at, DONE));
}
/** The MCP server of a node: one tool after the other. */
async function mcp({ admin }, port) {
  let [session, id] = [undefined, 0];
  const call = async (method, params) => {
    const r = await fetch(`http://127.0.0.1:${port}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${admin}`, ...(session ? { 'mcp-session-id': session } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', ...(method.startsWith('notifications') ? {} : { id: ++id }), method, params }) });
    session ??= r.headers.get('mcp-session-id');
    const last = (await r.text()).split('\n').filter((l) => /^data:.{3}/.test(l)).pop();
    return last && JSON.parse(last.slice(5));
  };
  await call('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'check', version: '1' } });
  await call('notifications/initialized', {});
  return async (name, args) => { const text = (await call('tools/call', { name, arguments: args }))?.result?.content?.[0]?.text; let out; try { out = JSON.parse(text); } catch { out = /^Error|^Expression/.test(text ?? 'Error') ? { error: text } : text; } if (out.error) throw new Error(`${name}: ${JSON.stringify(out.error)}`); return out; };
}
await Promise.all([...['dark', 'light'].filter(does).map(page), ...(does('old') ? [old()] : []), ...(does('nodes') && process.env.AD4M_WORLD && !process.env.MODEL_PORT ? [nodes()] : []), ...(does('mend') && process.env.AD4M_WORLD && !process.env.MODEL_PORT ? [mend()] : []), ...(does('talk') && process.env.AD4M_WORLD && process.env.MODEL_PORT ? [talk()] : [])]).catch((e) => ok(`it went through: ${e.stack?.slice(0, 700)}`, false));
await browser.close();
end();
