/**
 * Our own parts, in the same way as those of anybody else. A new one is imported here, gets a line in `parts`, and its words in
 * `coasys.list.ts`: then every view can use it.
 */
import type { JSX } from 'solid-js';

import { DnaMap } from '../../dna/dna-board';
import { useView } from '../../engine/renderer';
import { TemplateGraph, TreeCanvas } from '../../map/graph';
import { borrow } from '../around';
import { plain } from '../plain';
import type { Library, SolidPart } from '../registry';
import { list } from './coasys.list';
import { Column } from './we';

type Component = SolidPart['component'];
/** A part that is somewhere else unless this is the view it lives in. */
const only = (name: string, sentence: string): Component => () => borrow(name, useView())?.() ?? plain(sentence);
/** The page is the whole other side, and takes the line at the bottom of the window into itself. */
const Dna: Component = () => (useView() === 'dna' ? <DnaMap /> : plain('What a place is made of. It is on the other side of a place: press DNA in the bar.'));

const parts: Record<string, Component> = {
  TreeCanvas, DnaMap: Dna,
  CallMedia: only('CallMedia', 'The people in a call. They are here while there is a call, in its window.'),
  CallConnection: only('CallConnection', 'How a call is carried. It is here while there is a call, in its window.'),
};
/** What the engine itself asks for by these names, and no view: the root of a view, its ground, a lane of panels, a part of a WE module. */
const inside: Record<string, Component> = {
  root: (props: { children?: JSX.Element }) => <>{props.children}</>,
  SURFACE: (props: { children?: JSX.Element; styles?: JSX.CSSProperties }) => <div style={{ width: '100%', height: '100%', ...props.styles }}>{props.children}</div>,
  Lane: Column,
  Part: (props: { part: string }) => <div class="missing">{`${props.part}: a part of a We module, not in the prototype`}</div>,
};
/** WE's `GraphView` for a view: a template's own graph, with what there is of its data. */
export const graph: Component = TemplateGraph;

export const coasys: Library = {
  address: 'builtin:coasys',
  name: 'Coasys',
  list: () => list,
  get(name) {
    if (Object.hasOwn(inside, name)) return { kind: 'solid', component: inside[name]! };
    const said = list.find((d) => d.name === name);
    if (!said || !Object.hasOwn(parts, name)) return undefined;
    const own = new Set(said.properties.map((p) => p.name));
    return { kind: 'solid', component: parts[name]!, takes: (p) => own.has(p), ...(said.trusted ? { trusted: true as const, why: said.why } : {}) };
  },
};
