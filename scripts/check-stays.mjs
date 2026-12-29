/**
 * What two people made stays on the map of both, whatever happens in the place afterwards: a call that is begun and joined, a set that is
 * brought in, a kind and a flow that get more, a line that broke, one more thing. The kinds are those of the Coasys app, which carry no mark
 * of their own. Each makes something, and then nobody touches it for longer than the page keeps its own word for what it made (ten seconds).
 * What is taken away goes for both, and the legend, which spoke of its flow, goes on. Each case has a place and two pages of its own.
 *
 *   PORT=… AD4M_WORLD=… [CASE=call,set,…] node scripts/check-stays.mjs [folder for pictures]      (the world of `people-world.mjs`)
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, openKey, person, poll, sourceOf } from './lib.mjs';
const { Literal, Perspective, SHACLShape } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));

const shots = process.argv[2];
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));
const json = (f) => JSON.parse(readFileSync(new URL(`../web/src/ad4m/${f}.json`, import.meta.url), 'utf8'));
const dna = json('discussion');
const kinds = [...dna.shapes, ...json('coasys').shapes.filter((s) => ['we://CollectionBlock', 'we://TextBlock'].includes(s.target_class))].map((s) => SHACLShape.fromJSON(s));
const [TOPIC, ITEM, HERS] = ['Where the stalls go', 'Draw the plan of the field', 'Who brings the tables'];
const LONG = 11_500;

async function place(name) {
  const own = await mc.perspective.add(name);
  await mc.perspective.addLinks(own.uuid, dna.links);
  await own.registerShapes(kinds);
  const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
  const said = (predicate, word) => ({ source: `ad4m://obj/${own.uuid}`, predicate, target: Literal.from(word).toUrl() });
  await mc.perspective.addLinks(own.uuid, [{ source: `ad4m://obj/${own.uuid}`, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', name), said('we://uuid', own.uuid), said('we://url', url.replace('neighbourhood://', ''))]);
  return { mira: sourceOf(world.mira, own.uuid), yuki: sourceOf(world.yuki, (await yc.neighbourhood.joinFromUrl(url)).uuid) };
}
const browser = await launch();
const open = async (name, w, token) => person(await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', permissions: ['camera', 'microphone'] }), { url: w.url, token, shots, name, shut: true, one: true, strip: true });
const change = (w, how, tree) => w.page.evaluate(([x, h, t]) => window.browser.change(x, '', h, typeof t === 'string' ? window.browser.sets.find((s) => s.key === t).bundle : t, true), [w.src, how, tree]);
const n = (symbol, value = null, ...more) => [symbol, value, false, more];
const field = (name, type) => n('PROPERTY', null, n('NAME', name), n('TYPE', type));
const send = (w, address, action, values = {}) => w.page.evaluate(([x, a, b, v]) => void window.browser.send(x, a, b, v), [w.src, address, action, values]);
/** The names on the map, and how many the place says it has. */
const see = (w) => w.page.evaluate((s) => { const { world, plane, engine } = window.browser; const t = engine.open(s, '') ?? ''; const of = (k) => Number(new RegExp(`NAME ${k}\\n\\s+OF ${k}\\n\\s+COUNT (\\d+)`).exec(t)?.[1] ?? -1); return { map: (world.map(plane.current)?.things ?? []).filter((x) => !x.id.endsWith('|heap:')).map((x) => x.name).sort(), counts: [of('DiscussionTopic'), of('ActionItem')] }; }, w.src);
const is = (s, map, counts) => JSON.stringify(s) === JSON.stringify({ map: [...map].sort(), counts });
const idOf = (w, kind, title) => w.page.evaluate(([s, k, t]) => { const list = (window.browser.engine.open(s, k) ?? '').split(/\bRECORD /).slice(1); return list.find((r) => r.includes(t))?.match(/^[<"]?([^\s>"]+)/)?.[1]; }, [w.src, kind, title]);

/** `then`: what happens; it says whether it did. What is to be seen afterwards is what was there, and `more`. */
const CASES = {
  one: { says: 'one more thing is made', then: async (m) => (await send(m, 'AgendaItem', 'create', { title: 'Welcome' }), poll(async () => Boolean(await idOf(m, 'AgendaItem', 'Welcome')), 8000)), more: ['Welcome'] },
  call: { says: 'a call is begun and joined', then: async (m, y) => {
    await m.page.locator('.bar [data-call]').click();
    if (!(await y.until(() => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith('Join'), null, 30000))) return false;
    await y.page.locator('.bar [data-call]').click();
    return poll(() => y.page.evaluate(() => Boolean(window.browser.calls.where)), 20000);
  } },
  set: { says: 'a set is brought in', then: async (m, y) => (await change(m, 'bring', 'tasks')) === '' && poll(async () => /VALUE Task\n/.test(await y.tree(y.src, '')), 15000) },
  kind: { says: 'a kind gets a field', then: async (m, y) => (await change(m, 'shape', n('SHAPE', null, n('NAME', 'DiscussionTopic'), field('room', 'string')))) === '' && poll(async () => /NAME room/.test(await y.page.evaluate((s) => window.browser.engine.open(s, 'DiscussionTopic', 'DESCRIBE') ?? '', y.src)), 15000) },
  flow: { says: 'a flow gets a state', then: async (m, y) => (await change(m, 'flow', n('FLOW', null, n('NAME', 'ConversationTopic'), n('FOR', 'DiscussionTopic'), n('STATE', null, n('NAME', 'closed')), n('TRANSITION', null, n('NAME', 'Close'), n('FROM', 'resonant'), n('TO', 'closed'))))) === '' && poll(async () => /closed/.test(await y.page.evaluate((s) => window.browser.engine.open(s, 'DiscussionTopic', 'DESCRIBE') ?? '', y.src)), 15000) },
  gap: { says: 'the line of one breaks and is back', then: async (m, y) => { await y.page.evaluate(() => { window.browser.cutLine(); window.node.rpc.cut(); }); await y.page.waitForTimeout(3500); return true; } },
  gone: { says: 'one of them is taken away, whose flow the legend speaks of', then: async (m, y) => {
    // It began with the one flow there was; from the words all share one goes to those of the other.
    await openKey(m.page);
    const press = (word) => m.page.locator('.map-legend .own button', { hasText: word }).first().click({ timeout: 5000 });
    if (await m.page.locator('.map-legend .own button', { hasText: 'All 2 flows' }).count()) await press('All 2 flows');
    await press('Delivery');
    await m.settle(300);
    await send(y, y.item, 'delete');
    return poll(async () => !(await see(m)).map.includes(ITEM), 10000);
  }, less: [ITEM] },
};

async function run(key) {
  const { says, then, more = [], less = [] } = CASES[key];
  const src = await place(`Stays ${key}`);
  const [m, y] = await Promise.all([open(`${key}-mira-`, world.mira, world.mira.token), open(`${key}-yuki-`, world.yuki, world.yuki.admin)]);
  m.src = src.mira; y.src = src.yuki;
  await Promise.all([m.go(`${m.src}|`), y.go(`${y.src}|`)]);
  const ready = (w) => poll(async () => /NAME create\b/.test(await w.tree(w.src, 'ActionItem')), 40000);
  await Promise.all([ready(m), ready(y)]);
  // The lists are there before anything is made: as for somebody who looks at an empty place.
  await y.page.waitForTimeout(800);
  await send(y, 'DiscussionTopic', 'create', { title: TOPIC });
  let topic;
  await poll(async () => (topic = await idOf(y, 'DiscussionTopic', TOPIC)), 8000);
  await send(y, 'ActionItem', 'create', { title: ITEM, about: topic });
  await send(m, 'DiscussionTopic', 'create', { title: HERS });
  const all = [TOPIC, ITEM, HERS];
  const both = async (map, counts, ms = 12000) => { const now = {}; const yes = await poll(async () => { [now.mira, now.yuki] = [await see(m), await see(y)]; return is(now.mira, map, counts) && is(now.yuki, map, counts); }, ms); return [yes, now]; };
  const [there, seen] = await both(all, [2, 1], 20000);
  ok(`${key}: what each made is on the map of both`, there, seen);
  y.item = await idOf(y, 'ActionItem', ITEM);
  await y.page.waitForTimeout(LONG);
  ok(`${key}: ${says}`, await then(m, y));
  // What is wrong comes with the next look at the map: a moment later it is asked, and not until it is right once.
  await y.page.waitForTimeout(1500);
  const want = [...all.filter((x) => !less.includes(x)), ...more];
  const [stays, now] = await both(want, [2, less.includes(ITEM) ? 0 : 1], 1500);
  ok(`${key}: then all of it is on the map of both, and counted${less.length ? ', but for what was taken away' : ''}`, stays, now);
  if (key === 'gone') { const says = (await m.page.locator('.map-side').innerText()).toLowerCase(); ok('gone: the legend speaks of what is there, and not of the flow that went', !says.includes('delivery') && /raised|how it stands/.test(says), says); }
  for (const [who, w] of [['mira', m], ['yuki', y]]) { await w.shot('after'); ok(`${key}: ${who}: no error on the page`, !w.errors.length, w.errors.slice(0, 3)); }
  await Promise.all([m, y].map((w) => w.page.context().close()));
}
const wanted = process.env.CASE ? process.env.CASE.split(',') : Object.keys(CASES);
// Side by side, four at a time: most of it is waiting.
while (wanted.length) await Promise.all(wanted.splice(0, 4).map((key) => run(key).catch((e) => ok(`${key}: could be done`, false, String(e.message ?? e)))));
await browser.close();
end();
