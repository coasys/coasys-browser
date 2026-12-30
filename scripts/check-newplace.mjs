/**
 * The set “Coasys” of a new shared place, by two people at two nodes: it is the social DNA of the Coasys app as We installs
 * it (the classes, the fields with their sentences and the name mark, the two flows), read back from the node with We's own
 * code; State of affairs comes beside it with one press; the other one makes a topic and an action item about it, which hangs
 * on it, and moves it along its flow; and the sets that stand first in an empty place.
 *
 *   PORT=… AD4M_WORLD=… WE_DIR=… node scripts/check-newplace.mjs [folder for pictures]      (the world of `people-world.mjs`, and `we-checkout.mjs`)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
import { weCheckout } from './we-checkout.mjs';

const shots = process.argv[2];
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));
const root = path.resolve(import.meta.dirname, '..');
const we = weCheckout();

/** We's own code, bundled for this check: how it reads a stored shape, and what it installs for a flow. */
async function ofWe() {
  const pnpm = path.join(we, 'node_modules/.pnpm');
  const esbuild = path.join(pnpm, readdirSync(pnpm).filter((d) => d.startsWith('esbuild@')).at(-1), 'node_modules/esbuild/bin/esbuild');
  const dir = mkdtempSync(path.join(tmpdir(), 'check-newplace-'));
  const from = (file) => JSON.stringify(`${we}/packages/${file}`);
  writeFileSync(`${dir}/in.ts`, `export { readShape, nodesOf } from ${from('backend-system/ad4m/src/shapeCodec.ts')};
export { toShaclFlow } from ${from('backend-system/ad4m/src/workflowPort.ts')};
export { conversationShapes, conversationTopicWorkflow, deliveryWorkflow } from ${from('templates/cartridges/src/coasys/conversation.ts')};
export { SHACLShape, Literal } from '@coasys/ad4m';`);
  writeFileSync(`${dir}/tsconfig.json`, JSON.stringify({ compilerOptions: { experimentalDecorators: true, useDefineForClassFields: false } }));
  execFileSync(esbuild, [`${dir}/in.ts`, '--bundle', '--platform=node', '--format=cjs', `--tsconfig=${dir}/tsconfig.json`, `--outfile=${dir}/out.cjs`, '--log-level=error'], { env: { ...process.env, NODE_PATH: `${we}/packages/backend-system/ad4m/node_modules` }, stdio: ['ignore', 'inherit', 'inherit'] });
  const out = (await import(`${dir}/out.cjs`)).default;
  rmSync(dir, { recursive: true });
  return out;
}
const WE = await ofWe();
const fixtures = `${we}/packages/backend-system/ad4m/tests/fixtures/discussion-v1`;
const fixture = (name) => JSON.parse(readFileSync(`${fixtures}/${name}.json`, 'utf8'));
const CLASSES = ['AgendaItem', 'DiscussionTopic', 'Position', 'Question', 'ActionItem'];

const browser = await launch();
const open = async (name, url, token, how = { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }) => person(await browser.newContext(how), { url, token, shots, name: `${name}-`, shut: true, one: true, strip: true });
// Who makes a place here is on a node of their own: on the first one the admin is a host, and a grant for writing alone publishes nothing.
const maker = await open('yuki', world.yuki.url, world.yuki.admin);
const { page } = maker;

// ---- a new shared place: Coasys, and State of affairs beside it ----
const askNew = async (kit) => { await page.evaluate(() => window.browser.home.light(undefined)); await page.locator('.land-words [data-make="shared"]').click(); await page.locator(`.land-ask [data-kit="${kit}"]`).click(); };
await askNew('coasys');
const also = page.locator('.land-ask .also button');
ok('beside Coasys stands State of affairs, not pressed', (await also.count()) === 1 && /State of affairs/.test(await also.innerText()) && (await also.getAttribute('aria-pressed')) === 'false', await page.locator('.land-ask').innerText());
await also.click();
await page.locator('.land-ask textarea').fill('Allotment');
await maker.shot('1-asked');
await page.keyboard.press('Enter');
let own;
ok('it is made and shared', await poll(async () => (own = (await yc.perspective.all()).find((p) => p.name === 'Allotment' && p.sharedUrl)), 90000), (await yc.perspective.all()).map((p) => p.name));
const shapesAt = async (client, uuid) => (await (await client.perspective.all()).find((p) => p.uuid === uuid).shapes()).map((s) => s.shape);
const classesAt = async (client, uuid) => (await shapesAt(client, uuid)).map((s) => s.targetClass).filter((c) => !c.startsWith('ad4m://')).sort();
const WANT = ['conv://AgendaItem', 'conv://DiscussionTopic', 'conv://Position', 'conv://Question', 'delivery://ActionItem', 'we://CollectionBlock', 'we://Placement', 'we://TextBlock', 'we://bundle/project-management/StateOfAffair'].sort();
ok('with exactly the classes of the Coasys app, We’s texts and collections, where things stand, and states of affairs', await poll(async () => (await classesAt(yc, own.uuid)).join() === WANT.join(), 30000), await classesAt(yc, own.uuid));

// What We's own fixtures of the DNA say of each class, and the node holds.
const held = await shapesAt(yc, own.uuid);
for (const name of CLASSES) {
  const want = fixture(name);
  const shape = held.find((s) => s.targetClass === want.target_class);
  const got = shape.properties.filter((p) => !p.path.startsWith('we://') && p.path !== 'delivery://due_date');
  const said = (list) => JSON.stringify(list.map((p) => [p.name, p.path, p.identity ?? false, p.hint]).sort());
  ok(`${name}: the class, its sentence, each field with its sentence, and the name mark, as the DNA has them`, shape.interpretationHint === want.interpretation_hint && said(got.map((p) => ({ name: p.name, path: p.path, identity: p.identity, hint: p.interpretationHint }))) === said(want.properties.map((p) => ({ name: p.name, path: p.path, identity: p.identity, hint: p.interpretation_hint }))), [shape.interpretationHint?.slice(0, 80), got.map((p) => `${p.name} ${p.identity ?? ''}`)]);
}
// We reads what is stored as it reads its own.
const links = (await yc.perspective.queryLinks(own.uuid, {})).map((l) => l.data);
for (const type of WE.conversationShapes) {
  const shape = held.find((s) => s.targetClass.endsWith(`//${type.name}`));
  const read = WE.readShape({ shape, links: links.filter((l) => l.source === `${shape.targetClass}Shape` || l.source.startsWith(`${shape.targetClass}.`)) });
  const manifest = type.manifest.entities[type.name];
  const fields = (e) => JSON.stringify([Object.keys(e.properties), Object.keys(e.relations ?? {}), e.typed, e.namespace]);
  ok(`We reads ${type.name} back as its own, the fields in its order`, read?.shapeId === `we://shapes/bundle/coasys/${type.name}` && fields(read.manifest.entities[type.name]) === fields(manifest), read && [read.shapeId, fields(read.manifest.entities[type.name]), fields(manifest)]);
}
// We installing its flows into this place would find nothing to write and nothing to take away.
const plain = (t) => { try { return JSON.stringify(WE.Literal.fromUrl(t).get()); } catch { return t; } };
const key = (l) => `${l.source} ${l.predicate} ${plain(l.target)}`;
const there = new Set(links.map(key));
for (const way of [WE.conversationTopicWorkflow, WE.deliveryWorkflow]) {
  const flow = WE.toShaclFlow(way);
  const wanted = flow.toLinks().map(key);
  const mine = links.filter((l) => l.source === flow.flowUri || l.source.startsWith(`we://flow/${way.name}.`)).map(key);
  ok(`We’s ${way.name} is there as We writes it: nothing missing, nothing more`, wanted.every((w) => there.has(w)) && mine.every((m) => wanted.includes(m)) && mine.length > 0, [wanted.filter((w) => !there.has(w)), mine.filter((m) => !wanted.includes(m))]);
}
// And it says what the DNA's flows say.
const dna = fixture('flows');
const word = (t) => String(WE.Literal.fromUrl(t).get());
const of = (source, predicate) => dna.filter((l) => l.source === source && l.predicate === predicate).map((l) => l.target);
for (const name of ['ConversationTopic', 'Delivery']) {
  const uri = dna.find((l) => l.predicate === 'ad4m://flowName' && word(l.target) === name).source;
  const states = of(uri, 'ad4m://hasState').map((s) => [word(of(s, 'ad4m://stateName')[0]), word(of(s, 'ad4m://interpretationHint')[0])]);
  const flow = (await (await yc.perspective.all()).find((p) => p.uuid === own.uuid).getFlow(name));
  const got = flow.states.filter((s) => s.name !== '_entry').sort((a, b) => a.value - b.value).map((s) => [s.name, s.interpretationHint]);
  ok(`${name}: the states and their sentences of the DNA`, JSON.stringify(got) === JSON.stringify(states), got);
}


// ---- an empty place of two people at two nodes: what stands first, and Coasys taken there ----
const { Literal, Perspective } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));
const shed = await mc.perspective.add('Shed');
const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'Shed' }));
const url = await mc.neighbourhood.publishFromPerspective(shed.uuid, lang.address, new Perspective([]));
const theirs = await yc.neighbourhood.joinFromUrl(url);
const said = (predicate, word) => ({ source: `ad4m://obj/${shed.uuid}`, predicate, target: Literal.from(word).toUrl() });
await mc.perspective.addLinks(shed.uuid, [{ source: `ad4m://obj/${shed.uuid}`, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', 'Shed'), said('we://uuid', shed.uuid), said('we://url', url.replace('neighbourhood://', ''))]);
const mira = await open('mira', world.mira.url, world.mira.token);
const yuki = maker;
const at = { mira: sourceOf(world.mira, shed.uuid), yuki: sourceOf(world.yuki, theirs.uuid) };
await Promise.all([mira.go(`${at.mira}|`), yuki.go(`${at.yuki}|`)]);
const cards = mira.page.locator('.emptyplace:not([hidden]) .card');
ok('an empty place offers Coasys, State of affairs, Tasks, Notes first', await poll(async () => (await cards.evaluateAll((l) => l.slice(0, 4).map((e) => e.dataset.bundle).join())) === 'coasys,affairs,tasks,notes', 60000), await cards.evaluateAll((l) => l.map((e) => e.dataset.bundle)));
await mira.shot('4-empty');
await mira.page.setViewportSize({ width: 390, height: 844 });
await mira.settle(800);
await mira.shot('4-empty-phone');
await mira.page.setViewportSize({ width: 1440, height: 900 });
await mira.settle(500);
await mira.page.locator('.emptyplace .card[data-bundle=coasys]').click();
await mira.page.waitForSelector('dialog.trust');
await mira.page.locator('dialog.trust button[name=do]').click();
const BROUGHT = WANT.filter((c) => !c.includes('StateOfAffair') && c !== 'we://Placement').join();
ok('taken there it brings the same kinds, to both nodes', await poll(async () => (await classesAt(mc, shed.uuid)).join() === BROUGHT && (await classesAt(yc, theirs.uuid)).join() === BROUGHT, 60000), [await classesAt(mc, shed.uuid), await classesAt(yc, theirs.uuid)]);
const flows = async (client, uuid) => (await (await client.perspective.all()).find((p) => p.uuid === uuid).sdnaFlows()).sort().join();
ok('with its two flows', await poll(async () => (await flows(yc, theirs.uuid)) === 'ConversationTopic,Delivery', 20000), await flows(yc, theirs.uuid));

const describe = (w, s, kind) => w.page.evaluate(([x, k]) => window.browser.engine.open(x, k, 'DESCRIBE') ?? '', [s, kind]);
ok('the other one has the kinds, with their words', await poll(async () => /LABEL topic/.test(await describe(yuki, at.yuki, 'DiscussionTopic')) && /LABEL "action item"/.test(await describe(yuki, at.yuki, 'ActionItem')), 60000), await describe(yuki, at.yuki, 'ActionItem'));
const topicSays = await describe(yuki, at.yuki, 'DiscussionTopic');
const statement = await describe(yuki, at.yuki, 'Position');
ok('what a call is read for by itself: topics and action items, and no statements', /SUGGEST 1/.test(topicSays) && /SUGGEST 2/.test(await describe(yuki, at.yuki, 'ActionItem')) && /SUGGEST 0/.test(statement), [topicSays.slice(0, 200), statement.slice(0, 200)]);
ok('the beginning of a flow that nobody sees is not a state to the page', !/_entry/.test(topicSays) && /raised/.test(topicSays), topicSays);
const send = (w, s, address, action, values = {}) => w.page.evaluate(([x, a, b, v]) => void window.browser.send(x, a, b, v), [s, address, action, values]);
const idOf = async (w, s, kind, title) => new RegExp(`RECORD <?([^\\s>]+)>?(?:(?!RECORD)[\\s\\S])*${title}`).exec(await w.tree(s, kind))?.[1].replaceAll('"', '');
const found = async (w, s, kind, title) => { let id; await poll(async () => (id = await idOf(w, s, kind, title)), 25000); return id; };
await send(yuki, at.yuki, 'DiscussionTopic', 'create', { title: 'Water for the beds' });
const topic = await found(mira, at.mira, 'DiscussionTopic', 'Water for the beds');
ok('a topic made by the one reaches the other', Boolean(topic), await mira.tree(at.mira, 'DiscussionTopic'));
await send(yuki, at.yuki, 'ActionItem', 'create', { title: 'Ask for a rain barrel', owner: 'Yuki', about: topic });
const item = await found(mira, at.mira, 'ActionItem', 'Ask for a rain barrel');
ok('and an action item about it', Boolean(item) && await poll(async () => (await mira.tree(at.mira, item)).includes('about'), 20000), await mira.tree(at.mira, item ?? 'ActionItem'));
const map = (w) => w.page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return m ? Object.fromEntries(m.things.map((t, i) => [t.name, { under: m.by[i] < 0 ? '' : m.things[m.by[i]].name, state: t.state ?? '', tint: t.tint }])) : {}; });
const hangs = await poll(async () => (await map(mira))['Ask for a rain barrel']?.under === 'Water for the beds', 25000);
ok('on the map it hangs on the topic', hangs, await map(mira));
ok('each stands where its flow begins', await poll(async () => { const m = await map(mira); return m['Water for the beds']?.state === 'raised' && m['Ask for a rain barrel']?.state === 'identified'; }, 20000), await map(mira));
// The box the empty place opened for the first thing is put away.
await mira.page.keyboard.press('Escape');
await mira.settle();
await mira.shot('2-begun');
await send(yuki, at.yuki, item, 'Delivery.Commit');
ok('moved along its flow by the other one, it stands there for both', await poll(async () => (await map(mira))['Ask for a rain barrel']?.state === 'committed' && (await map(yuki))['Ask for a rain barrel']?.state === 'committed', 30000), [await map(mira), await map(yuki)]);
await send(yuki, at.yuki, topic, 'ConversationTopic.Agree');
ok('and a topic goes from raised to agreed on', await poll(async () => (await map(mira))['Water for the beds']?.state === 'resonant', 30000), [await map(mira), await yuki.tree(at.yuki, topic)]);
const states = await mc.perspective.flowStates(shed.uuid);
ok('the node says so too, as We reads it', states.map((s) => s.currentState).sort().join() === 'committed,resonant', states);
await mira.settle(800);
await Promise.all([mira.shot('3-moved'), yuki.shot('3-moved')]);
await mira.page.evaluate(() => window.browser.look.choose('glow-light'));
await mira.settle(800);
await mira.shot('3-moved-light');
await mira.page.evaluate(() => window.browser.look.choose('glow-dark'));

for (const [n, w] of [['mira', mira], ['yuki', yuki]]) ok(`${n}: no error on the page`, !w.errors.length, w.errors.slice(0, 3));
await browser.close();
end();
