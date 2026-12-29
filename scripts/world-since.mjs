/**
 * One more shared place in the world of `people-world.mjs`, for `check-since.mjs`: a goal and five states below it, of We's kind with its
 * `assignee`, and kinds of a call and a message. Mira and Yuki are at two nodes.
 *
 *   AD4M_WORLD=… node scripts/world-since.mjs
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { shapes, SOA } from './affairs.mjs';
import { Ad4mClient, poll } from './lib.mjs';
import { CALL, shape, TALK } from './shapes.mjs';
const { SHACLShape, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const [mira, yuki] = ['mira', 'yuki'].map((n) => new Ad4mClient(world[n].url, world[n].admin));
const server = (await mira.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;

const [state] = shapes();
const json = state.toJSON();
const title = json.properties.find((p) => p.name === 'title');
json.properties.push({ ...title, path: 'soa://assignee', name: 'assignee', min_count: 0, identity: false, setter: title.setter.map((s) => ({ ...s, predicate: 'soa://assignee' })) });
const p = await mira.perspective.add('The next morning');
await p.registerShapes([SHACLShape.fromJSON(json), shape('Call', { title: 'text', place: '>!', started: 'dateTime', ended: 'dateTime', present: '[>]' }, [CALL]), shape('Message', { text: 'text!', on: '>!' }, [TALK])]);
export const STATES = [['one', 'The map can be read', 'red'], ['two', 'The tree has lines', 'red'], ['three', 'Loose notes wait at the edge', 'red'], ['four', 'A call is one line in the talk', 'red'], ['five', 'Nothing is kept that nobody pressed', 'red']];
const make = (id, name, status, requires) => ({ op: 'create', class: SOA, id: `soa://${id}`, values: { title: name, ...(status ? { status } : {}), ...(requires ? { requires: requires.map((r) => `soa://${r}`) } : {}) } });
await p.mutate([...STATES.map(([id, name, status]) => make(id, name, status)), make('goal', 'A small team plans its week in the browser', 'red', STATES.map(([id]) => id))], { returns: { kind: 'none' } });
const lang = await mira.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'The next morning' }));
const url = await mira.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
const theirs = (await yuki.neighbourhood.joinFromUrl(url)).uuid;
const there = await poll(async () => (await (await yuki.perspective.all()).find((x) => x.uuid === theirs)?.shapes())?.length >= 3, 60_000);
world.since = { uuid: p.uuid, yuki: theirs };
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
console.log(`The next morning, at the second executor: ${there}`);
process.exit(there ? 0 : 1);
