/**
 * Places to measure in, made by Mira in the world of `people-world.mjs` and kept in its `world.json` under `bridge`: `set` has the set State
 * of affairs and a kind for a call and its lines, `we` the kinds a place made with We has, `bare` states and nothing a call could be made of.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { many, shapes, SOA, writes } from './affairs.mjs';
import { poll } from './lib.mjs';
import { CALL, shape, TALK } from './shapes.mjs';
const { SHACLShape, Literal, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');

export const LIST = 'we://CollectionBlock';
export const TASK = 'we://TaskBlock';
export const LINE = 'we://TextBlock';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const SAID = ['The hall is free on Saturday.', 'I can bring the long table.', 'Who has the key?', 'It hangs behind the door.', 'Then we begin at ten.'];

/** `calls`: so many that are over, each with `lines`. `tomas`: his client, when he joins too. Gives the uuid of the place at each of them. */
export async function make(world, mira, kind, n, { calls = 0, lines = 40, tomas } = {}) {
  const server = (await mira.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;
  const name = `${{ we: 'We', set: 'Set', bare: 'Bare' }[kind]} ${n}`;
  const p = await mira.perspective.add(name);
  const fill = async (ops) => { for (let i = 0; i < ops.length; i += 500) await p.mutate(ops.slice(i, i + 500), { returns: { kind: 'none' } }); };
  const day = (i) => new Date(Date.now() - (calls - i + 1) * 86_400_000).toISOString();
  if (kind === 'we') {
    const { shapes: theirs } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
    const field = (f) => ({ path: `we://${f}`, name: f, datatype: 'http://www.w3.org/2001/XMLSchema#string', max_count: 1, writable: true, setter: [{ action: 'setSingleTarget', source: 'this', predicate: `we://${f}`, target: 'value' }] });
    const flag = { source: 'this', predicate: RDF, target: 'we://Space' };
    const root = (action) => [{ action, source: 'this', predicate: 'we://root', target: 'value' }];
    const space = { target_class: 'we://Space', properties: [{ path: RDF, name: 'flag', has_value: 'we://Space', min_count: 1, max_count: 1 }, ...['name', 'uuid', 'url', 'description'].map(field), { path: 'we://root', name: 'root', node_kind: 'IRI', relation_kind: 'hasOne', target_class_name: 'CollectionBlock', max_count: 1, adder: root('addLink'), remover: root('removeLink') }], constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] };
    await p.registerShapes([...theirs, space].map((s) => SHACLShape.fromJSON(s)));
    const under = (id) => ({ parent: { id, relation: 'children', model: LIST } });
    await fill([{ op: 'create', class: LIST, id: 't://root', values: { kind: 'channel', mode: 'feed' } }, { op: 'create', class: 'we://Space', id: 't://space', values: { name, uuid: p.uuid, root: 't://root' } }]);
    const posts = Math.max(3, Math.round(n / 13));
    await fill(Array.from({ length: posts }, (_, i) => ({ op: 'create', class: LIST, id: `t://post${i}`, values: { kind: 'post', mode: 'document', title: `Matter ${i} of the team`, textContent: 'What we said about it.' }, ...under('t://root') })));
    await fill(Array.from({ length: n - posts }, (_, i) => ({ op: 'create', class: TASK, id: `t://task${i}`, values: { title: `Task ${i} is done and everybody sees it`, status: ['todo', 'doing', 'done'][i % 3] }, ...under(`t://post${i % posts}`) })));
    for (let c = 0; c < calls; c++) await fill([{ op: 'create', class: LIST, id: `t://call${c}`, values: { kind: 'call', mode: 'feed', participants: [world.dids.mira] }, ...under('t://root') }, ...Array.from({ length: lines }, (_, i) => ({ op: 'create', class: LINE, id: `t://call${c}/${i}`, values: { text: SAID[i % SAID.length], source: 'spoken' }, ...under(`t://call${c}`) }))]);
  } else {
    // A line has the anchor of the interface at its text: by that a call can be read by a model.
    const word = SHACLShape.fromJSON(JSON.parse(JSON.stringify(shape('Word', { text: 'text!', on: '>!' }, [TALK]).toJSON()).replaceAll('"work://text"', '"https://coasys.org/sdna/talk#Message.text"')));
    const talk = [shape('Meeting', { title: 'text', place: '>!', started: 'dateTime', ended: 'dateTime', present: '[>]' }, [CALL]), word];
    await p.registerShapes([...shapes({ state: 'A present-tense sentence describing the world as the group wants it to be', note: 'A remark worth keeping that is no state' }), ...(kind === 'set' ? talk : [])]);
    await fill(writes(many(n)));
    for (let c = 0; c < calls && kind === 'set'; c++) await fill([{ op: 'create', class: 'Meeting', id: `w://call${c}`, values: { place: 'ad4m://self', started: day(c), ended: day(c), present: [world.dids.mira] } }, ...Array.from({ length: lines }, (_, i) => ({ op: 'create', class: 'Word', id: `w://call${c}/${i}`, values: { text: SAID[i % SAID.length], on: `w://call${c}` } }))]);
  }
  const lang = await mira.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mira.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
  if (kind === 'we') await p.addLinks([{ source: 't://space', predicate: 'we://url', target: Literal.from(url.replace('neighbourhood://', '')).toUrl() }]);
  if (!tomas) return { mira: p.uuid };
  const theirs = (await tomas.neighbourhood.joinFromUrl(url)).uuid;
  const [cls, all] = kind === 'we' ? [TASK, n - Math.max(3, Math.round(n / 13))] : [SOA, n];
  if (!(await poll(async () => (await tomas.perspective.modelQuery(theirs, cls, JSON.stringify({ limit: 1, count: true })).catch(() => ({}))).totalCount >= all, 240_000))) throw new Error(`${name} did not come to the other one`);
  return { mira: p.uuid, tomas: theirs };
}
/** The place under a name, made when it is not there yet. */
export async function place(world, file, mira, key, ...how) {
  world.bridge ??= {};
  if (!world.bridge[key]) (world.bridge[key] = await make(world, mira, ...how)), writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
  return world.bridge[key];
}
