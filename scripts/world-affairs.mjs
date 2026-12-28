/**
 * Two more places in the world of `people-world.mjs`, shared by Mira and Yuki, who are at two nodes: `affairs` with a goal, three states
 * below it and We's kinds, and `steps`, where a thing goes through a flow and names what it is part of.
 *
 *   AD4M_WORLD=… node scripts/world-affairs.mjs
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { shapes } from './affairs.mjs';
import { Ad4mClient, poll } from './lib.mjs';
import { CALL, shape, TALK } from './shapes.mjs';
const { SHACLFlow, Literal, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const of = (n) => new Ad4mClient(world[n].url, world[n].admin);
const [mira, yuki] = [of('mira'), of('yuki')];
const server = (await mira.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;
async function shared(name, kinds, ops, links = []) {
  const p = await mira.perspective.add(name);
  await p.registerShapes(kinds);
  if (links.length) await p.addLinks(links);
  for (let i = 0; i < ops.length; i += 100) await p.mutate(ops.slice(i, i + 100), { returns: { kind: 'none' } });
  const lang = await mira.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mira.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
  const theirs = (await yuki.neighbourhood.joinFromUrl(url)).uuid;
  const there = await poll(async () => (await (await yuki.perspective.all()).find((x) => x.uuid === theirs)?.shapes())?.length >= kinds.length, 60_000);
  return { uuid: p.uuid, yuki: theirs, there };
}
const talk = [shape('Meeting', { title: 'text', place: '>!', started: 'dateTime', ended: 'dateTime', present: '[>]' }, [CALL]), shape('Word', { text: 'text!', on: '>!' }, [TALK])];
const state = (id, title, status, requires) => ({ op: 'create', class: shapes()[0].targetClass, id: `soa://${id}`, values: { title, ...(status ? { status } : {}), ...(requires ? { requires: requires.map((r) => `soa://${r}`) } : {}) } });
world.affairs = await shared('Week plan', [...shapes(), ...talk], [state('one', 'The map can be read', 'red'), state('two', 'The tree has lines', 'yellow'), state('three', 'Loose notes wait at the edge'), state('goal', 'A small team plans its week in the browser', 'red', ['one', 'two', 'three'])]);

const flow = new SHACLFlow('Truth', 'work://');
flow.inputTypes = ['work://Plan'];
for (const [i, name] of ['unclear', 'small', 'under way', 'true'].entries()) flow.addState({ name, value: i / 3 });
for (const [actionName, fromState, toState] of [['it is small', 'unclear', 'small'], ['begin', 'small', 'under way'], ['it is true now', 'under way', 'true']]) flow.addTransition({ actionName, fromState, toState, actions: [] });
const name = Literal.from('Truth').toUrl();
const plan = (id, title, up) => ({ op: 'create', class: 'work://Plan', id: `work://${id}`, values: { title, ...(up ? { part_of: `work://${up}` } : {}) } });
world.steps = await shared('Steps', [shape('Plan', { title: 'text!', part_of: '>Plan' })], [plan('goal', 'A small team plans its week in the browser'), plan('one', 'The map can be read', 'goal'), plan('two', 'The tree has lines', 'goal')], [...flow.toLinks(), { source: 'ad4m://self', predicate: 'ad4m://has_flow', target: name }, { source: name, predicate: 'ad4m://flow_uri', target: flow.flowUri }]);
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
console.log(`Week plan and Steps, at the second executor: ${world.affairs.there} ${world.steps.there}`);
process.exit(world.affairs.there && world.steps.there ? 0 : 1);
