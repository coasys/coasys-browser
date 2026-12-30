/**
 * WE's parts: its small elements, its larger components, its block editor and its graph view, with their styles. The only file of the
 * page that imports them (`scripts/check-names.mjs`). A view gets them by name out of the registry; code of ours that draws with them
 * imports them from here. What each is and who may use it stands in `we.list.ts`.
 *
 * Loaded when the first of them is drawn, and not before: the block editor, the graph view, and the inside of the code editor (WE does that).
 */
import '@we/components/styles';
import '@we/block-solid/styles';
import '@we/graph-solid/styles';
import '@we/primitives';

import {
  AgentSteps, AudioVisualiser, AvatarStack, Calendar, Canvas, CaptureBar, CapturePad, Card, CodeEditor, CollapsedContent, Column, Combobox, CountMark, Deck,
  DropdownMenu, EditableImage, FlipCard, Grid, ImageCrop, ImageLightbox, RecordForm, Row, Search, Select, SignalControl, ToastContainer,
} from '@we/components/solid';
import { createComponent, type JSX, lazy } from 'solid-js';

import { cleanBlocks } from '../../engine/blocks';
import { plain } from '../plain';
import type { Library, SolidPart } from '../registry';
import { all, HOLDS, list, shared, takes, TRUSTED } from './we.list';

export { Column, Grid, Row };
export { setIconResolver } from '@we/primitives';
/** Which of several connections make one tree: the rule WE's graph view is drawn by. */
export { spanningForest } from '@we/schema-shared';
export type { GraphHostBindings } from '@we/graph-solid';
/** The elements as words of JSX: `<we-button>` in our own code is checked by this. */
import type {} from '@we/primitives/solid/types';

type Component = (props: any) => JSX.Element;
const BlockComposer = lazy(() => import('@we/block-solid').then((m) => ({ default: m.BlockComposer as Component })));
const BlockRenderer = lazy(() => import('@we/block-solid').then((m) => ({ default: m.BlockRenderer as Component })));
/** WE's own graph view. A view gets it through `map/graph.tsx`, which knows what data there is. */
export const GraphView = lazy(() => import('@we/graph-solid').then((m) => ({ default: m.GraphView })));

/** WE leaves it to the program around it to draw the form. */
const Form: Component = (props) => createComponent(RecordForm, props) ?? plain('A form for one thing. This browser draws its own, and has none for a view yet.');

const components: Record<string, Component> = {
  AgentSteps, AudioVisualiser, AvatarStack, BlockComposer, BlockRenderer, Calendar, Canvas, CaptureBar, CapturePad, Card, CodeEditor, CollapsedContent, Column, Combobox, CountMark, Deck,
  DropdownMenu, EditableImage, FlipCard, Grid, ImageCrop, ImageLightbox, RecordForm: Form, Row, Search, Select, SignalControl, ToastContainer,
};
/** What somebody wrote with the editor is read before the editor gets it. */
const READS: Record<string, SolidPart['reads']> = {
  BlockComposer: { editorState: (v) => cleanBlocks(v, false) },
  BlockRenderer: { editorState: (v) => cleanBlocks(v, true) },
};
/**
 * These two fill themselves with points by how large they are on the screen, and their work grows with the square of that. On a map one
 * goes into, a level further out is hundreds of times as large as the window: the page stood still. So they are told how large they are
 * laid out, and no more than a large window.
 */
const FIELDS = ['field', 'network-field'];
const [WIDEST, HIGHEST] = [2600, 1600];
const measured = (el: HTMLElement): void => {
  el.getBoundingClientRect = () => { const { x, y } = Element.prototype.getBoundingClientRect.call(el); return new DOMRect(x, y, Math.min(el.offsetWidth, WIDEST), Math.min(el.offsetHeight, HIGHEST)); };
};
const common = (name: string) => ({ takes: takes(name), ...(all[name]?.events ? { events: all[name].events } : {}), ...(TRUSTED[name] ? { trusted: true as const, why: TRUSTED[name] } : {}) });
/** Elements WE has and we do not describe are not here: nobody looked at them. */
export const we: Library = {
  address: 'builtin:we',
  name: 'WE',
  shared,
  list: () => list,
  get(name) {
    if (Object.hasOwn(components, name)) return { kind: 'solid', component: components[name]!, ...(all[name]?.slots ? { slots: all[name].slots } : {}), ...(READS[name] ? { reads: READS[name] } : {}), ...common(name) };
    if (!Object.hasOwn(all, name) || all[name]!.kind !== 'element') return undefined;
    return { kind: 'element', tag: `we-${name}`, ...(FIELDS.includes(name) ? { made: measured } : {}), ...(HOLDS.includes(name) ? { holds: true as const } : {}), ...common(name) };
  },
};
