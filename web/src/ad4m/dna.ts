/**
 * A new space that is not empty: the shapes and flows a tree says (`trees/data`, or any other in that form), written into a
 * perspective as AD4M holds them. Its records are left where they are: they are test data. What AD4M has no place for
 * (the purpose of a space, how things stand, a field that is written once and not changed) is not carried, as `scripts/world-places.mjs` lists.
 *
 * Also what a bundle brings into a space that is there, and what is added to a flow.
 */
import { Literal, type ModelQuery, SHACLFlow, SHACLShape } from '@coasys/ad4m';

import { type Facts, factsIn, type FlowChange, numbered } from '../dna/dna';
import { dressWaiting, recordOf, targets } from './dress';
import { DNA, MAKE } from '../node/description';
import { linkLanguage } from '../node/links';
import type { Rpc } from '../node/rpc';
import { part, textOf, type Tree } from '../engine/tree';
import { readsIn, type Reads } from '../kinds/stages';
import coasys from './coasys.json';
import discussion from './discussion.json';
import { ENTRY, FLOW_MANY, FLOW_READS, FLOW_SAYS } from './flows';
import { nameField, NOTE, noteTarget } from './kinds';
import { SCHEME, SPACE } from './reader';

const XSD = 'http://www.w3.org/2001/XMLSchema#';
const TYPES: Record<string, string> = { number: 'decimal', time: 'dateTime', boolean: 'boolean' };
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const all = (t: Tree | undefined, w: string): Tree[] => t?.[3].filter((c) => c[0] === w) ?? [];
const link = (action: string, predicate: string) => [{ action, source: 'this', predicate, target: 'value' }];
type Json = Parameters<typeof SHACLShape.fromJSON>[0];

/** We's shape for where a thing stands, so that a shared space can keep it for everybody. */
const placement = (): Json => {
  const field = (name: string, path: string, type: string) => ({ path: `we://${path}`, name, datatype: XSD + type, max_count: 1, writable: true, setter: link('setSingleTarget', `we://${path}`) });
  const flag = { source: 'this', predicate: RDF, target: 'we://Placement' };
  return {
    target_class: 'we://Placement',
    properties: [
      { path: RDF, name: 'flag', has_value: 'we://Placement', min_count: 1, max_count: 1 }, field('nodeType', 'node_type', 'string'), field('x', 'x', 'decimal'), field('y', 'y', 'decimal'),
      { path: 'we://placed_node', name: 'node', node_kind: 'IRI', relation_kind: 'hasOne', max_count: 1, adder: link('addLink', 'we://placed_node'), remover: link('removeLink', 'we://placed_node') },
    ],
    constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }],
  } as unknown as Json;
};

export interface Dna { shapes: object[]; links: object[] }
/**
 * Sets that are not one of our trees: the social DNA of the Coasys app, as We makes it (`scripts/coasys-shapes.mjs`), with
 * We's texts and collections, which chat and calls are written in. A place made with it also gets We's shape for where things stand.
 */
const WITH = ['we://CollectionBlock', 'we://TextBlock'];
const base = (classes: string[]) => coasys.shapes.filter((s) => classes.includes(s.target_class));
export const READY: Record<string, Dna> = { coasys: { shapes: [...discussion.shapes, ...base([...WITH, 'we://Placement'])], links: discussion.links } };

/** The kinds of We that the Coasys app keeps, as far as this browser knows them: where a kind of one of these came from is known by its address. */
export const WE_KEPT = coasys.shapes.map((s) => s.target_class);
/** Two sets as one. */
export const joined = (a: Dna, b: Dna): Dna => ({ shapes: [...a.shapes, ...b.shapes], links: [...a.links, ...b.links] });

/**
 * What of such a set is brought into a place that is there. `add`, `flows`: what of its tree is new there. `has`: the kinds
 * that are there. The chat's two come along where they are missing.
 */
export function readyDna(key: string, add: Tree[], flows: Tree[], has: (cls: string) => boolean): Dna {
  const all = READY[key]!;
  const classes = new Set(add.map((s) => textOf(s, 'ADDRESS')!));
  const shapes = (all.shapes as { target_class: string; node_shape_uri?: string }[]).filter((s) => classes.has(s.target_class) || (WITH.includes(s.target_class) && !has(s.target_class)));
  // A note stands at the shape (`…Shape`) or at one of its fields (`class.field`).
  const noted = (at: string) => [...classes].some((c) => at === `${c}Shape` || at.startsWith(`${c}.`));
  const names = flows.map((f) => textOf(f, 'NAME')!);
  const flowing = (l: Said) => names.some((n) => { const word = Literal.from(n).toUrl(); return l.source === word || l.target === word || l.source.endsWith(`/${n}Flow`) || l.source.includes(`/${n}.`); });
  return { shapes, links: (all.links as Said[]).filter((l) => noted(l.source) || flowing(l)) };
}

/** The shapes of a tree. A record is one of a kind by its type (`rdf:type`), as We's are. `ns`: where a kind without an `ADDRESS` lives. */
function shapesOf(list: Tree[], ns: string): object[] {
  return list.map((s) => {
    const cls = textOf(s, 'ADDRESS') ?? ns + textOf(s, 'NAME');
    const by = textOf(s, 'ADDRESS') ? RDF : `${ns}type`;
    const flag = { source: 'this', predicate: by, target: cls };
    // A line and what was said have no name: two of the same words are two.
    const talk = all(s, 'IS').some((i) => /talk#(Message|Call)Shape$/.test(String(i[1])));
    const named = talk || part(s, 'CONNECTS') || part(s, 'UNNAMED') ? undefined
      : nameField(all(s, 'PROPERTY').filter((p) => (textOf(p, 'TYPE') ?? 'string') === 'string' && !part(p, 'MANY') && !part(p, 'ONE_OF')).map((p) => textOf(p, 'NAME')!));
    return {
      target_class: cls, interpretation_hint: textOf(s, 'MODEL') ?? textOf(s, 'WHAT_FOR'), parent_shapes: all(s, 'IS').map((i) => String(i[1])),
      properties: [{ path: by, name: 'type', has_value: cls, min_count: 1, max_count: 1 }, ...s[3].filter((p) => ['PROPERTY', 'RELATION'].includes(p[0])).map((p) => {
        const [name, many] = [textOf(p, 'NAME')!, Boolean(part(p, 'MANY'))];
        const path = textOf(p, 'ANCHOR') ?? `${cls}.${name}`;
        const base = { path, name, interpretation_hint: textOf(p, 'MODEL') ?? textOf(p, 'WHAT_FOR'), ...(part(p, 'REQUIRED') ? { min_count: 1 } : {}), ...(many ? {} : { max_count: 1 }) };
        const shape = textOf(p, 'SHAPE');
        if (p[0] === 'RELATION') return { ...base, node_kind: 'IRI', relation_kind: many ? 'hasMany' : 'hasOne', ...(shape ? { target_class_name: shape } : {}), adder: link('addLink', path), remover: link('removeLink', path) };
        const options = part(p, 'ONE_OF')?.[3].map((v) => ({ value: String(v[1]), ...(textOf(v, 'LABEL') ? { label: textOf(v, 'LABEL') } : {}) }));
        return { ...base, ...(name === named ? { identity: true } : {}), datatype: `${XSD}${TYPES[textOf(p, 'TYPE') ?? ''] ?? 'string'}`, writable: true, ...(options ? { in: options } : {}), setter: link('setSingleTarget', path) };
      })],
      constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }],
    } as unknown as Json;
  }).map((s) => SHACLShape.fromJSON(s).toJSON());
}
/** The words for people, where a model gets others: by the name of the field, and those of the kind itself under no name. */
export const sayOf = (s: Tree): Record<string, string> | undefined => {
  const all_ = [['', s] as const, ...s[3].filter((p) => ['PROPERTY', 'RELATION'].includes(p[0])).map((p) => [textOf(p, 'NAME')!, p] as const)].flatMap(([name, t]) => (part(t, 'MODEL') && textOf(t, 'WHAT_FOR') ? [[name, textOf(t, 'WHAT_FOR')!] as const] : []));
  return all_.length ? Object.fromEntries(all_) : undefined;
};
/** What SHACL has no word for: the name, the icon and the colour of each, as the notes at their shapes. */
const notesOf = (list: Tree[], shapes: object[]): object[] => list.flatMap((s, i) => {
  const [label, icon, colour, first] = [textOf(s, 'LABEL'), textOf(s, 'ICON'), part(s, 'COLOUR')?.[1], part(s, 'SUGGEST')?.[1]];
  const at = (shapes[i] as { node_shape_uri?: string }).node_shape_uri;
  const say = sayOf(s);
  return at && (label || icon || colour !== undefined || first !== undefined || say) ? [{ source: at, predicate: NOTE, target: noteTarget({ ...(icon ? { icon } : {}), ...(label ? { label } : {}), ...(typeof colour === 'number' ? { colour } : {}), ...(typeof first === 'number' ? { first } : {}), ...(say ? { say } : {}) }) }] : [];
});
interface Way { /** The address of the kind it is about, and the predicate of a field of that. */ about?: string; path?: (field: string) => string | undefined; /** What is said of it beside its states. The kinds in it by their addresses. */ facts?: Facts; name: string; ns: string; of: string[]; hint?: string; states: { name: string; hint?: string; needs: number }[]; steps: { name: string; from: string; to: string }[] }
/** The name a class has in AD4M: the end of its address. What a flow takes is compared by that (`flow_spawn.rs`, `availableFlows`), and an address fits nothing. */
export const className = (address: string): string => address.replace(/^.*[/#:]/, '');
/**
 * What the parts of a thing have to be, as AD4M's own guard. It sees one step down. That a part which says nothing at all is one of those that must not be
 * there it can not be told: it has no question for a field without a value.
 */
function guardOf(name: string, reads: Reads | undefined, about?: string, path?: (field: string) => string | undefined): { requires?: ModelQuery[] } {
  const b = reads?.states[name]?.below;
  const via = b && path?.(b.field);
  if (!b || !via || !about) return {};
  const some = (where: ModelQuery['where'], count: ModelQuery['count']): ModelQuery => ({ className: about, linkedTo: { via, to: 'base' }, where, count });
  const not = b.not.filter(Boolean);
  return { requires: [some({ [reads.by]: { in: b.is } }, { min: b.least }), ...(not.length ? [some({ [reads.by]: { in: not } }, { max: 0 })] : [])] };
}
/** `at`: the number of a state, when it is not its place among them. The one with the lowest is where a thing begins. */
function flowOf({ name, ns, of, hint, states, steps, facts, about, path }: Way, at?: Map<string, number>): SHACLFlow {
  const flow = new SHACLFlow(name, ns);
  flow.interpretationHint = hint;
  flow.inputTypes = of;
  if (facts?.gives) flow.outputTypes = facts.gives;
  states.forEach((s, i) => flow.addState({ name: s.name, ...guardOf(s.name, facts?.reads, about, path), value: at?.get(s.name) ?? i, interpretationHint: s.hint, ...(s.needs > 1 ? { consensusRule: { n: s.needs } } : {}) }));
  for (const t of steps) flow.addTransition({ actionName: t.name, fromState: t.from, toState: t.to, actions: [] });
  return flow;
}
const besideFlow = (uri: string, f?: Facts): Said[] => [...(f?.many ? [{ source: uri, predicate: FLOW_MANY, target: Literal.from(f.many).toUrl() }] : []), ...(f?.says ? [{ source: uri, predicate: FLOW_SAYS, target: Literal.from(f.says).toUrl() }] : []), ...(f?.reads ? [{ source: uri, predicate: FLOW_READS, target: Literal.from(JSON.stringify(f.reads)).toUrl() }] : [])];
const flowLinks = (way: Way): object[] => {
  const flow = flowOf(way);
  const at = Literal.from(way.name).toUrl();
  return [...flow.toLinks(), ...besideFlow(flow.flowUri, way.facts), { source: 'ad4m://self', predicate: 'ad4m://has_flow', target: at }, { source: at, predicate: 'ad4m://flow_uri', target: flow.flowUri }];
};
/** The flow of a tree. `cls`: the address of a kind by its name. */
function wayOf(f: Tree, ns: string, cls: (kind: string) => string, kinds: Tree[] = []): Way {
  const steps = all(f, 'TRANSITION');
  const facts = factsIn(f);
  const kind = kinds.find((k) => textOf(k, 'NAME') === textOf(f, 'FOR'));
  const about = cls(textOf(f, 'FOR') ?? '');
  return {
    about, path: (field) => { const p = kind?.[3].find((c) => ['PROPERTY', 'RELATION'].includes(c[0]) && textOf(c, 'NAME') === field); return p && (textOf(p, 'ANCHOR') ?? `${about}.${field}`); },
    facts: { ...facts, ...(facts.gives ? { gives: facts.gives.map(cls) } : {}) },
    name: textOf(f, 'NAME')!, ns: textOf(f, 'ADDRESS') ?? ns, of: all(f, 'FOR').map((k) => className(String(k[1]))), hint: textOf(f, 'WHAT_FOR'),
    states: all(f, 'STATE').map((s) => ({ name: textOf(s, 'NAME')!, hint: textOf(s, 'WHAT_FOR'), needs: Math.max(1, ...steps.filter((t) => textOf(t, 'TO') === textOf(s, 'NAME')).map((t) => Number(textOf(t, 'NEEDS') ?? 1))) })),
    steps: steps.map((t) => ({ name: textOf(t, 'NAME')!, from: textOf(t, 'FROM')!, to: textOf(t, 'TO')! })),
  };
}

export function dnaOf(tree: Tree): Dna {
  const ns = `${tree[1]}://`;
  const dna = part(tree, 'DNA');
  const kinds = all(dna, 'SHAPE');
  const shapes = shapesOf(kinds, ns);
  const links = [...notesOf(kinds, shapes), ...all(dna, 'FLOW').flatMap((f) => flowLinks(wayOf(f, ns, (k) => ns + k, kinds)))];
  return { shapes: [...shapes, ...(tree[0] === 'NEIGHBOURHOOD' ? [SHACLShape.fromJSON(placement()).toJSON()] : [])], links };
}
/** What of a bundle is written: the kinds that are new, what is said about them, and the flows. `cls`: the address of a kind that is here, by its name. */
export function bundleDna(add: Tree[], flows: Tree[], cls: (kind: string) => string | undefined, here: Tree[] = []): Dna {
  const shapes = shapesOf(add, '');
  const at = (k: string) => (add.find((s) => textOf(s, 'NAME') === k) && textOf(add.find((s) => textOf(s, 'NAME') === k)!, 'ADDRESS')) ?? cls(k) ?? k;
  return { shapes, links: [...notesOf(add, shapes), ...flows.flatMap((f) => flowLinks(wayOf(f, 'coasys://dna/', at, [...add, ...here])))] };
}

type Said = { source: string; predicate: string; target: string };
/** A flow as the node has it now: its address, and the address and the number of each state. */
export interface FlowThere { uri: string; states: { uri: string; name: string; value: number }[] }
/**
 * What is written for a change of a flow. Only new statements: what is there stays, for a thing may be on its way in it. `cls` is the
 * address of the kind it is about; a new flow lives beside that. No new state gets a lower number than the first, so
 * things go on beginning where they did.
 */
export function flowMore(c: FlowChange, cls: string, there?: FlowThere): object[] {
  const states = c.states.map((s) => ({ name: s.name, hint: s.whatFor || undefined, needs: s.needs }));
  if (!there) return flowLinks({ name: c.name, ns: cls.slice(0, Math.max(cls.lastIndexOf('/'), cls.lastIndexOf(':')) + 1), of: [className(cls)], hint: c.whatFor || undefined, states, steps: c.steps, facts: c.facts });
  const flow = flowOf({ name: c.name, ns: there.uri.slice(0, -`${c.name}Flow`.length), of: [], states, steps: c.steps }, numbered(c, there.states));
  // A state that is there may have been written under another form of address: the steps lead to where it is.
  const real = new Map(there.states.map((s) => [flow.stateUri(s.name), s.uri]));
  // A flow We installed is begun at a state nobody sees, with a step from there into each: a new one needs its step too.
  if (there.states.some((s) => s.name === ENTRY)) for (const s of c.states) flow.addTransition({ actionName: s.name, fromState: ENTRY, toState: s.name, actions: [] });
  return (flow.toLinks() as Said[]).filter((l) => l.source !== flow.flowUri || ['ad4m://hasState', 'ad4m://hasTransition'].includes(l.predicate)).map((l) => (['ad4m://fromState', 'ad4m://toState'].includes(l.predicate) ? { ...l, target: real.get(l.target) ?? l.target } : l));
}

/** `share`: others can be invited, so it is published as a neighbourhood. When that fails the space is there and is mine alone. */
export async function makeSpace(rpc: Rpc, { shapes, links }: Dna, name: string, share: boolean): Promise<void> {
  const { uuid } = (await rpc.call(MAKE.space, { name })) as { uuid: string };
  await rpc.call(MAKE.shapes, { uuid, shapes });
  if (links.length) await rpc.call(MAKE.links, { uuid, links });
  if (!share) return;
  let url: string;
  try {
    const address = await linkLanguage(rpc, name);
    url = (await rpc.call(MAKE.share, { perspectiveUuid: uuid, linkLanguage: address, meta: { links: [] } })) as string;
  } catch (e) {
    throw new Error(`“${name}” is there, and it is only yours: it could not be shared (${(e as Error).message})`);
  }
  await sayName(rpc, uuid, url, name, true);
  await dressNew(rpc, uuid, url, name);
}

/** The look that was chosen where the new place got its name. Its record is there by now. */
export async function dressNew(rpc: Rpc, uuid: string, url: string, name: string): Promise<void> {
  const chosen = dressWaiting();
  if (!chosen) return;
  try {
    const file = async (data: object): Promise<string | undefined> => {
      const files = ((await rpc.call(DNA.languages, {})) as { name: string; address: string }[]).find((l) => /file-?_?stor/i.test(l.name));
      return files && String(await rpc.call(DNA.file, { content: JSON.stringify(data), languageAddress: files.address }));
    };
    const wanted = (await targets(await chosen, file)).filter(([, target]) => target);
    if (!wanted.length) return;
    const asked = async (q: { predicate?: string; target?: string }) => ((await rpc.call(MAKE.asked, { uuid, ...q })) as { data: { source: string; predicate: string; target: string } }[]).map(({ data }) => ({ ...data, target: data.predicate === SPACE.url ? String(Literal.fromUrl(data.target).get()) : data.target }));
    const record = await recordOf(asked, url);
    if (record) await rpc.call(MAKE.links, { uuid, links: wanted.map(([predicate, target]) => ({ source: record, predicate, target })) });
  } catch (e) {
    throw new Error(`“${name}” is shared, and its look could not be kept (${(e as Error).message})`);
  }
}

/**
 * The name on this node is mine. Who joins finds it in the space itself: its record there, in the form We gives it. A space made with
 * We has that record already, and only lacks the address by which it is known to be the right one. `fresh`: it was just made, and has none.
 */
export async function sayName(rpc: Rpc, uuid: string, url: string, name: string, fresh = false): Promise<void> {
  const said = (source: string, predicate: string, word: string) => ({ source, predicate, target: Literal.from(word).toUrl() });
  try {
    const had = fresh ? undefined : ((await rpc.call(MAKE.asked, { uuid, predicate: SPACE.type, target: SPACE.is })) as { data: { source: string } }[])[0]?.data.source;
    const id = had ?? `ad4m://obj/${crypto.randomUUID()}`;
    // What it looks like is worked out from the uuid in it, by everybody.
    const looks = had ? ((await rpc.call(MAKE.asked, { uuid, source: had, predicate: SPACE.uuid })) as unknown[] | undefined)?.length : 0;
    await rpc.call(MAKE.links, { uuid, links: [...(had ? (looks ? [] : [said(id, SPACE.uuid, uuid)]) : [{ source: id, predicate: SPACE.type, target: SPACE.is }, said(id, SPACE.name, name), said(id, SPACE.uuid, uuid)]), said(id, SPACE.url, url.replace(SCHEME, ''))] });
  } catch (e) {
    throw new Error(`“${name}” is shared, and others do not see its name (${(e as Error).message})`);
  }
}
