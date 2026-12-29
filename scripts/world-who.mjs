/**
 * One more shared place in the world of `people-world.mjs`, for `check-who.mjs`: a goal and three states below it, of We's kind with its
 * `assignee`, and a slip, which nobody takes. Mira and Yuki are at two nodes.
 *
 *   AD4M_WORLD=… node scripts/world-who.mjs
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
const p = await mira.perspective.add('Who takes what');
await p.registerShapes([SHACLShape.fromJSON(json), slip]);
const make = (id, name, status, requires) => ({ op: 'create', class: SOA, id: `soa://${id}`, values: { title: name, ...(status ? { status } : {}), ...(requires ? { requires: requires.map((r) => `soa://${r}`) } : {}) } });
await p.mutate([make('one', 'The map can be read', 'red'), make('two', 'The tree has lines', 'yellow'), make('three', 'Loose notes wait at the edge'), make('goal', 'A small team plans its week in the browser', 'red', ['one', 'two', 'three']), { op: 'create', class: SLIP, id: 'soa://slip', values: { text: 'The ladder is in the shed' } }], { returns: { kind: 'none' } });
const lang = await mira.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'Who takes what' }));
const url = await mira.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
const theirs = (await yuki.neighbourhood.joinFromUrl(url)).uuid;
const there = await poll(async () => (await (await yuki.perspective.all()).find((x) => x.uuid === theirs)?.shapes())?.length >= 2, 60_000);
world.who = { uuid: p.uuid, yuki: theirs };
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
console.log(`Who takes what, at the second executor: ${there}`);
process.exit(there ? 0 : 1);
