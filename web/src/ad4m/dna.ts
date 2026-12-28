/**
 * A new space that is not empty: the shapes and flows a tree says (`trees/data`, or any other in that form), written into a
 * perspective as AD4M holds them. Its records are left where they are: they are test data. What AD4M has no place for
 * (the purpose of a space, colours, how things stand, a field that is written once and not changed) is not carried, as `scripts/world-places.mjs` lists.
 */
import { Literal, SHACLFlow, SHACLShape } from '@coasys/ad4m';

import { MAKE } from '../node/description';
import type { Rpc } from '../node/rpc';
import { part, textOf, type Tree } from '../tree';
import coasys from './coasys.json';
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
/** Shapes that are not one of our trees: those of the Coasys app, as We makes them (`scripts/coasys-shapes.mjs`). */
export const READY: Record<string, Dna> = { coasys: { shapes: coasys.shapes, links: [] } };

/** We's message, `we://TextBlock`, as We itself writes it, so a line started here is one We can read. */
export const MESSAGE_CLASS = 'we://TextBlock';
export function messageShape(): object {
  const shape = (READY.coasys.shapes as { target_class?: string }[]).find((s) => s.target_class === MESSAGE_CLASS);
  if (!shape) throw new Error('We has no message shape');
  return shape;
}

export function dnaOf(tree: Tree): Dna {
  const ns = `${tree[1]}://`;
  const dna = part(tree, 'DNA');
  const shapes = all(dna, 'SHAPE').map((s) => {
    const cls = ns + textOf(s, 'NAME');
    const flag = { source: 'this', predicate: `${ns}type`, target: cls };
    return {
      target_class: cls, interpretation_hint: textOf(s, 'WHAT_FOR'), parent_shapes: all(s, 'IS').map((i) => String(i[1])),
      properties: [{ path: `${ns}type`, name: 'type', has_value: cls, min_count: 1, max_count: 1 }, ...s[3].filter((p) => ['PROPERTY', 'RELATION'].includes(p[0])).map((p) => {
        const [name, many] = [textOf(p, 'NAME')!, Boolean(part(p, 'MANY'))];
        const path = textOf(p, 'ANCHOR') ?? `${cls}.${name}`;
        const base = { path, name, interpretation_hint: textOf(p, 'WHAT_FOR'), ...(part(p, 'REQUIRED') ? { min_count: 1 } : {}), ...(many ? {} : { max_count: 1 }) };
        const shape = textOf(p, 'SHAPE');
        if (p[0] === 'RELATION') return { ...base, node_kind: 'IRI', relation_kind: many ? 'hasMany' : 'hasOne', ...(shape ? { target_class_name: shape } : {}), adder: link('addLink', path), remover: link('removeLink', path) };
        return { ...base, datatype: `${XSD}${TYPES[textOf(p, 'TYPE') ?? ''] ?? 'string'}`, writable: true, setter: link('setSingleTarget', path) };
      })],
      constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }],
    } as unknown as Json;
  });
  const links = all(dna, 'FLOW').flatMap((f) => {
    const name = textOf(f, 'NAME')!;
    const flow = new SHACLFlow(name, ns);
    flow.interpretationHint = textOf(f, 'WHAT_FOR');
    flow.inputTypes = all(f, 'FOR').map((k) => ns + String(k[1]));
    const steps = all(f, 'TRANSITION');
    all(f, 'STATE').forEach((s, i, list) => {
      const state = textOf(s, 'NAME')!;
      const needs = Math.max(1, ...steps.filter((t) => textOf(t, 'TO') === state).map((t) => Number(textOf(t, 'NEEDS') ?? 1)));
      flow.addState({ name: state, value: i / (list.length - 1), interpretationHint: textOf(s, 'WHAT_FOR'), ...(needs > 1 ? { consensusRule: { n: needs } } : {}) });
    });
    for (const t of steps) flow.addTransition({ actionName: textOf(t, 'NAME')!, fromState: textOf(t, 'FROM')!, toState: textOf(t, 'TO')!, actions: [] });
    const at = Literal.from(name).toUrl();
    return [...flow.toLinks(), { source: 'ad4m://self', predicate: 'ad4m://has_flow', target: at }, { source: at, predicate: 'ad4m://flow_uri', target: flow.flowUri }];
  });
  const shared = tree[0] === 'NEIGHBOURHOOD' ? [placement()] : [];
  return { shapes: [...shapes, ...shared].map((s) => SHACLShape.fromJSON(s).toJSON()), links };
}

/**
 * What a way to share is filled with, by the names it declares: one calls its room `UID`, another `uid`. The server of
 * one that has a server is its own default. One that declares nothing gets what such ones always got.
 */
function fills(name: string, declared?: string[] | null): Record<string, string> {
  const room = crypto.randomUUID().replaceAll('-', '');
  const all: Record<string, string> = { uid: room, UID: room, name };
  return declared?.length ? Object.fromEntries(declared.filter((p) => p in all).map((p) => [p, all[p]])) : { uid: room, name };
}

/** `share`: others can be invited, so it is published as a neighbourhood. When that fails the space is there and is mine alone. */
export async function makeSpace(rpc: Rpc, { shapes, links }: Dna, name: string, share: boolean): Promise<void> {
  const { uuid } = (await rpc.call(MAKE.space, { name })) as { uuid: string };
  await rpc.call(MAKE.shapes, { uuid, shapes });
  if (links.length) await rpc.call(MAKE.links, { uuid, links });
  if (!share) return;
  let url: string;
  try {
    const [template] = (await rpc.call(MAKE.templates)) as { address: string; possibleTemplateParams?: string[] | null }[];
    if (!template) throw new Error('this node knows no way to share a space');
    const { address } = (await rpc.call(MAKE.language, { sourceLanguageHash: template.address, templateData: JSON.stringify(fills(name, template.possibleTemplateParams)) })) as { address: string };
    url = (await rpc.call(MAKE.share, { perspectiveUuid: uuid, linkLanguage: address, meta: { links: [] } })) as string;
  } catch (e) {
    throw new Error(`“${name}” is there, and it is only yours: it could not be shared (${(e as Error).message})`);
  }
  await sayName(rpc, uuid, url, name, true);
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
