/**
 * One more shared place in the world of `people-world.mjs`, for `check-undo.mjs` and `check-hand.mjs`: a goal, four states below it, some
 * below these, and a slip on nothing. Of We's kind, whose parent names its children. Mira and Yuki are at two nodes, and one of the states is Yuki's.
 * With MANY=n there is a second place with so many states, for how smooth it goes.
 *
 *   AD4M_WORLD=… node scripts/world-hand.mjs
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { shapes, SLIP, SOA } from './affairs.mjs';
import { Ad4mClient, poll } from './lib.mjs';
const { SHACLShape, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const [mira, yuki] = ['mira', 'yuki'].map((n) => new Ad4mClient(world[n].url, world[n].admin));
const server = (await mira.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;

const [state, slip] = shapes();
const json = state.toJSON();
const title = json.properties.find((p) => p.name === 'title');
json.properties.push({ ...title, path: 'soa://assignee', name: 'assignee', min_count: 0, identity: false, setter: title.setter.map((s) => ({ ...s, predicate: 'soa://assignee' })) });
const make = (id, name, status, requires) => ({ op: 'create', class: SOA, id: `soa://${id}`, values: { title: name, ...(status ? { status } : {}), ...(requires ? { requires: requires.map((r) => `soa://${r}`) } : {}) } });
async function shared(name, ops) {
  const p = await mira.perspective.add(name);
  await p.registerShapes([SHACLShape.fromJSON(json), slip]);
  for (let i = 0; i < ops.length; i += 100) await p.mutate(ops.slice(i, i + 100), { returns: { kind: 'none' } });
  const lang = await mira.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mira.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
  const theirs = (await yuki.neighbourhood.joinFromUrl(url)).uuid;
  const there = await poll(async () => (await (await yuki.perspective.all()).find((x) => x.uuid === theirs)?.shapes())?.length >= 2, 60_000);
  return { uuid: p.uuid, yuki: theirs, there };
}
world.hand = await shared('Harvest supper', [
  make('oven', 'The oven is hot', 'yellow'), make('dough', 'The dough has risen', 'red'), make('bread', 'Bread is on every table', 'red', ['oven', 'dough']),
  make('lamp', 'Lamps hang in the trees', 'red'), make('light', 'It is bright after sunset', 'yellow', ['lamp']),
  make('songs', 'Everybody knows three songs', 'red'), make('benches', 'There are benches for sixty', 'green'),
  make('goal', 'The harvest supper is a feast', 'red', ['bread', 'light', 'songs', 'benches']), { op: 'create', class: SLIP, id: 'soa://slip', values: { text: 'The ladder is in the shed' } }]);
const there = (await yuki.perspective.all()).find((p) => p.uuid === world.hand.yuki);
await poll(async () => (await yuki.perspective.queryLinks(there.uuid, { target: 'soa://benches' })).length > 0, 20_000);
await there.mutate([make('rain', 'We stay dry when it rains', 'yellow'), { op: 'update', class: SOA, id: 'soa://goal', add: { requires: ['soa://rain'] } }]);
if (process.env.MANY) {
  const n = Number(process.env.MANY);
  const kids = Array.from({ length: n }, () => []);
  for (let i = 1; i < n; i++) kids[Math.floor((i - 1) / 5)].push(`m${i}`);
  world.many = await shared('Many states', Array.from({ length: n }, (_, k) => n - 1 - k).map((i) => make(`m${i}`, `State number ${i} is so`, ['red', 'yellow', 'green'][i % 3], kids[i].length ? kids[i] : undefined)));
}
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
console.log(`Harvest supper, at the second executor: ${world.hand.there}${world.many ? `, many: ${world.many.there}` : ''}`);
process.exit(world.hand.there ? 0 : 1);
