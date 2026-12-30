/** Stage (a): frames mounted by hand, to measure the plane before the interpreter exists. */
import { createSignal, For, onCleanup } from 'solid-js';
import { render } from 'solid-js/web';

import { Column, Grid, Row } from '../components/libraries/we';
import { Forest, type GraphLink, type GraphRecord } from '../map/graph';
import { ring } from '../map/pack';
import type { Content, World } from './plane';

/** A page of real We components: 48 cards, each with an avatar, badges, buttons and text. */
function Board(props: { live: () => boolean; title: string }) {
  const [tick, setTick] = createSignal(0);
  const t = setInterval(() => props.live() && setTick((n) => n + 1), 250);
  onCleanup(() => clearInterval(t));
  return (
    <Column width="100%" bg="page" p="500" gap="400">
      <Row ay="center" gap="300">
        <we-icon name="kanban" size="lg" color="accent-text" />
        <we-text variant="heading-lg">{props.title}</we-text>
        <we-badge tone="success">{`${tick()} updates`}</we-badge>
        <we-input placeholder="Search" width="220px" />
        <we-button variant="solid">New card</we-button>
      </Row>
      <Grid minChildWidth="230px" gap="300" width="100%">
        <For each={Array.from({ length: 48 }, (_, i) => i)}>
          {(i) => (
            <Column bg="surface" r="surface" border="1px solid border" p="300" gap="200">
              <Row ay="center" gap="200">
                <we-avatar size="sm" hash={`did:${i}`} initials={`P ${i}`} />
                <Column>
                  <we-text fontWeight="semibold">{`Card number ${i}`}</we-text>
                  <we-text variant="footnote" color="text-muted">yesterday</we-text>
                </Column>
              </Row>
              <we-text>Bring the ladder back before Saturday, and ask Kofi about the second key.</we-text>
              <Row gap="200" ay="center">
                <we-badge size="sm" tone={i % 3 ? 'neutral' : 'warning'}>{`${(tick() + i) % 60} s`}</we-badge>
                <we-button size="sm" variant="soft">Open</we-button>
                <we-button size="sm" variant="ghost"><we-icon name="heart" /></we-button>
              </Row>
            </Column>
          )}
        </For>
      </Grid>
    </Column>
  );
}

/** The same records every time: `count` of them in trees, and some lines across. */
export function treeData(count: number): { records: GraphRecord[]; links: GraphLink[] } {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const kinds = ['DiscussionTopic', 'Position', 'ActionItem', 'Question'];
  const records: GraphRecord[] = [];
  const links: GraphLink[] = [];
  const depth: number[] = [];
  for (let i = 0; i < count; i++) {
    const parent = i < 6 ? -1 : i < 40 ? Math.floor(rnd() * 6) : 6 + Math.floor(rnd() * (Math.min(i, 130) - 6));
    depth[i] = parent < 0 ? 0 : depth[parent] + 1;
    const createdAt = `2026-11-${String(1 + (i % 28)).padStart(2, '0')}`;
    records.push({ id: `r${i}`, title: `Record number ${i}`, kind: kinds[Math.min(3, depth[i])], owner: `did:${i % 6}`, createdAt });
    if (parent >= 0) links.push({ id: `l${i}`, source: `r${parent}`, target: `r${i}`, createdAt });
    if (i > 60 && i % 17 === 0) links.push({ id: `x${i}`, source: `r${10 + (i % 30)}`, target: `r${i}`, createdAt: '2026-12-01' });
  }
  return { records, links };
}

export function handWorld(copies: number, nodes: number): World {
  const boards = Array.from({ length: copies }, (_, i) => `board${i}`);
  const ids = nodes ? ['canvas', ...boards] : boards;
  return {
    root: 'home',
    label: (id) => ({ name: id === 'home' ? 'Home' : id === 'canvas' ? 'Tree canvas' : `Board ${id.slice(5)}`, hue: (ids.indexOf(id) * 47 + 160) % 360 }),
    links: (id) => (id === 'home' ? ring(ids) : []),
    hasContent: (id) => id !== 'home',
    mount(id, el): Content {
      const [live, setLive] = createSignal(false);
      const data = treeData(nodes);
      const dispose = render(
        () => (id === 'canvas' ? <Forest {...data} whole={location.search.includes('whole')} /> : <Board live={live} title={`Board ${id.slice(5)}`} />),
        el,
      );
      return { setLive, dispose };
    },
  };
}
