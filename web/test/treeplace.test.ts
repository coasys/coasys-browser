import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldOf } from '../src/arrange';
import { type Chart, chart } from '../src/map';
import { CHILD, ease, lineFade, mixPlace, MOVE, movePlace, placeTree, stepPlace } from '../src/treeplace';

const f = fieldOf(1168, 700);
/** Some that begin it, each with so many. */
const tree = (...many: number[]): number[] => { const by: number[] = Array.from({ length: many[0]! }, () => -1); let from = 0; for (const n of many.slice(1)) { const to = by.length; for (let i = from; i < to; i++) for (let k = 0; k < n; k++) by.push(i); from = to; } return by; };
function inside(m: Chart, g = f): void {
  for (let i = 0; i < m.x.length; i++) assert.ok(Math.abs(m.x[i]!) + m.r[i]! <= g.w / 2 + 1e-9 && Math.abs(m.y[i]!) + m.r[i]! <= g.h / 2 + 1e-9, `${i} is in the level`);
}
function apart(m: Chart): void {
  inside(m);
  for (let i = 0; i < m.x.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(m.x[i]! - m.x[j]!, m.y[i]! - m.y[j]!) >= m.r[i]! + m.r[j]! - 1e-9, `${i} lies on ${j}`);
}
/** How far each of these is from the first, in their own size. */
function space(m: Chart, ids: number[]): number[] {
  const r = m.r[ids[0]!]!;
  return ids.slice(1).map((id) => (m.x[id]! - m.x[ids[0]!]!) / r);
}
const near = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]!) < 1e-6);

test('a child is 85% of what it hangs on, and siblings do not meet', () => {
  assert.equal(CHILD, 0.85);
  for (const t of [[1], [3], [4, 3], [2, 4, 2], [1, 6, 3], [6, 1]]) {
    const m = placeTree(tree(...t), f);
    apart(m);
    for (const list of m.kids) for (const c of list) {
      const p = m.kids.findIndex((k) => k.includes(c));
      assert.ok(Math.abs(m.r[c]! / m.r[p]! - CHILD) < 1e-9, `child ${c} of ${p}`);
      assert.ok(m.y[c]! > m.y[p]!, 'a child stands below what it hangs on');
    }
    for (const list of [m.tops, ...m.kids]) {
      for (let k = 1; k < list.length; k++) assert.ok(m.x[list[k]!]! > m.x[list[k - 1]!]!, 'in the order they were made');
      if (list.length > 1) assert.ok(Math.abs(m.r[list[0]!]! - m.r[list[1]!]!) < 1e-9);
    }
    assert.equal(m.middle, undefined, 'a tree has no circle that is not a thing');
    assert.equal(m.order.length, m.x.length);
    assert.equal(new Set(m.order).size, m.order.length);
  }
  const phone = fieldOf(366, 640);
  const slim = placeTree(tree(2, 5, 3), phone);
  for (let i = 0; i < slim.x.length; i++) assert.ok(Math.abs(slim.x[i]!) + slim.r[i]! <= phone.w / 2 + 1e-9 && Math.abs(slim.y[i]!) + slim.r[i]! <= phone.h / 2 + 1e-9);
});

test('the same things have the same places', () => {
  const by = tree(3, 4, 2);
  const [a, b] = [placeTree(by, f), placeTree(by, f)];
  assert.deepEqual([...a.x], [...b.x]);
  assert.deepEqual([...a.y], [...b.y]);
  assert.deepEqual([...a.r], [...b.r]);
  assert.deepEqual(a.kids, b.kids);
  assert.deepEqual(a.order, b.order);
  assert.deepEqual([...a.cx], [...a.x], 'a thing and the circle round it are the same place');
  assert.deepEqual([...a.reach], [...a.r]);
});

test('one more sibling leaves the spacing of the others', () => {
  const before = placeTree([-1, 0, 0, 1, 1], f);
  const after = placeTree([-1, 0, 0, 1, 1, 1], f);
  assert.ok(near(space(before, [3, 4]), space(after, [3, 4])), `${space(before, [3, 4])} then ${space(after, [3, 4])}`);
  assert.ok(after.x[5]! > after.x[4]!, 'the new one stands at the end of the row');
  assert.ok(Math.abs(after.r[5]! / after.r[1]! - CHILD) < 1e-9);
  // A row of those that begin it grows at its end too.
  const tops = placeTree([-1, -1, -1], f);
  const more = placeTree([-1, -1, -1, -1], f);
  assert.ok(near(space(tops, [0, 1, 2]), space(more, [0, 1, 2])));
  assert.ok(more.x[3]! > more.x[2]!);
});

test('five thousand of them come back at once, and so does a circle', () => {
  const chain = Array.from({ length: 5000 }, (_, i) => (i ? i - 1 : -1));
  const bush = Array.from({ length: 5000 }, (_, i) => (i ? 0 : -1));
  const fork = Array.from({ length: 5000 }, (_, i) => (i ? (i - 1) >> 1 : -1));
  for (const by of [chain, bush, fork]) {
    const t0 = performance.now();
    const m = placeTree(by, f);
    const took = performance.now() - t0;
    assert.ok(took < 200, `took ${took}`);
    assert.equal(m.x.length, 5000);
    assert.equal(new Set(m.order).size, 5000);
    assert.ok(m.x.every((v) => Number.isFinite(v)) && m.r.every((v) => Number.isFinite(v) && v >= 0));
    inside(m);
    const up = new Int32Array(5000).fill(-1);
    m.kids.forEach((list, p) => list.forEach((c) => (up[c] = p)));
    for (let i = 1; i < 80; i++) if (up[i]! >= 0) assert.ok(Math.abs(m.r[i]! / m.r[up[i]!]! - CHILD) < 1e-6);
  }
  for (const by of [[1, 2, 0], [0], [1, 0], [1, 2, 0, 2]]) {
    const t0 = performance.now();
    const m = placeTree(by, f);
    assert.ok(performance.now() - t0 < 50);
    apart(m);
    assert.equal(new Set(m.order).size, by.length);
    assert.ok(m.x.every(Number.isFinite));
    for (const list of m.kids) for (const c of list) assert.ok(Math.abs(m.r[c]! / m.r[m.kids.findIndex((k) => k.includes(c))]! - CHILD) < 1e-9);
  }
});

test('what is held stays while the rest move across', () => {
  assert.equal(MOVE, 700);
  assert.equal(ease(0), 0);
  assert.equal(ease(1), 1);
  assert.equal(ease(0.5), 0.5);
  assert.ok(ease(0.25) < 0.25);
  assert.equal(ease(-1), 0);
  assert.equal(ease(2), 1);
  const by = [-1, 0, 0, 1, 1];
  const from = chart(by, f);
  const to = placeTree(by, f);
  const hold = 2;
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const m = mixPlace(from, to, t, hold);
    assert.ok(Math.abs(m.x[hold]! - from.x[hold]!) < 1e-9 && Math.abs(m.y[hold]! - from.y[hold]!) < 1e-9, `held at ${t}`);
  }
  const end = mixPlace(from, to, 1, hold);
  const [dx, dy] = [from.x[hold]! - to.x[hold]!, from.y[hold]! - to.y[hold]!];
  for (let i = 0; i < by.length; i++) assert.ok(Math.abs(end.x[i]! - (to.x[i]! + dx)) < 1e-9 && Math.abs(end.y[i]! - (to.y[i]! + dy)) < 1e-9);
  assert.ok(by.some((unused, i) => i !== hold && Math.hypot(end.x[i]! - from.x[i]!, end.y[i]! - from.y[i]!) > 1e-4));
  const live = placeTree(by, f);
  const dest = { x: live.x.slice(), y: live.y.slice() };
  movePlace(from, live, hold, true, 1000);
  assert.ok(Math.abs(live.x[hold]! - from.x[hold]!) < 1e-9);
  assert.equal(stepPlace(live, 1000), true);
  assert.equal(stepPlace(live, 1000), true, 'the same moment twice changes nothing');
  assert.equal(lineFade(true, 1000), 1);
  assert.equal(stepPlace(live, 1350), true);
  const mid = lineFade(true, 1350);
  assert.ok(mid > 0 && mid < 1, `lines fade, ${mid}`);
  assert.equal(stepPlace(live, 1700), false);
  assert.equal(lineFade(true, 1700), 0, 'a tree draws no line');
  assert.ok(Math.abs(live.x[hold]! - from.x[hold]!) < 1e-9);
  assert.ok(Math.abs(live.x[0]! - (dest.x[0]! + (from.x[hold]! - dest.x[hold]!))) < 1e-9);
  const fresh = placeTree(by, f);
  const kept = fresh.x[0];
  movePlace(from, live, hold, false, 5000);
  assert.equal(stepPlace(fresh, 5000), false, 'a chart that did not start the movement is left as it is');
  assert.equal(fresh.x[0], kept);
  assert.equal(lineFade(false, 5000), 1);
});

test('many of them stand in rows and can be told apart', () => {
  // As our own space: 8, each with some, and those with some more.
  const by = tree(8, 8, 9);
  const m = placeTree(by, f);
  apart(m);
  assert.ok(m.least > 0.004 * Math.min(f.w, f.h), `the smallest is ${m.least}`);
  const [w, h] = [Math.max(...m.x) - Math.min(...m.x), Math.max(...m.y) - Math.min(...m.y)];
  assert.ok(w > f.w * 0.5 && h > f.h * 0.5, `it fills ${w} by ${h}`);
  for (const [p, list] of m.kids.entries()) for (const c of list) {
    assert.ok(m.y[c]! > m.y[p]!, 'a child stands below what it hangs on');
    assert.ok(Math.abs(m.r[c]! / m.r[p]! - CHILD) < 1e-9);
  }
  assert.deepEqual([...placeTree(by, f).x], [...m.x], 'the same again');
});
