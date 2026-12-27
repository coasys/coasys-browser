/**
 * More spaces in the throwaway world of `ad4m-world.mjs`, for writing and talking. Run once after `start`.
 *
 *   AD4M_WORLD=… node scripts/world-write.mjs
 *
 * Three spaces, so that the same place can be seen with and without a chat:
 *   workshop   a shared space. Its shapes say nothing about talking: a Message hangs on anything, a
 *              Comment on a Topic, and a Step on a Topic too, with the same form as a Comment.
 *   declared   the same shapes, but Message and Comment say they are messages (`parent_shapes`).
 *   quiet      topics only: nothing here takes a line of text.
 * And a token that may read and write, beside the one that may only read.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { Ad4mClient, Perspective, SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const client = new Ad4mClient(world.url, world.admin);

const XSD = 'http://www.w3.org/2001/XMLSchema#';
const TALK = 'https://coasys.org/sdna/talk#MessageShape';
const CALL = 'https://coasys.org/sdna/talk#CallShape';
const ns = 'work://';
/** A field: `text`, `text!` when it is needed, a list of choices, `>Topic` one reference, `>` one to anything, `[>]` many. */
function shape(name, fields, parents = []) {
  const said = parents.includes(CALL) ? CALL.replace(/Shape$/, '.') : ns;
  const properties = [{ path: `${ns}type`, name: 'type', has_value: ns + name, min_count: 1, max_count: 1 }];
  for (const [field, form] of Object.entries(fields)) {
    // A field of an interface has that interface's anchor.
    const p = { path: (['started', 'ended', 'present'].includes(field) ? said : ns) + field, name: field };
    const link = (action) => [{ action, source: 'this', predicate: p.path, target: 'value' }];
    const [type, needed] = Array.isArray(form) ? ['string', false] : [form.replace('!', ''), form.endsWith('!')];
    const min = needed ? { min_count: 1 } : {};
    if (type.startsWith('[>')) properties.push({ ...p, node_kind: 'IRI', relation_kind: 'hasMany', ...(type.length > 3 ? { target_class_name: type.slice(2, -1) } : {}), adder: link('addLink'), remover: link('removeLink') });
    else if (type.startsWith('>')) properties.push({ ...p, ...min, node_kind: 'IRI', relation_kind: 'hasOne', max_count: 1, ...(type.length > 1 ? { target_class_name: type.slice(1) } : {}), adder: link('addLink'), remover: link('removeLink') });
    else properties.push({ ...p, ...min, datatype: XSD + (type === 'text' ? 'string' : type), ...(Array.isArray(form) ? { in: form.map((value) => ({ value })) } : {}), max_count: 1, writable: true, setter: link('setSingleTarget') });
  }
  const flag = { source: 'this', predicate: `${ns}type`, target: ns + name };
  return SHACLShape.fromJSON({ target_class: ns + name, parent_shapes: parents, properties, constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] });
}
const topic = shape('Topic', { title: 'text!', notes: 'text', state: ['open', 'agreed', 'dropped'], weight: 'decimal', urgent: 'boolean', owner: '>Person', people: '[>Person]' });
const person = shape('Person', { name: 'text!' });
const step = shape('Step', { what: 'text!', topic: '>Topic' });
const call = (parents) => shape('Call', { title: 'text', place: '>!', started: 'dateTime', ended: 'dateTime', present: '[>]' }, parents);
const all = (say) => [topic, person, step, call(say ? [CALL] : []), shape('Message', { text: 'text!', on: '>!' }, say ? [TALK] : []), shape('Comment', { text: 'text!', topic: '>Topic!' }, say ? [TALK] : [])];

async function space(name, shapes, shared) {
  const space = await client.perspective.add(name);
  await space.registerShapes(shapes);
  const create = (cls, id, values) => ({ op: 'create', class: cls, id: `${ns}${id}`, values });
  const ops = [
    create('Person', 'mira', { name: 'Mira' }), create('Person', 'tomas', { name: 'Tomas' }),
    create('Topic', 'roof', { title: 'The roof before winter', notes: 'Two tiles are loose.', state: 'open', weight: 3, owner: `${ns}mira` }),
    create('Topic', 'door', { title: 'A new front door', state: 'agreed' }),
  ];
  if (shapes.length > 2) ops.push(
    create('Message', 'hello', { text: 'Good morning, everybody.', on: 'ad4m://self' }),
    create('Comment', 'tiles', { text: 'I can bring a ladder.', topic: `${ns}roof` }),
    create('Step', 'ladder', { what: 'Borrow the long ladder', topic: `${ns}roof` }),
  );
  await space.mutate(ops);
  if (shared) {
    const templates = await client.runtime.knownLinkLanguageTemplates();
    const lang = await client.languages.applyTemplateAndPublish(templates[0].address, JSON.stringify({ uid: randomBytes(8).toString('hex'), name }));
    await client.neighbourhood.publishFromPerspective(space.uuid, lang.address, new Perspective([]));
  }
  return { uuid: space.uuid, records: ops.length };
}
world.spaces.workshop = await space('Workshop', all(false), true);
world.spaces.declared = await space('Workshop, declared', all(true), true);
world.spaces.quiet = await space('Quiet list', [topic, person], false);

const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
const auth = { appName: 'Coasys Browser', appDesc: 'Reads and writes', appDomain: 'browser.coasys.org', capabilities: [may('agent', ['READ']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'UPDATE'])] };
const requestId = await client.agent.requestCapability(auth);
world.write = await client.agent.generateJwt(requestId, await client.agent.permitCapability(JSON.stringify({ requestId, auth })));
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
console.log('workshop, declared, quiet; a token that may write');
process.exit(0);
