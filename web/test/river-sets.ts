/** The sets the river is tried on, as a perspective holds them: written to links by our own code, and read back by AD4M's. */
import { readFileSync } from 'node:fs';
import { SHACLFlow } from '@coasys/ad4m';
import { bundleDna } from '../src/ad4m/dna';
import { ofBundle } from '../src/dna/dna';
import { readNote } from '../src/ad4m/kinds';
import type { Dna, Flow, Kind } from '../src/river/river';
import { part, textOf, type Tree } from '../src/engine/tree';
import { tree } from './text';

const read = (path: string) => readFileSync(`${process.cwd()}/${path}`, 'utf8');
const all = (t: Tree | undefined, w: string): Tree[] => t?.[3].filter((c) => c[0] === w) ?? [];
/** By an address or a name: our sets write the one, AD4M compares the other. */
const last = (s: string) => s.split(/[/:]/).at(-1)!;
const spare = (i: number) => (i * 137.5 + 25) % 360;
export interface Set { key: string; name: string; dna: Dna }
export type Way = 'today' | 'author';

type Json = { target_class: string; node_shape_uri?: string; properties: { name: string; relation_kind?: string; target_class_name?: string }[] };
type Said = { source: string; predicate: string; target: string };
function ofLinks(shapes: Json[], links: Said[]): Dna {
  const notes = new Map(links.flatMap((l) => { try { const n = readNote(l.target) as { label?: string; colour?: number } | undefined; return n && (n.label || n.colour !== undefined) ? [[l.source, n] as const] : []; } catch { return []; } }));
  const kinds: Kind[] = shapes.map((s, i) => {
    const note = notes.get(s.node_shape_uri ?? '');
    return { name: last(s.target_class), label: note?.label ?? last(s.target_class), hue: note?.colour ?? spare(i), relations: s.properties.filter((p) => p.relation_kind).map((p) => ({ name: p.name, ...(p.target_class_name ? { to: last(p.target_class_name) } : {}), many: p.relation_kind === 'hasMany' })) };
  });
  const uris = [...new Set(links.filter((l) => l.predicate === 'ad4m://flow_uri').map((l) => l.target))];
  const flows = uris.map((u) => SHACLFlow.fromLinks(links as never, u)).map((f): Flow => ({
    name: f.name, of: last(f.inputTypes[0]!), whatFor: f.interpretationHint, states: f.states.map((s) => s.name),
    steps: f.transitions.map((t) => ({ name: t.actionName, from: t.fromState, to: t.toState, needs: (f.states.find((s) => s.name === t.toState)?.consensusRule ?? f.consensusRule)?.n ?? 1 })),
    ...(f.outputTypes.length ? { gives: f.outputTypes.map(last) } : {}),
  }));
  return { kinds, flows };
}
/** `more`: these flows and not its own. */
const ofBundleTree = (b: Tree, more?: Tree[]): Dna => { const { shapes, links } = bundleDna(ofBundle(b, 'SHAPE'), more ?? ofBundle(b, 'FLOW'), () => undefined); return ofLinks(shapes as Json[], links as Said[]); };

interface We { recordTypes?: { name: string; manifest: { entities: Record<string, { relations?: Record<string, { target?: string; cardinality?: string }> }> } }[]; workflows?: { name: string; entities: string[]; hint?: string; states: { name: string }[]; transitions: { name: string; from: string; to: string }[] }[] }
/** A bundle of WE has no colours. */
const ofWe = (w: We): Dna => ({
  kinds: (w.recordTypes ?? []).map((k, i) => ({ name: k.name, label: k.name.replace(/(?<=[a-z])(?=[A-Z])/g, ' ').toLowerCase(), hue: spare(i), relations: Object.entries(k.manifest.entities[k.name]?.relations ?? {}).map(([name, r]) => ({ name, ...(r.target ? { to: r.target } : {}), many: r.cardinality === 'many' })) })),
  flows: (w.workflows ?? []).map((f) => ({ name: f.name, of: f.entities[0]!, whatFor: f.hint, states: f.states.map((s) => s.name), steps: f.transitions.map((t) => ({ ...t, needs: 1 })) })),
});

const OURS = ['tasks', 'decisions', 'lending', 'affairs', 'topics', 'library', 'talk', 'events', 'lines', 'notes'];
const WE = ['coasys', 'project-management', 'field-guide', 'tool-library'];
const said = (way: Way): Tree | undefined => (way === 'today' ? undefined : tree(read(`web/test/river/${way}.tree`)));
function tell(dna: Dna, facts: Tree | undefined): Dna {
  return { ...dna, flows: dna.flows.map((f) => {
    const t = all(facts, 'FLOW').find((x) => textOf(x, 'NAME') === f.name);
    const gives = all(t, 'GIVES').filter((g) => !part(g, 'STRUCK')).map((g) => String(g[1]));
    const [many, says] = [t && textOf(t, 'MANY'), t && textOf(t, 'SAYS')];
    return { ...f, ...(gives.length ? { gives } : {}), ...(many ? { many: many as Flow['many'] } : {}), ...(says ? { says } : {}) };
  }) };
}
export function sets(way: Way): Set[] {
  const bundles = new Map(OURS.map((k) => [k, tree(read(`trees/bundles/${k}.tree`))]));
  const made = all(tree(read('web/test/river/made.tree')), 'BUNDLE');
  const flows = made.find((b) => part(b, 'ON'))!;
  const whole = ofBundleTree(bundles.get('affairs')!, ofBundle(flows, 'FLOW'));
  const list: Set[] = [
    { key: 'affairs-flows', name: textOf(flows, 'NAME')!, dna: whole },
    ...[...bundles].map(([key, b]) => ({ key, name: textOf(b, 'NAME')!, dna: ofBundleTree(b) })),
    ...WE.map((k) => ({ k, w: JSON.parse(read(`.we/bundles/${k}.bundle.json`)) as We & { name: string } })).map(({ k, w }) => ({ key: `we-${k}`, name: `WE: ${w.name}`, dna: ofWe(w) })),
    ...made.filter((b) => b !== flows).map((b) => ({ key: String(b[1]), name: textOf(b, 'NAME')!, dna: ofBundleTree(b) })),
  ];
  const facts = said(way);
  const of = (key: string) => all(facts, 'BUNDLE').find((b) => b[1] === key);
  const each = list.map((s) => ({ ...s, dna: tell(s.dna, of(s.key)) }));
  // All in one space. An author has said what they know of their own set.
  const ours = (from: Set[]) => ['affairs-flows', ...OURS.filter((k) => k !== 'affairs')].map((k) => from.find((s) => s.key === k)!.dna);
  const joined = (l: Dna[]): Dna => ({ kinds: l.flatMap((d) => d.kinds), flows: l.flatMap((d) => d.flows) });
  each.splice(1, 0, { key: 'together', name: 'All ten sets in one space', dna: of('together') ? tell(joined(ours(list)), of('together')) : joined(ours(each)) });
  return each;
}
