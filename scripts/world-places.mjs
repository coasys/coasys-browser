/**
 * The three spaces of the test data (`trees/data/notes.tree`, `hall.tree`, `shelf.tree`) in the throwaway world of
 * `ad4m-world.mjs`, as far as AD4M can hold them. Read from the same trees: nothing about them is written here.
 *
 *   AD4M_WORLD=… node scripts/world-places.mjs        once, after `start` and `world-write.mjs`
 *
 * What it can not say is printed: a space has no sentence of its own, no colour, no arrangement and nobody who keeps its
 * rules. A fourth space, `canvas`, has the hall's shapes and We's `Placement`, so that places can be kept in it.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { Ad4mClient, Perspective, SHACLFlow, SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const file = `${process.env.AD4M_WORLD}/world.json`;
const world = JSON.parse(readFileSync(file, 'utf8'));
const client = new Ad4mClient(world.url, world.admin);
const XSD = 'http://www.w3.org/2001/XMLSchema#';
const TYPES = { number: 'decimal', time: 'dateTime', boolean: 'boolean' };

/** The text form of a tree, as far as the test data uses it. */
function read(text) {
  const roots = [];
  const open = [];
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const depth = (raw.length - raw.trimStart().length) / 2;
    let at = 0;
    const s = raw.trim();
    const space = () => { while (s[at] === ' ') at++; };
    const node = () => {
      const symbol = /^[\w$:.-]+/.exec(s.slice(at))[0];
      at += symbol.length;
      space();
      const n = { symbol, value: undefined, kids: [] };
      if (s[at] === '"') { const m = /^"(?:[^"\\]|\\.)*"/.exec(s.slice(at))[0]; at += m.length; n.value = JSON.parse(m); }
      else if (s[at] === '<') { const m = /^<([^>]+)>/.exec(s.slice(at)); at += m[0].length; n.value = m[1]; n.ref = true; }
      else if (s[at] && !'(,)'.includes(s[at])) { const m = /^[^ (),"<>]+/.exec(s.slice(at))[0]; at += m.length; n.value = m === 'true' ? true : m === 'false' ? false : /^-?\d+(\.\d+)?$/.test(m) ? Number(m) : m; }
      space();
      if (s[at] === '(') { at++; for (;;) { space(); if (s[at] === ')') { at++; break; } n.kids.push(node()); space(); if (s[at] === ',') at++; } }
      return n;
    };
    const n = node();
    open.length = depth;
    if (depth) open[depth - 1].kids.push(n); else roots.push(n);
    open.push(n);
  }
  return roots[0];
}
const all = (n, w) => n?.kids.filter((k) => k.symbol === w) ?? [];
const one = (n, w) => all(n, w)[0]?.value;

const PLACEMENT = 'we://';
/** We's own shape for where a thing stands on a canvas, with the fields this page needs. */
const placement = SHACLShape.fromJSON({
  target_class: `${PLACEMENT}Placement`,
  properties: [
    { path: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', name: 'flag', has_value: `${PLACEMENT}Placement`, min_count: 1, max_count: 1 },
    ...[['nodeType', 'node_type', 'string'], ['x', 'x', 'decimal'], ['y', 'y', 'decimal']].map(([name, path, type]) => ({ path: PLACEMENT + path, name, datatype: XSD + type, max_count: 1, writable: true, setter: [{ action: 'setSingleTarget', source: 'this', predicate: PLACEMENT + path, target: 'value' }] })),
    { path: `${PLACEMENT}placed_node`, name: 'node', node_kind: 'IRI', relation_kind: 'hasOne', max_count: 1, adder: [{ action: 'addLink', source: 'this', predicate: `${PLACEMENT}placed_node`, target: 'value' }], remover: [{ action: 'removeLink', source: 'this', predicate: `${PLACEMENT}placed_node`, target: 'value' }] },
  ],
  constructor_actions: [{ action: 'addLink', source: 'this', predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: `${PLACEMENT}Placement` }],
  destructor_actions: [{ action: 'removeLink', source: 'this', predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: `${PLACEMENT}Placement` }],
});

const text = (name, path) => ({ path: PLACEMENT + path, name, datatype: `${XSD}string`, max_count: 1, writable: true, setter: [{ action: 'setSingleTarget', source: 'this', predicate: PLACEMENT + path, target: 'value' }] });
const end = (name) => ({ path: `${PLACEMENT}relationship_${name}`, name, node_kind: 'IRI', relation_kind: 'hasOne', max_count: 1, adder: [{ action: 'addLink', source: 'this', predicate: `${PLACEMENT}relationship_${name}`, target: 'value' }], remover: [{ action: 'removeLink', source: 'this', predicate: `${PLACEMENT}relationship_${name}`, target: 'value' }] });
/** We's own shape for a connection somebody drew (`packages/entities/src/manifest/Relationship.ts`), with all its fields. */
const relationship = SHACLShape.fromJSON({
  target_class: `${PLACEMENT}Relationship`,
  properties: [
    { path: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', name: 'flag', has_value: `${PLACEMENT}Relationship`, min_count: 1, max_count: 1 },
    text('connection', 'connection'), text('relationshipTypeId', 'relationship_type_id'), text('label', 'title'), text('description', 'description'), text('sourceType', 'source_type'), text('targetType', 'target_type'), end('source'), end('target'),
  ],
  constructor_actions: [{ action: 'addLink', source: 'this', predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: `${PLACEMENT}Relationship` }],
  destructor_actions: [{ action: 'removeLink', source: 'this', predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: `${PLACEMENT}Relationship` }],
});

async function make(tree, name, more = []) {
  const [root, dna] = [tree, all(tree, 'DNA')[0]];
  const ns = `${root.value}://`;
  const lost = [];
  const shapes = all(dna, 'SHAPE').map((s) => {
    const cls = ns + one(s, 'NAME');
    const flag = { source: 'this', predicate: `${ns}type`, target: cls };
    for (const w of ['COLOUR', 'ARRANGE', 'LABEL']) if (all(s, w).length) lost.push(`${w} of ${one(s, 'NAME')}`);
    return SHACLShape.fromJSON({
      target_class: cls, interpretation_hint: one(s, 'WHAT_FOR'), parent_shapes: all(s, 'IS').map((i) => i.value),
      properties: [{ path: `${ns}type`, name: 'type', has_value: cls, min_count: 1, max_count: 1 }, ...s.kids.filter((p) => ['PROPERTY', 'RELATION'].includes(p.symbol)).map((p) => {
        const [field, many] = [one(p, 'NAME'), all(p, 'MANY').length > 0];
        const path = one(p, 'ANCHOR') ?? `${ns}${one(s, 'NAME')}.${field}`;
        const link = (action) => [{ action, source: 'this', predicate: path, target: 'value' }];
        const base = { path, name: field, interpretation_hint: one(p, 'WHAT_FOR'), ...(all(p, 'REQUIRED').length ? { min_count: 1 } : {}), ...(many ? {} : { max_count: 1 }) };
        const fixed = all(p, 'FIXED').length > 0;
        if (p.symbol === 'RELATION') return { ...base, node_kind: 'IRI', relation_kind: many ? 'hasMany' : 'hasOne', ...(one(p, 'SHAPE') ? { target_class_name: one(p, 'SHAPE') } : {}), adder: link('addLink'), remover: link('removeLink') };
        return { ...base, datatype: `${XSD}${TYPES[one(p, 'TYPE')] ?? 'string'}`, writable: !fixed, setter: link('setSingleTarget') };
      })],
      constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }],
    });
  });
  const space = await client.perspective.add(name);
  await space.registerShapes([...shapes, ...more]);
  for (const f of all(dna, 'FLOW')) {
    const flow = new SHACLFlow(one(f, 'NAME'), ns);
    flow.interpretationHint = one(f, 'WHAT_FOR');
    flow.inputTypes = all(f, 'FOR').map((k) => ns + k.value);
    const steps = all(f, 'TRANSITION');
    all(f, 'STATE').forEach((s, i, list) => {
      const needs = Math.max(1, ...steps.filter((t) => one(t, 'TO') === one(s, 'NAME')).map((t) => one(t, 'NEEDS') ?? 1));
      flow.addState({ name: one(s, 'NAME'), value: i / (list.length - 1), interpretationHint: one(s, 'WHAT_FOR'), ...(needs > 1 ? { consensusRule: { n: needs } } : {}) });
    });
    for (const t of steps) flow.addTransition({ actionName: one(t, 'NAME'), fromState: one(t, 'FROM'), toState: one(t, 'TO'), actions: [] });
    await space.addFlow(flow.name, flow);
  }
  const id = (v) => (/^\w+:\/\//.test(v) ? v : ns + v);
  const ops = all(root, 'GROUP').flatMap((g) => all(g, 'RECORD').map((r) => ({
    op: 'create', class: ns + one(g, 'OF'), id: id(r.value),
    values: Object.fromEntries(r.kids.filter((k) => !['BY', 'AT', 'RUN', 'PROOF'].includes(k.symbol)).map((k) => (k.symbol === 'GROUP' ? [one(k, 'NAME'), all(k, 'REF').map((x) => id(x.value))] : [k.symbol, k.ref ? id(k.value) : k.value]))),
  })));
  await space.mutate(ops);
  for (const w of ['WHAT_FOR', 'COLOUR', 'KEPT_BY', 'MEMBER']) if (all(root, w).length) lost.push(w);
  if (all(root, 'PLACES').length && !more.length) lost.push('PLACES');
  if (all(root, 'GROUP').some((g) => all(g, 'RECORD').some((r) => all(r, 'RUN').length))) lost.push('RUN of the records: a run is begun by a person, and signed');
  if (root.symbol === 'NEIGHBOURHOOD') {
    const templates = await client.runtime.knownLinkLanguageTemplates();
    const lang = await client.languages.applyTemplateAndPublish(templates[0].address, JSON.stringify({ uid: randomBytes(8).toString('hex'), name }));
    await client.neighbourhood.publishFromPerspective(space.uuid, lang.address, new Perspective([]));
  }
  console.log(`${name}: ${shapes.length} shapes, ${all(dna, 'FLOW').length} flows, ${ops.length} records. Not carried: ${lost.join('; ')}`);
  return { uuid: space.uuid, records: ops.length };
}
const tree = (n) => read(readFileSync(new URL(`../trees/data/${n}.tree`, import.meta.url), 'utf8'));
for (const n of ['notes', 'hall', 'shelf']) world.spaces[n] = await make(tree(n), `${one(tree(n), 'NAME')} (AD4M)`);
// With We's shapes for places and connections, and without the hall's own one for these.
const bare = (t) => ({ ...t, kids: t.kids.filter((g) => !(g.symbol === 'GROUP' && all(g, 'RECORD').length && all(shapeAt(t, one(g, 'OF')), 'CONNECTS').length)).map((k) => (k.symbol === 'DNA' ? { ...k, kids: k.kids.filter((s) => !all(s, 'CONNECTS').length) } : k)) });
const shapeAt = (t, name) => all(all(t, 'DNA')[0], 'SHAPE').find((s) => one(s, 'NAME') === name);
world.spaces.canvas = await make(bare(tree('hall')), 'Hall with a canvas', [placement, relationship]);
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
process.exit(0);
