/**
 * Any thing goes below any other, also where the kinds have nothing for these two: a task below a topic, with the older kinds of We, whose
 * shapes know no such relation. Then a record of the kind for connections says it, in the words We reads a tree by. By hand, by "Put it
 * below" and by keys; taken back and done again; the other person at the other node sees it; the List and the tree follow. A place that has
 * no kind for connections gets one with it. Two people at two nodes; each case has a place and pages of its own.
 *
 *   PORT=… AD4M_WORLD=… [CASE=we,bare] node scripts/check-below.mjs [folder for pictures]      (the world of `people-world.mjs`)
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { atMap, outside, poll } from './hands.mjs';
import { Ad4mClient, counter, launch } from './lib.mjs';
const { Literal, Perspective, SHACLShape } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));

const shots = process.argv[2];
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));
const { shapes } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
const [FAIR, FOOD, PLAN, SOUP, BREAD] = ['The summer fair', 'What we eat', 'Draw the plan of the field', 'Cook the soup', 'Bake the bread'];
const [TOPIC, TASK, LINE] = ['we://Topic', 'we://TaskBlock', 'we://Relationship'];

async function place(name, but = []) {
  const own = await mc.perspective.add(name);
  await own.registerShapes(shapes.filter((s) => !but.includes(s.target_class)).map((s) => SHACLShape.fromJSON(s)));
  const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
  const said = (predicate, word) => ({ source: `ad4m://obj/${own.uuid}`, predicate, target: Literal.from(word).toUrl() });
  await mc.perspective.addLinks(own.uuid, [{ source: `ad4m://obj/${own.uuid}`, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', name), said('we://uuid', own.uuid), said('we://url', url.replace('neighbourhood://', ''))]);
  await own.mutate([[TOPIC, 'fair', { name: FAIR }], [TOPIC, 'food', { name: FOOD }], [TASK, 'plan', { title: PLAN }], [TASK, 'soup', { title: SOUP }], [TASK, 'bread', { title: BREAD }]].map(([cls, id, values]) => ({ op: 'create', class: cls, id: `work://${id}`, values })));
  const yuki = (await yc.neighbourhood.joinFromUrl(url)).uuid;
  // All of it is at her node before she looks.
  const kinds = shapes.length - but.length;
  if (!await poll(async () => (await (await yc.perspective.all()).find((p) => p.uuid === yuki)?.shapes())?.length >= kinds && (await yc.perspective.queryLinks(yuki, { source: 'work://bread' })).length > 0, 30_000)) throw new Error('it did not reach the second node');
  return { uuid: own.uuid, yuki };
}
const browser = await launch();
const two = async (key, at) => { const both = await Promise.all(['mira', 'yuki'].map((n) => atMap(browser, { mira: world.mira, yuki: { ...world.yuki, token: world.yuki.admin } }, n, at, { shots, name: `${key}-${n}-` }))); await Promise.all(both.map((p) => p.open(5))); return both; };
const asks = (p) => p.page.evaluate(() => { const e = document.querySelector('.below-ask'); return e && !e.hidden ? e.querySelector('p').textContent : ''; });
const tag = (p) => p.page.evaluate(() => { const e = document.querySelector('.below-tag'); return e && !e.hidden ? e.textContent : ''; });
const yes = (p) => p.page.locator('.below-ask button', { hasText: 'Put it below' }).click({ timeout: 4000 });
const ups = async (people, name, up) => { let now; const is = await poll(async () => (now = await Promise.all(people.map((p) => p.up(name)))).every((u) => u === up), 12000); return [is, now]; };
/** What the node has: each connection as a sentence. */
const lines = async (uuid) => { const node = outside(mc, uuid); const of = async (id, p) => (await node.links({ source: id, predicate: p })).map((l) => l.data.target).join(); const are = new Set((await node.links({ target: LINE })).map((l) => l.data.source)); return (await Promise.all((await node.links({ predicate: 'we://relationship_source' })).filter((l) => are.has(l.data.source)).map(async (l) => [l.data.target.replace('work://', ''), await node.value(l.data.source, 'we://title'), (await of(l.data.source, 'we://relationship_target')).replace('work://', ''), await node.value(l.data.source, 'we://source_type'), await node.value(l.data.source, 'we://target_type'), await node.value(l.data.source, 'we://connection')].join(' | ')))).sort(); };

const CASES = {
  async we() {
    const at = await place('Below, older kinds');
    const people = await two('we', at);
    const [m, y] = people;
    // ---- by hand ----
    await m.drag(PLAN, FAIR, { hold: true });
    await m.page.waitForTimeout(200);
    ok('a task held over a topic: it is asked for', (await tag(m)).startsWith('Put it below?'), await tag(m));
    await m.shot('1-over');
    await m.page.mouse.up();
    ok('let go there it asks', (await asks(m)) === `Put ${PLAN} below ${FAIR}?`, await asks(m));
    await yes(m);
    ok('it hangs there, for both', ...(await ups(people, PLAN, FAIR)));
    const said = `fair | includes | plan | Topic | TaskBlock | ${FAIR} → ${PLAN}: includes`;
    ok('the node has it as We reads and writes a tree: from the wider one to its part', await poll(async () => (await lines(at.uuid)).join() === said, 5000), await lines(at.uuid));
    await m.settle(500);
    ok('it is the line of the tree, and no other one beside it', await m.page.evaluate(() => window.browser.world.map(window.browser.plane.current).named.length === 0));
    await m.shot('2-below');
    await m.settle(900);
    await m.back();
    ok('taken back it hangs on nothing, for both, and the record is gone', (await poll(async () => (await m.up(PLAN)) !== FAIR && (await y.up(PLAN)) !== FAIR && !(await lines(at.uuid)).length, 12000)), [await m.up(PLAN), await y.up(PLAN), await lines(at.uuid)]);
    await m.settle(300);
    await m.again();
    ok('done again it is back', ...(await ups(people, PLAN, FAIR)));
    // ---- what can not be ----
    await m.settle(700);
    await m.drag(FAIR, 'task', { hold: true });
    await m.page.waitForTimeout(200);
    ok('over what is no thing it does not ask, and says why', /^Not below this one.*Only a thing/.test(await tag(m)), await tag(m));
    await m.shot('3-not-there');
    await m.page.keyboard.press('Escape');
    await m.page.mouse.up();
    await m.settle(600);
    // ---- by keys, by the other person ----
    await y.choose(PLAN);
    ok('the panel says what it belongs to', (await y.page.locator('.inspector section:has(h3:text-is("Belongs to")) button.link').allInnerTexts()).join() === FAIR);
    await y.page.locator('.inspector [data-below]').focus();
    await y.page.keyboard.press('Enter');
    await y.page.keyboard.type('what we');
    await y.page.waitForTimeout(200);
    await y.shot('4-by-its-name');
    await y.page.keyboard.press('Enter');
    ok('“Put it below”, with keys alone, by the other person: it hangs there for both', ...(await ups(people, PLAN, FOOD)));
    ok('and the same record says so: it was changed, and there is no second one', await poll(async () => (await lines(at.uuid)).join() === `food | includes | plan | Topic | TaskBlock | ${FOOD} → ${PLAN}: includes`, 5000), await lines(at.uuid));
    await y.clear();
    await y.settle(900);
    await y.back();
    ok('that is taken back to where it was', ...(await ups(people, PLAN, FAIR)));
    // ---- a task below a task, and deeper ----
    await m.clear();
    await m.settle(700);
    await m.drag(SOUP, FOOD);
    await yes(m);
    ok('another one below the other topic', ...(await ups(people, SOUP, FOOD)));
    await m.settle(900);
    await m.drag(BREAD, SOUP);
    await yes(m);
    ok('and one below that, of the same kind', ...(await ups(people, BREAD, SOUP)));
    // ---- the tree and the List ----
    await m.settle(700);
    await m.tree();
    ok('in the tree it stands the same', (await m.up(PLAN)) === FAIR && (await m.up(BREAD)) === SOUP);
    await m.shot('5-tree');
    await m.tree(false);
    await m.page.locator('.viewswitch [data-way=list]').click();
    await m.settle(900);
    const rows = () => m.page.evaluate(() => { const { world, plane } = window.browser; return world.board(plane.current).sections.map((s) => [s.label.toLowerCase(), ...Array.from({ length: s.lines() }, (_, i) => { const l = s.line(i); return l ? `${'>'.repeat(l.deep)}${world.label(world.idAt(plane.current, l.address)).name}` : '…'; })]); });
    const openAll = () => m.page.evaluate(() => { const { world, plane } = window.browser; const b = world.board(plane.current); for (const s of b.sections) for (let i = 0; i < s.lines(); i++) { const l = s.line(i); if (l?.kids && !l.open) s.toggle(l.address); } b.tell(); });
    await rows(); await m.page.waitForTimeout(500);
    await openAll(); await m.page.waitForTimeout(500); await openAll(); await m.page.waitForTimeout(500);
    const list = (await rows()).map((r) => r.join('\n'));
    const [topics, tasks] = ['topic', 'task'].map((k) => list.find((r) => r.startsWith(k)) ?? '');
    ok('in the List it opens below its topic, as deep as it goes', topics.includes(`${FAIR}\n>${PLAN}`) && topics.includes(`${FOOD}\n>${SOUP}\n>>${BREAD}`), list);
    ok('and one below another of its kind stands there and not at the top too', tasks.includes(`${SOUP}\n>${BREAD}`) && !tasks.includes(`\n${BREAD}`), tasks);
    await m.shot('6-list');
    await m.page.locator('.viewswitch [data-way=map]').click();
    await m.settle(900);
    // ---- off again ----
    await m.choose(SOUP);
    await m.page.locator('.inspector [data-below]').click();
    await m.page.keyboard.type('nothing');
    await m.page.waitForTimeout(200);
    await m.page.keyboard.press('Enter');
    ok('put below nothing, it stands by itself, with what hangs on it', (await poll(async () => (await Promise.all(people.map((p) => p.up(SOUP)))).every((u) => u !== FOOD), 12000)) && (await y.up(BREAD)) === SOUP, [await y.up(SOUP), await y.up(BREAD)]);
    return people;
  },
  async bare() {
    const at = await place('Below, no connections', [LINE]);
    const people = await two('bare', at);
    const [m] = people;
    await m.drag(PLAN, FAIR);
    ok('bare: it asks here too', (await asks(m)) === `Put ${PLAN} below ${FAIR}?`, await asks(m));
    await yes(m);
    const [is, now] = await ups(people, PLAN, FAIR);
    ok('bare: the kind for connections comes with it, and it hangs there for both', is || (await ups(people, PLAN, FAIR))[0], [now, await m.says()]);
    return people;
  },
};
const wanted = process.env.CASE ? process.env.CASE.split(',') : Object.keys(CASES);
await Promise.all(wanted.map(async (key) => {
  try { for (const p of await CASES[key]()) { ok(`${key}: no error on the page`, !p.errors.length, p.errors.slice(0, 3)); await p.page.context().close(); } } catch (e) { ok(`${key}: could be done`, false, String(e.stack ?? e).slice(0, 700)); }
}));
await browser.close();
end();
