import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldOf } from '../src/map/arrange';
import { forest, type Grove, type Leaf, spread } from '../src/map/forest';
import type { Description } from '../src/kinds/describe';
import { hangsOn, treeRel } from '../src/panels/things';

const f = fieldOf(1168, 700);
const kids = (by: string, n: number): Leaf[] => Array.from({ length: n }, (_, i) => ({ id: `${by}.${i}`, by }));
const tops = (n: number): Leaf[] => Array.from({ length: n }, (_, i) => ({ id: `t${i}` }));
const box = (g: Grove) => g.links.map((l) => ({ id: l.child, x0: l.x - l.d / 2, x1: l.x + l.d / 2, y0: l.y - (l.d * l.r!) / 2, y1: l.y + (l.d * l.r!) / 2 }));
const E = 1e-6;
/** No card on another one, all in the level, and no line behind a card it does not belong to. */
function clean(items: Leaf[], g: Grove): void {
  const all = box(g);
  assert.equal(all.length, items.length, 'everything is there');
  for (const [i, a] of all.entries()) {
    assert.ok(a.x0 >= -f.w / 2 - E && a.x1 <= f.w / 2 + E && a.y0 >= -f.h / 2 - E && a.y1 <= f.h / 2 + E, `${a.id} is in the level`);
    for (const b of all.slice(i + 1)) assert.ok(a.x1 <= b.x0 + E || b.x1 <= a.x0 + E || a.y1 <= b.y0 + E || b.y1 <= a.y0 + E, `${a.id} lies on ${b.id}`);
  }
  for (const i of items) if (i.by) {
    const way = g.ways.get(i.id)!;
    for (let n = 1; n < way.length; n++) {
      const [p, q] = [way[n - 1]!, way[n]!];
      assert.ok(Math.abs(p[0] - q[0]) < E || Math.abs(p[1] - q[1]) < E, 'down or across');
      for (const c of all) assert.ok(Math.max(p[0], q[0]) <= c.x0 + E || Math.min(p[0], q[0]) >= c.x1 - E || Math.max(p[1], q[1]) <= c.y0 + E || Math.min(p[1], q[1]) >= c.y1 - E, `the line to ${i.id} goes behind ${c.id}`);
    }
  }
}
const at = (g: Grove, id: string) => g.links.find((l) => l.child === id)!;

test('nothing lies on anything, and no line goes behind a card, however much is open', () => {
  const some: Leaf[][] = [tops(8), [...tops(8), ...kids('t0', 11)], [...tops(8), ...kids('t1', 7), ...kids('t6', 9)], [...tops(8), ...kids('t0', 11), ...kids('t0.3', 5), ...kids('t0.4', 3), ...kids('t0.9', 14)],
    [...tops(8), ...tops(8).flatMap((t) => kids(t.id, 9)), ...kids('t2.8', 36), ...kids('t2.8.4', 2)], [...tops(18), ...kids('t17', 4)]];
  for (const items of some) clean(items, forest(items, f));
});
test('children are a bit smaller than what they hang on, and stand below it', () => {
  const g = forest([...tops(3), ...kids('t1', 3), ...kids('t1.0', 2)], f);
  for (const [a, b] of [['t1', 't1.2'], ['t1.0', 't1.0.1']]) {
    assert.ok(Math.abs(at(g, b).d / at(g, a).d - 0.85) < 1e-6);
    assert.ok(at(g, b).y > at(g, a).y);
  }
  assert.equal(g.right, false);
  // With many that begin it they stand one below the other, and it grows to the right.
  const many = forest([...tops(8), ...kids('t1', 3)], f);
  assert.ok(many.right && at(many, 't1.2').x > at(many, 't1').x && at(many, 't0').x === at(many, 't7').x);
  assert.equal(forest([...tops(8), ...kids('t1', 30)], f).right, true, 'whatever is open');
});
for (const n of [4, 8]) test(`opening a branch leaves the row it stands in as it is, with ${n} that begin it`, () => {
  const items = tops(n);
  const before = forest(items, f);
  const hold = new Map(before.links.map((l) => [l.child, [l.x, l.y] as [number, number]]));
  const more = [...items, ...kids('t1', 3)];
  const after = forest(more, f, { hold });
  for (const t of items) assert.ok(Math.hypot(at(before, t.id).x - at(after, t.id).x, at(before, t.id).y - at(after, t.id).y) < 1e-6, `${t.id} stays`);
  // And in a branch: the others of its row stay where they are too.
  const deeper = forest([...more, ...kids('t1.1', 2)], f, { hold });
  for (const t of more) assert.ok(Math.hypot(at(after, t.id).x - at(deeper, t.id).x, at(after, t.id).y - at(deeper, t.id).y) < 1e-6, `${t.id} stays`);
});
test('where somebody put a thing it stays, and what hangs on it goes along', () => {
  const items = [...tops(3), ...kids('t1', 2)];
  const [plain, g] = [forest(items, f), forest(items, f, { pins: new Map([['t1', { x: 0.2, y: 0.1 }]]) })];
  assert.deepEqual([at(g, 't1').x, at(g, 't1').y].map((n) => n.toFixed(6)), [0.2 * f.w, 0.1 * f.h].map((n) => n.toFixed(6)));
  assert.ok(Math.abs(at(g, 't1.0').x - at(g, 't1').x - (at(plain, 't1.0').x - at(plain, 't1').x)) < 1e-9);
  assert.deepEqual([at(g, 't0').x, at(g, 't2').x], [at(plain, 't0').x, at(plain, 't2').x]);
});
test('beside each other, in their order, as near to their wishes as can be', () => {
  assert.deepEqual(spread([0, 100], [10, 10], 5), [0, 100]);
  assert.deepEqual(spread([0, 0], [10, 10], 0), [-5, 5]);
});
test('what hangs on a kind is said by the kinds, through others too', () => {
  const kind = (name: string, of?: string, follow = true) => ({ name, fields: of ? [{ name: 'belongs', type: 'ref', of, many: false }] : [], arrange: of && follow ? { follow: [{ rel: `${name}.belongs`, depth: 1 }] } : {} }) as unknown as Description;
  const all = new Map([kind('Bed', 'Garden'), kind('Plant', 'Bed'), kind('Garden', 'Garden'), kind('Note', 'Garden', false), kind('Tool', 'Shed')].map((k) => [k.name, k]));
  assert.deepEqual(hangsOn(all.get('Garden')!, [...all.keys()], (n) => all.get(n)).map((r) => `${r.kind}.${r.field} on ${r.of}`), ['Garden.belongs on Garden', 'Bed.belongs on Garden', 'Plant.belongs on Bed']);
  assert.equal(treeRel(all.get('Garden')!)?.field, 'belongs');
  assert.equal(treeRel(all.get('Plant')!), undefined, 'one that hangs on another kind is no tree of its own: all of them stand in its list');
  assert.deepEqual(hangsOn(all.get('Plant')!, [...all.keys()], (n) => all.get(n)).map((r) => r.kind), ['Plant']);
});
