// from coasys/we, packages/graph-system/layouts/src/layouts.test.ts, commit 0e712f95e42fa90fca82027ca8384b94241f9deb, MIT
import assert from 'node:assert/strict';
import { test } from 'node:test';

const describe = (_name: string, fn: () => void) => fn();

import { treeLayout } from '../src/map/treeLayout.ts';

const eq = (actual: unknown, expected: unknown): void => {
  const norm = (v: unknown): unknown => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v;
  assert.deepEqual(norm(actual), norm(expected));
};
const match = (actual: object | undefined, expected: object): void => {
  assert.ok(actual);
  for (const [k, v] of Object.entries(expected)) assert.deepEqual((actual as Record<string, unknown>)[k], v);
};


function node(id: string) {
  return { id, kind: 'entity', type: 'Thing', label: id };
}
function edge(source: string, target: string) {
  return { id: `${source}->${target}`, source, target, type: 'rel' };
}
const viewport = { width: 800, height: 600 };
function input(nodes: ReturnType<typeof node>[], edges: ReturnType<typeof edge>[] = [], rest: Record<string, unknown> = {}) {
  return { nodes, edges, viewport, ...rest };
}
describe('tree layout', () => {
  test('pins a line to the faces only when it runs forward, so none loops round behind a node', () => {
    // a reaches b and c at once, so b and c share a rank and b→c runs within it; c→a runs back.
    const result = treeLayout({ direction: 'right', ports: 'spread' }).init(
      input([node('a'), node('b'), node('c')], [edge('a', 'b'), edge('a', 'c'), edge('b', 'c'), edge('c', 'a')]),
    );
    const route = (id: string) => result.routes?.get(id);
    match(route('a->b'), { source: 'e', target: 'w' });
    // Within a rank: left to the engine, which joins the faces the two turn to each other.
    assert.equal(route('b->c'), undefined);
    // Back to an earlier rank: an arc over the top.
    eq(route('c->a'), { source: 'n', target: 'n' });
  });

  test('puts each node on the level its shortest path reaches', () => {
    const result = treeLayout({ levelGap: 100 }).init(
      input([node('root'), node('a'), node('b')], [edge('root', 'a'), edge('a', 'b')]),
    );

    const y = (id: string) => result.positions.get(id)!.y;
    assert.equal(y('root'), 0);
    assert.equal(y('a'), 100);
    assert.equal(y('b'), 200);
  });

  test('uses the shallower level for a node reachable two ways', () => {
    // Breadth-first, so traversal order cannot decide the drawing.
    const result = treeLayout({ levelGap: 100 }).init(
      input(
        [node('root'), node('mid'), node('leaf')],
        [edge('root', 'mid'), edge('mid', 'leaf'), edge('root', 'leaf')],
      ),
    );
    assert.equal(result.positions.get('leaf')!.y, 100);
  });

  test('still places a node unreachable from any root', () => {
    const result = treeLayout().init(input([node('a'), node('orphan')], []));
    assert.equal(result.positions.size, 2);
  });

  test('lays out rightward when asked', () => {
    const result = treeLayout({ direction: 'right', levelGap: 50 }).init(
      input([node('root'), node('a')], [edge('root', 'a')]),
    );
    assert.equal(result.positions.get('a')!.x, 50);
    assert.equal(result.positions.get('root')!.x, 0);
  });
});

