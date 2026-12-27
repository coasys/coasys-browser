/**
 * One more space in the world of `people-world.mjs`: with the shapes the Coasys app has today, shared with everybody.
 *
 *   AD4M_WORLD=… node scripts/world-coasys.mjs
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Ad4mClient, poll } from './lib.mjs';
const { SHACLShape, SHACLFlow, Literal, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const { shapes } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
const of = (n) => new Ad4mClient(world[n].url, world[n].admin);
const [mira, tomas, yuki] = [of('mira'), of('tomas'), of('yuki')];
const server = (await mira.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;
const p = await mira.perspective.add('Coasys team');
await p.registerShapes(shapes.map((s) => SHACLShape.fromJSON(s)));
await p.mutate([{ op: 'create', class: 'we://Topic', id: 'work://launch', values: { name: 'The launch', title: 'The launch' } }].slice(0, 0));
// How a task goes on, as a flow of this space.
const flow = new SHACLFlow('Work', 'we://');
flow.inputTypes = ['we://TaskBlock'];
for (const [i, name] of ['to do', 'doing', 'done'].entries()) flow.addState({ name, value: i / 2 });
flow.addTransition({ actionName: 'Start', fromState: 'to do', toState: 'doing', actions: [] });
flow.addTransition({ actionName: 'Finish', fromState: 'doing', toState: 'done', actions: [] });
const name = Literal.from('Work').toUrl();
await p.addLinks([...flow.toLinks(), { source: 'ad4m://self', predicate: 'ad4m://has_flow', target: name }, { source: name, predicate: 'ad4m://flow_uri', target: flow.flowUri }]);
const lang = await mira.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'Coasys team' }));
const url = await mira.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
world.team = { url, uuid: p.uuid, tomas: (await tomas.neighbourhood.joinFromUrl(url)).uuid, yuki: (await yuki.neighbourhood.joinFromUrl(url)).uuid };
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
const there = await poll(async () => (await (await yuki.perspective.all()).find((x) => x.uuid === world.team.yuki)?.shapes())?.length >= shapes.length, 60_000);
console.log(`Coasys team: ${shapes.length} shapes, at the second executor: ${there}`);
process.exit(there ? 0 : 1);
