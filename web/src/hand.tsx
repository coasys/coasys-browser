/** Stage (a): frames mounted by hand, to measure the plane before the interpreter exists. */
import { Column, Grid, Row } from '@we/components/solid';
import { createSignal, For, onCleanup } from 'solid-js';
import { render } from 'solid-js/web';

import { TreeCanvas, treeData } from './graph';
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
        () => (id === 'canvas' ? <TreeCanvas {...data} whole={location.search.includes('whole')} /> : <Board live={live} title={`Board ${id.slice(5)}`} />),
        el,
      );
      return { setLive, dispose };
    },
  };
}

/** Circles side by side: two rows that fit a wide screen, or a hexagon packing for many. */
export function ring(ids: string[]): { child: string; x: number; y: number; d: number }[] {
  const n = ids.length;
  if (n === 1) return [{ child: ids[0], x: 0, y: 0.04, d: 0.6 }];
  const rows = n <= 3 ? 1 : n <= 8 ? 2 : 3;
  const per = Math.ceil(n / rows);
  const d = Math.min(0.82 / per, 0.74 / rows, 0.38);
  return ids.map((child, i) => {
    const row = Math.floor(i / per);
    const inRow = Math.min(per, n - row * per);
    return { child, x: ((i % per) - (inRow - 1) / 2) * d * 1.06, y: (row - (rows - 1) / 2) * d * 1.06 + 0.04, d };
  });
}
