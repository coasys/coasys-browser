/** We's graph view as a frame: the forest (tree) layout over a few hundred test records. */
import '@we/graph-solid/styles';

import { GraphView, type GraphHostBindings } from '@we/graph-solid';
import { spanningForest } from '@we/schema-shared';

export interface TreeRecord {
  id: string;
  title: string;
  kind: 'goal' | 'project' | 'task' | 'note';
  state?: string;
  owner: string;
  createdAt: string;
}
export interface TreeLink { id: string; source: string; target: string; createdAt: string }

const KIND = {
  goal: { icon: 'target', hue: 'var(--we-color-warning-500, #d9a441)' },
  project: { icon: 'folder', hue: 'var(--we-color-primary-500, #5aa9e6)' },
  task: { icon: 'check-square', hue: 'var(--we-color-success-500, #4cc38a)' },
  note: { icon: 'note', hue: 'var(--we-color-neutral-500, #8a8fa3)' },
} as const;

/** The same test data every time: `count` records in trees, and some lines across them. */
export function treeData(count: number): { records: TreeRecord[]; links: TreeLink[] } {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const words = ['Shared', 'calendar', 'kitchen', 'garden', 'budget', 'welcome', 'archive', 'workshop', 'roof', 'signal', 'library', 'spring', 'map', 'story', 'tools', 'harvest'];
  const owners = ['Maya', 'Joe', 'Priya', 'Kofi', 'Lena', 'Tomás'];
  const kinds = ['goal', 'project', 'task', 'note'] as const;
  const records: TreeRecord[] = [];
  const links: TreeLink[] = [];
  const depth: number[] = [];
  for (let i = 0; i < count; i++) {
    const parent = i < 6 ? -1 : i < 40 ? Math.floor(rnd() * 6) : 6 + Math.floor(rnd() * (Math.min(i, 130) - 6));
    depth[i] = parent < 0 ? 0 : depth[parent] + 1;
    const kind = kinds[Math.min(3, depth[i])];
    const title = `${words[Math.floor(rnd() * 16)]} ${words[Math.floor(rnd() * 16)]} ${i}`;
    const day = String(1 + (i % 28)).padStart(2, '0');
    records.push({ id: `r${i}`, title: title[0].toUpperCase() + title.slice(1), kind, state: kind === 'task' ? ['todo', 'doing', 'done'][i % 3] : undefined, owner: owners[i % 6], createdAt: `2026-11-${day}` });
    if (parent >= 0) links.push({ id: `l${i}`, source: `r${parent}`, target: `r${i}`, createdAt: `2026-11-${day}` });
    if (i > 60 && i % 17 === 0) links.push({ id: `x${i}`, source: `r${10 + (i % 30)}`, target: `r${i}`, createdAt: '2026-12-01' });
  }
  return { records, links };
}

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
            <we-icon name={KIND[d().kind as TreeRecord['kind']].icon} size="sm" color="text-muted" />
            <we-text variant="footnote" color="text-muted">{d().kind}</we-text>
          </div>
          <we-text fontWeight="semibold">{props.node.label}</we-text>
          <div style={{ display: 'flex', gap: '6px', 'align-items': 'center', 'margin-top': 'auto' }}>
            <we-avatar size="xs" initials={d().owner} hash={d().owner} />
            {d().state ? <we-badge size="xs" tone={d().state === 'done' ? 'success' : 'neutral'}>{d().state}</we-badge> : null}
          </div>
        </div>
      );
    },
  },
};

export function TreeCanvas(props: { records: readonly TreeRecord[]; links: readonly TreeLink[]; whole?: boolean }) {
  const seeds = () => {
    const forest = spanningForest(props.records, props.links);
    const spine = new Set(Object.entries(forest.children).flatMap(([p, cs]) => cs.map((c) => `${p}>${c}`)));
    return {
      source: 'static',
      options: {
        nodes: props.records.map((r) => ({ id: r.id, label: r.title, type: r.kind, data: { kind: r.kind, state: r.state ?? null, owner: r.owner, createdAt: r.createdAt } })),
        edges: props.links.map((l) => ({ source: l.source, target: l.target, type: spine.has(`${l.source}>${l.target}`) ? 'child' : 'also' })),
      },
    };
  };
  return (
    <GraphView
      width="100%"
      height="100%"
      seeds={seeds()}
      layout={{ type: 'forest', options: { spine: { field: 'type', value: 'child' }, sortBy: 'createdAt', direction: 'right', align: 'start', card: { width: 180, height: 135 }, ...(props.whole ? {} : { frame: 'start' }) } }}
      expansion={{ maxNodes: 1000 }}
      backdrop={{ pattern: 'dots', gap: 24 }}
      nodeStyle={[
        { style: { shape: 'card', content: 'record', width: 180, height: 135, fill: 'surface' } },
        ...Object.entries(KIND).map(([kind, k]) => ({ when: { type: kind }, style: { color: k.hue } })),
      ]}
      edgeStyle={[
        { style: { sourceAnchor: 'e', targetAnchor: 'w', arrow: 'target' } },
        { when: { type: 'also' }, style: { opacity: 0.25, dashed: true, arrow: 'none' } },
      ]}
      behaviours={['select', 'pan-zoom']}
      host={host}
    />
  );
}
