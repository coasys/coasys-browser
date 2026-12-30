/**
 * We's graph view, with its tree layout, over the data trees of a source.
 *
 * The graph view wants its own shape of nodes and edges. That is made here, next to it, from the trees
 * the source answers; nothing else on the page knows that shape.
 */
import { createMemo, createSignal, Match, onCleanup, Switch } from 'solid-js';

import { type GraphHostBindings, GraphView } from '../components/libraries/we';
import { engine, open, textOf, type Tree, watch } from '../engine/engine';
import { titleOf } from '../kinds/names';
import { useSource } from '../engine/renderer';
import { spanningForest } from './spanningForest';

export interface GraphRecord { id: string; title: string; kind: string; owner: string; createdAt: string }
export interface GraphLink { id: string; source: string; target: string; createdAt: string }

const LOOK: Record<string, { icon: string; hue: number }> = {
  DiscussionTopic: { icon: 'chats-circle', hue: 220 }, Position: { icon: 'hand', hue: 311 }, Question: { icon: 'question', hue: 50 }, ActionItem: { icon: 'list-checks', hue: 156 },
};
const look = (kind: string) => LOOK[kind] ?? { icon: 'cube', hue: 277 };

const host: GraphHostBindings = {
  query: async () => [],
  defaultDataset: () => null,
  models: () => [],
  nodeContent: {
    record: (props) => {
      const d = () => props.node.data as Record<string, string>;
      return (
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '6px', height: '100%' }}>
          <div style={{ display: 'flex', gap: '6px', 'align-items': 'center' }}>
            <we-icon name={look(d().kind).icon} size="sm" color="text-muted" />
            <we-text variant="footnote" color="text-muted">{d().kind}</we-text>
          </div>
          <we-text fontWeight="semibold">{props.node.label}</we-text>
          <div style={{ display: 'flex', 'margin-top': 'auto' }}>
            <we-avatar size="xs" hash={d().owner} />
          </div>
        </div>
      );
    },
  },
};

/** How long the trees took, for the measurement: opening and reading them, apart from the drawing. */
export const treeCost = { load: 0, change: 0, records: 0 };

const asRecord = (t: Tree): GraphRecord => ({ id: String(t[1]), title: titleOf(t), kind: textOf(t, 'OF') ?? '', owner: textOf(t, 'BY') ?? '', createdAt: textOf(t, 'AT') ?? '' });
const asLink = (t: Tree): GraphLink => ({ id: String(t[1]), source: textOf(t, 'source') ?? '', target: textOf(t, 'target') ?? '', createdAt: textOf(t, 'AT') ?? '' });

/** The records of some shapes and the links between them, kept up with the source. */
function useTrees(source: string, shapes: () => string[], link: () => string) {
  const records = new Map<string, GraphRecord>();
  const links = new Map<string, GraphLink>();
  const [seen, setSeen] = createSignal(0);
  let next = 0;
  const load = () => {
    const t0 = performance.now();
    records.clear();
    links.clear();
    for (const shape of shapes()) for (const t of open(source, shape)?.[3] ?? []) if (t[0] === 'RECORD') records.set(String(t[1]), asRecord(t));
    for (const t of open(source, link())?.[3] ?? []) if (t[0] === 'RECORD') links.set(String(t[1]), asLink(t));
    [next] = JSON.parse(engine.changes(source, Number.MAX_SAFE_INTEGER >>> 0)) as [number];
    treeCost.load = performance.now() - t0;
    treeCost.records = records.size + links.size;
    setSeen((n) => n + 1);
  };
  const change = () => {
    const t0 = performance.now();
    const [now, list] = JSON.parse(engine.changes(source, next)) as [number, [string, boolean][]];
    if (!list.length) return;
    next = now;
    if (list.some(([address]) => !address)) return load();
    let mine = false;
    for (const [address, gone] of list) {
      const t = gone ? null : open(source, address);
      const shape = t && textOf(t, 'OF');
      if (gone) mine = records.delete(address) || links.delete(address) || mine;
      else if (t && shape === link()) mine = Boolean(links.set(address, asLink(t)));
      else if (t && shapes().includes(shape ?? '')) mine = Boolean(records.set(address, asRecord(t)));
    }
    treeCost.change = performance.now() - t0;
    if (mine) setSeen((n) => n + 1);
  };
  load();
  onCleanup(watch(source, change));
  return createMemo(() => (seen(), { records: [...records.values()], links: [...links.values()] }));
}

/** `browser:TreeCanvas ( PROP shapes, PROP link )`, and what a We template's own graph view becomes here. */
export function TreeCanvas(props: { shapes?: string[]; link?: string; whole?: boolean }) {
  const data = useTrees(useSource(), () => props.shapes ?? Object.keys(LOOK), () => props.link ?? 'Relationship');
  return <Forest {...data()} whole={props.whole} />;
}

/**
 * A We template's own graph view. Only the canvas of the space itself has test data behind it, and it
 * is drawn as a tree, whichever arrangement the template asks for. One that brings its points and lines
 * itself is drawn as it is. Any other graph says that it is not here, so that no page shows data that is not its own.
 */
export function TemplateGraph(props: { seeds?: { source?: string; options?: { canvas?: string } }; height?: string }) {
  const isSpaceCanvas = () => props.seeds?.source === 'canvas' && props.seeds.options?.canvas === 'canvas-root';
  return (
    <Switch fallback={<div class="missing">{`This graph (${props.seeds?.source ?? 'no source'}) is not in the prototype`}</div>}>
      <Match when={isSpaceCanvas()}><TreeCanvas /></Match>
      <Match when={props.seeds?.source === 'static'}><GraphView width="100%" height={props.height ?? '100%'} seeds={props.seeds as never} layout={{ type: 'forest', options: {} }} behaviours={['select', 'pan-zoom']} host={host} /></Match>
    </Switch>
  );
}

export function Forest(props: { records: readonly GraphRecord[]; links: readonly GraphLink[]; whole?: boolean }) {
  const seeds = createMemo(() => {
    const forest = spanningForest(props.records, props.links);
    const spine = new Set(Object.entries(forest.children).flatMap(([p, cs]) => cs.map((c) => `${p}>${c}`)));
    return {
      source: 'static',
      options: {
        nodes: props.records.map((r) => ({ id: r.id, label: r.title, type: r.kind, data: { kind: r.kind, owner: r.owner, createdAt: r.createdAt } })),
        edges: props.links.map((l) => ({ source: l.source, target: l.target, type: spine.has(`${l.source}>${l.target}`) ? 'child' : 'also' })),
      },
    };
  });
  const card = { width: 190, height: 120 };
  // The layout grows down and is then turned to grow right, so it is given the card on its side.
  const turned = { width: card.height, height: card.width };
  return (
    <GraphView
      width="100%"
      height="100%"
      seeds={seeds()}
      layout={{ type: 'forest', options: { spine: { field: 'type', value: 'child' }, sortBy: 'createdAt', direction: 'right', align: 'start', card: turned, siblingGap: 14, levelGap: 70, treeGap: 40, ...(props.whole ? {} : { frame: 'start' }) } }}
      expansion={{ maxNodes: 2000 }}
      backdrop={{ pattern: 'dots', gap: 24 }}
      nodeStyle={[
        { style: { shape: 'card', content: 'record', ...card, fill: 'solid' } },
        ...Object.entries(LOOK).map(([type, l]) => ({ when: { type }, style: { color: `oklch(37% 0.075 ${l.hue})` } })),
      ]}
      edgeStyle={[
        { style: { sourceAnchor: 'e', targetAnchor: 'w', arrow: 'none', curve: 'smooth' } },
        { when: { type: 'also' }, style: { opacity: 0.3, dashed: true } },
      ]}
      behaviours={['select', 'pan-zoom']}
      host={host}
    />
  );
}
