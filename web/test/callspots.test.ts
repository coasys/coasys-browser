import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldOf } from '../src/map/arrange';
import { linesOf, NEW_FOR, type Rung, spotsFor, stand } from '../src/calls/callspots';
import { chart } from '../src/map/map';
import { placeTree } from '../src/map/treeplace';

const call = (n: number, more: Partial<Rung> = {}): Rung => ({ id: `c${n}`, since: `2026-12-${String(n).padStart(2, '0')}`, live: false, out: 0, ...more });
const ids = (l: Rung[]) => l.map((c) => c.id).join();
test('what runs, the last two and three that something came of stand there, and the others are one pile', () => {
  const all = Array.from({ length: 20 }, (_, i) => call(i + 1, { out: [2, 4, 6, 8].includes(i + 1) ? 1 : 0, live: i === 10 }));
  const { there, pile } = stand(all);
  assert.equal(ids(there), 'c11,c20,c19,c8,c6,c4');
  assert.equal(pile.length, 14);
  assert.equal(pile[0]!.id, 'c18', 'the last first');
  assert.equal(ids(stand([...all].reverse()).there), ids(there), 'the same for everybody');
  assert.equal(ids(stand(all, true).there), 'c11,c20,c8');
});
test('few calls make no pile, and one alone is none', () => {
  assert.deepEqual([ids(stand([call(1), call(2), call(3)]).there), stand([call(1), call(2), call(3)]).pile.length], ['c3,c2,c1', 0]);
  assert.deepEqual(stand([]), { there: [], pile: [] });
});
const over = (a: number[], b: number[]) => Math.min(a[2]!, b[2]!) - Math.max(a[0]!, b[0]!) > 1e-9 && Math.min(a[3]!, b[3]!) - Math.max(a[1]!, b[1]!) > 1e-9;
test('none lies on a thing of the map, nor on another one, and the map does not move', () => {
  for (const [w, h] of [[1168, 700], [390, 560]] as const) for (const n of [0, 2, 12, 60, 400]) for (const tree of [false, true]) {
    const f = fieldOf(w, h);
    const by = Array.from({ length: n }, (_, i) => (i < 5 ? -1 : i % 5));
    const m = tree ? placeTree(by, f) : chart(by, f);
    const was = JSON.stringify([[...m.x], [...m.y]]);
    const size: [number, number] = [150 / f.px, 104 / f.px];
    const at = spotsFor(m, f, 6, size);
    assert.equal(JSON.stringify([[...m.x], [...m.y]]), was);
    assert.equal(at.length, 6);
    const boxes = at.map((p) => [p.x - size[0] / 2, p.y - size[1] / 2, p.x + size[0] / 2, p.y + size[1] / 2]);
    boxes.forEach((b, i) => {
      for (let k = 0; k < n; k++) { const [a, c] = tree ? [m.box!.w[k]! / 2, m.box!.h[k]! / 2] : [m.r[k]!, m.r[k]!]; assert.ok(!over(b, [m.x[k]! - a, m.y[k]! - c, m.x[k]! + a, m.y[k]! + c]), `${w} ${n} ${tree}: ${i} on ${k}`); }
      for (let k = 0; k < i; k++) assert.ok(!over(b, boxes[k]!), `${w} ${n} ${tree}: ${i} on call ${k}`);
    });
  }
});

test('a call has lines only while it is pointed at or chosen, and the chosen thing keeps its line back', () => {
  const none = new Map<string, number>();
  const xs = (l: { x: string }[]) => l.map((q) => q.x).join();
  assert.deepEqual(linesOf(['a', 'b'], false, undefined, none, 0, 24), []);
  assert.equal(xs(linesOf(['a', 'b', 'c'], true, undefined, none, 0, 2)), 'a,b', 'so many at once');
  assert.deepEqual(linesOf(['a', 'b', 'c'], false, 'c', none, 0, 2), [{ x: 'c', lit: true }], 'also past that number');
});
test('what has just come out of a running call has its line for a moment', () => {
  const since = new Map([['b', 1000]]);
  assert.deepEqual(linesOf(['a', 'b'], false, undefined, since, 1500, 24), [{ x: 'b', lit: false, age: 500 }]);
  assert.deepEqual(linesOf(['a', 'b'], false, undefined, since, 1000 + NEW_FOR, 24), []);
  assert.deepEqual(linesOf(['b'], true, undefined, since, 1500, 24), [{ x: 'b', lit: true }], 'pointed at, it stands whole');
});

