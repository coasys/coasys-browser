/**
 * Two more shared spaces in the world of `people-world.mjs`, for `check-talk.mjs`: one as We makes it, with a record of itself, the
 * collection everything hangs on, messages, a channel, a post, a task with a comment and a call that is over; and one with nothing
 * in it, not even a kind.
 *
 *   AD4M_WORLD=… node scripts/world-talk.mjs
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { shapes as affairs, SOA } from './affairs.mjs';
import { Ad4mClient, poll } from './lib.mjs';
const { SHACLShape, Literal, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const { shapes } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
const [mira, yuki] = ['mira', 'yuki'].map((n) => new Ad4mClient(world[n].url, world[n].admin));
const server = (await mira.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;
const [LIST, TEXT, TASK] = ['CollectionBlock', 'TextBlock', 'TaskBlock'].map((n) => `we://${n}`);
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';

async function share(name, fill) {
  const p = await mira.perspective.add(name);
  await fill(p);
  const lang = await mira.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name }));
  const url = await mira.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
  return { url, uuid: p.uuid, yuki: (await yuki.neighbourhood.joinFromUrl(url)).uuid };
}
/** What We's shape of a space has, as far as somebody who reads it asks for it. */
const field = (name) => ({ path: `we://${name}`, name, datatype: 'http://www.w3.org/2001/XMLSchema#string', max_count: 1, writable: true, setter: [{ action: 'setSingleTarget', source: 'this', predicate: `we://${name}`, target: 'value' }] });
const flag = { source: 'this', predicate: RDF, target: 'we://Space' };
const space = { target_class: 'we://Space', properties: [{ path: RDF, name: 'flag', has_value: 'we://Space', min_count: 1, max_count: 1 }, ...['name', 'uuid', 'url', 'description'].map(field), { path: 'we://root', name: 'root', node_kind: 'IRI', relation_kind: 'hasOne', target_class_name: 'CollectionBlock', max_count: 1, adder: [{ action: 'addLink', source: 'this', predicate: 'we://root', target: 'value' }], remover: [{ action: 'removeLink', source: 'this', predicate: 'we://root', target: 'value' }] }], constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] };
const under = (id, relation = 'children', model = LIST) => ({ parent: { id, relation, model } });
const text = (id, words, at, source = 'typed') => ({ op: 'create', class: TEXT, id: `t://${id}`, values: { text: words, ...(source ? { source } : {}) }, ...at });

world.blossom = await share('Blossom street', async (p) => {
  await p.registerShapes([...shapes, space].map((s) => SHACLShape.fromJSON(s)));
  await p.mutate([
    { op: 'create', class: LIST, id: 't://root', values: { kind: 'channel', mode: 'feed' } },
    { op: 'create', class: 'we://Space', id: 't://space', values: { name: 'Blossom street', uuid: p.uuid, root: 't://root' } },
  ]);
  const ops = [
    text('hello', 'Written in We: hello street.', under('t://root')),
    text('answer', 'Answered in We: hello back.', under('t://hello', 'responses', TEXT)),
    { op: 'update', class: TEXT, id: 't://hello', add: { thread: ['t://answer'] } },
    { op: 'create', class: LIST, id: 't://channel', values: { kind: 'channel', title: 'Trees' }, ...under('t://root') },
    text('pear', 'The pear is in flower.', under('t://channel')),
    { op: 'create', class: LIST, id: 't://post', values: { kind: 'post', mode: 'document', title: 'Street party', textContent: 'Bring a chair.' }, ...under('t://root') },
    text('chair', 'Bring a chair.', under('t://post'), ''),
    { op: 'create', class: TASK, id: 't://task', values: { title: 'Hang the lamps' }, ...under('t://root') },
    { op: 'create', class: LIST, id: 't://comment', values: { kind: 'reply', mode: 'document', textContent: 'Commented in We: I have a ladder.' }, ...under('t://task', 'responses', TASK) },
    { op: 'update', class: TASK, id: 't://task', add: { thread: ['t://comment'] } },
    { op: 'create', class: LIST, id: 't://call', values: { kind: 'call', mode: 'feed', participants: [world.dids.mira, world.dids.yuki] }, ...under('t://root') },
  ];
  // One after the other: a list goes by when each was written.
  for (const op of ops) await p.mutate([op]);
  for (let i = 1; i <= 3; i++) await p.mutate([text(`said${i}`, `Spoken line ${i} about the lamps.`, under('t://call'), 'spoken')]);
});
const said = async (n, uuid) => { const p = await (n === 'mira' ? mira : yuki).perspective.byUUID(uuid); return p; };
await (await said('mira', world.blossom.uuid)).addLinks([{ source: 't://space', predicate: 'we://url', target: Literal.from(world.blossom.url.replace('neighbourhood://', '')).toUrl() }]);
world.empty = await share('New ground', async () => {});
// Nothing but State of affairs: no kind of a message, of a call or of We's.
world.states = await share('Week to come', async (p) => {
  await p.registerShapes([affairs()[0]]);
  const state = (id, title, requires) => ({ op: 'create', class: SOA, id: `soa://${id}`, values: { title, ...(requires ? { requires: requires.map((r) => `soa://${r}`) } : {}) } });
  for (const op of [state('works', 'Payment works'), state('door', 'The door opens'), state('goal', 'The shop is open', ['works', 'door'])]) await p.mutate([op]);
});
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
const there = await poll(async () => (await yuki.perspective.modelQuery(world.blossom.yuki, TEXT, '{}').then((r) => r.instances.length, () => 0)) >= 7, 60_000);
const come = await poll(async () => (await yuki.perspective.modelQuery(world.states.yuki, SOA, '{}').then((r) => r.instances.length, () => 0)) === 3, 60_000);
console.log(`Week to come: ${come}`);
console.log(`Blossom street and New ground; the second executor has what was said: ${there}`);
process.exit(there && come ? 0 : 1);
