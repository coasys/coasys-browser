import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrange, type Item, over, readArrange, type Spot } from '../src/arrange';
import type { Link } from '../src/plane';
import { tree } from './text';

/** So many things, some belonging to others. */
const things = (n: number, from = 0): Item[] => Array.from({ length: n }, (_, i) => ({ id: `t${from + i}`, by: (from + i) % 4 ? `t${Math.floor((from + i) / 4) * 4}` : undefined }));
const places = (l: Link[]) => new Map(l.map((x): [string, Spot] => [x.child, [x.x, x.y]]));
const clashes = (l: Link[]) => l.flatMap((a, i) => l.slice(i + 1).filter((b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) < ((a.d + b.d) / 2) * 0.9 - 1e-9).map((b) => `${a.child} ${b.child}`));

for (const mode of ['grow', 'tree', 'circles', 'free'] as const) {
  test(`${mode}: one of 60 is moved, 20 come from somebody else`, () => {
    const one = arrange(things(60), { mode, seed: 'level' });
    assert.deepEqual([one.folded, clashes(one.links)], [[], []]);
    const pins = new Map<string, Spot>([['t7', [0.31, 0.2]]]);
    const two = arrange(things(60), { mode, seed: 'level', pins, was: places(one.links) });
    const three = arrange(things(80), { mode, seed: 'level', pins, was: places(two.links) });
    assert.deepEqual(places(three.links).get('t7'), [0.31, 0.2], 'what was moved stands where it was put');
    assert.deepEqual([three.links.length, three.folded, clashes(three.links)], [80, [], []]);
    const before = places(two.links);
    const far = three.links.filter((l) => before.has(l.child)).map((l) => Math.hypot(l.x - before.get(l.child)![0], l.y - before.get(l.child)![1]));
    assert.ok(Math.max(...far) < three.d, `the others moved less than a card: ${Math.max(...far)} of ${three.d}`);
    assert.ok(three.links.every((l) => Math.hypot(l.x, l.y) < 0.5));
  });
  test(`${mode}: the same start gives the same picture`, () => {
    const again = () => arrange(things(45), { mode, seed: 'same' }).links;
    assert.deepEqual(again(), again());
  });
}

test('something new stands beside what it belongs to', () => {
  const one = arrange(things(12), { mode: 'grow', seed: 'x' });
  const was = places(one.links);
  const two = arrange([...things(12), { id: 'new', by: 't8' }], { mode: 'grow', seed: 'x', was });
  const [n, p] = ['new', 't8'].map((id) => two.links.find((l) => l.child === id)!);
  const others = two.links.filter((l) => l.child !== 'new').sort((a, b) => Math.hypot(a.x - n.x, a.y - n.y) - Math.hypot(b.x - n.x, b.y - n.y)).slice(0, 4).map((l) => l.child);
  assert.ok(Math.hypot(n.x - p.x, n.y - p.y) < 3 * two.d && others.length === 4, `${Math.hypot(n.x - p.x, n.y - p.y) / two.d} cards away`);
});

test('600 at once fit, and how long that takes', () => {
  for (const mode of ['grow', 'tree', 'circles'] as const) {
    const t0 = performance.now();
    const all = arrange(things(600), { mode, seed: 'big' });
    const t1 = performance.now();
    arrange(things(620), { mode, seed: 'big', was: places(all.links) });
    console.log(`     600 items, ${mode}: ${(t1 - t0).toFixed(0)} ms, 20 more: ${(performance.now() - t1).toFixed(0)} ms, ${all.folded.length} without room`);
    assert.deepEqual([all.folded.length, clashes(all.links).length], [0, 0]);
  }
});

test('what is said later wins, part by part', () => {
  const kind = readArrange(tree('ARRANGE ( MODE tree, FOLLOW ( REL Task.part_of, DEPTH 2 ), SIZE ( BY count ), ROOM 40 )'));
  assert.deepEqual(kind, { mode: 'tree', follow: [{ rel: 'Task.part_of', depth: 2 }], size: 'count', room: 40 });
  assert.deepEqual(over(kind, readArrange(tree('ARRANGE ( ROOM 18 )')), readArrange(tree('ARRANGE ( MODE grow )'))), { ...kind, room: 18, mode: 'grow' });
  assert.deepEqual(readArrange(tree('ARRANGE ( MODE sideways, ROOM 0 )')), {});
});
