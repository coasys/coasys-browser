import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldOf } from '../src/map/arrange';
import { type Chart, chart } from '../src/map/map';
import { placed } from '../src/map/place';
import { BOX, ease, EDGE, lineFade, mixPlace, MOVE, movePlace, placeTree, stepPlace } from '../src/map/treeplace';

const f = fieldOf(1168, 700);
/** Some that begin it, each with so many. */
const tree = (...many: number[]): number[] => { const by: number[] = Array.from({ length: many[0]! }, () => -1); let from = 0; for (const n of many.slice(1)) { const to = by.length; for (let i = from; i < to; i++) for (let k = 0; k < n; k++) by.push(i); from = to; } return by; };
type Rect = [number, number, number, number];
const boxes = (m: Chart): Rect[] => Array.from(m.x, (x, i) => [x - m.box!.w[i]! / 2, m.y[i]! - m.box!.h[i]! / 2, x + m.box!.w[i]! / 2, m.y[i]! + m.box!.h[i]! / 2]);
const E = 1e-9;
/** No box lies on another one, all are in the level, and no line goes behind a box that it does not lead to. */
function clean(m: Chart, g = f, lines = true): void {
  const all = boxes(m);
  // Those that begin furthest left first: so not each has to be looked at with each.
  const order = all.map((_, i) => i).sort((a, b) => all[a]![0] - all[b]![0]);
  const near = (q: Rect, not: (j: number) => boolean): number | undefined => { for (const j of order) { const b = all[j]!; if (b[0] >= q[2] - E) return undefined; if (b[2] > q[0] + E && b[1] < q[3] - E && b[3] > q[1] + E && !not(j)) return j; } return undefined; };
  all.forEach((b, i) => {
    assert.ok(b[0] >= -g.w / 2 - E && b[2] <= g.w / 2 - EDGE / g.px * 0.9 && b[1] >= -g.h / 2 - E && b[3] <= g.h / 2 + E, `${i} is in the level, and the edge is free: ${b}`);
    assert.equal(near(b, (j) => j === i), undefined, `${i} lies on another one`);
  });
  const up = new Int32Array(m.x.length).fill(-1);
  m.kids.forEach((list, p) => list.forEach((c) => (up[c] = p)));
  for (let i = 0; i < m.x.length; i++) {
    const p = m.box!.path[i]!;
    assert.equal(p.length > 0, up[i]! >= 0, `${i} has a line to what it hangs on`);
    if (!p.length || !lines) continue;
    const at = Array.from({ length: p.length / 2 }, (_, k): [number, number] => [m.x[i]! + p[k * 2]!, m.y[i]! + p[k * 2 + 1]!]);
    const [from, to] = [all[up[i]!]!, all[i]!];
    assert.ok(at[0]![0] >= from[0] - E && at[0]![0] <= from[2] + E && Math.abs(at[0]![1] - from[3]) < 1e-6, `the line of ${i} begins under what it hangs on`);
    assert.ok(at.at(-1)![0] >= to[0] - E && at.at(-1)![0] <= to[2] + E && at.at(-1)![1] >= to[1] - E && at.at(-1)![1] <= to[3] + E, `and ends at it`);
    for (let k = 1; k < at.length; k++) { const [a, b] = [at[k - 1]!, at[k]!]; const j = near([Math.min(a[0], b[0]) - 1e-7, Math.min(a[1], b[1]) - 1e-7, Math.max(a[0], b[0]) + 1e-7, Math.max(a[1], b[1]) + 1e-7], (j) => j === i || j === up[i]); assert.equal(j, undefined, `the line of ${i} goes behind ${j}`); }
  }
}

test('each has a box of its own, below what it hangs on, and a line to it that goes behind none', () => {
  const phone = fieldOf(366, 640);
  for (const t of [[1], [3], [4, 3], [2, 4, 2], [1, 6, 3], [6, 1], [1, 8, 3, 1], [1, 2, 9, 2], [1, 30]]) for (const g of [f, phone]) {
    const by = tree(...t);
    // Some names take more lines than others.
    const m = placeTree(by, g, by.map((_, i) => 1 + (i % 3)));
    clean(m, g);
    m.kids.forEach((list, p) => { for (const c of list) assert.ok(m.y[c]! > m.y[p]!); });
    assert.equal(new Set(m.order).size, by.length);
    assert.equal(m.middle, undefined, 'a tree has no circle that is not a thing');
  }
});

test('about forty in four levels can be read at once: letters of ten pixels at least', () => {
  // One, eight below it, nineteen and eleven, as in the week plan of the checks.
  const kids = [3, 4, 3, 3, 2, 2, 2, 0];
  const by = [-1, ...Array.from({ length: 8 }, () => 0), ...kids.flatMap((n, i) => Array.from({ length: n }, () => i + 1))];
  for (const p of [12, 16, 16, 20, 20, 20, 24, 24, 26, 26, 12]) by.push(p);
  const m = placeTree(by, f, by.map(() => 2));
  clean(m);
  assert.ok(m.box!.k * 12 >= 10, `letters of ${m.box!.k * 12}`);
});

test('the same things have the same places, and one that begins it all stays where it is when one more comes', () => {
  const by = tree(3, 4, 2);
  const [a, b] = [placeTree(by, f), placeTree(by, f)];
  assert.deepEqual([[...a.x], [...a.y], [...a.r], a.kids, a.order], [[...b.x], [...b.y], [...b.r], b.kids, b.order]);
  assert.deepEqual([...a.cx], [...a.x], 'a thing and the circle round it are the same place');
});

test('five thousand of them come back at once, and so does a circle', () => {
  const chain = Array.from({ length: 5000 }, (_, i) => (i ? i - 1 : -1));
  const bush = Array.from({ length: 5000 }, (_, i) => (i ? 0 : -1));
  const fork = Array.from({ length: 5000 }, (_, i) => (i ? (i - 1) >> 1 : -1));
  for (const by of [chain, bush, fork, tree(9, 46, 11)]) {
    const t0 = performance.now();
    const m = placeTree(by, f);
    const took = performance.now() - t0;
    assert.ok(took < 200, `took ${took}`);
    assert.equal(new Set(m.order).size, by.length);
    assert.ok(m.x.every(Number.isFinite) && m.r.every((v) => Number.isFinite(v) && v > 0));
    clean(m, f, false);
  }
  for (const by of [[1, 2, 0], [0], [1, 0], [1, 2, 0, 2]]) clean(placeTree(by, f));
});

test('what much hangs on is bigger: from far one sees where one is', () => {
  const m = placeTree(tree(9, 7, 9), f);
  assert.ok(m.box!.w[0]! * f.px * (12 / BOX.w) >= 9, `the letters of the first are ${m.box!.w[0]! * f.px * (12 / BOX.w)}`);
  assert.ok(m.box!.w[0]! > 1.5 * m.box!.w[m.x.length - 1]!);
});

test('a note moves nothing: neither one at a thing nor one that hangs on nothing, round or as a tree', () => {
  const by = tree(1, 8, 2);
  const own = by.map(() => true);
  for (const as of [false, true]) {
    const was = placed(by, own, f, as)!.lay;
    for (const notes of [[-1], [3], [-1, 3, 3, 12, -1], Array.from({ length: 200 }, (_, i) => (i % 3 ? -1 : i % by.length)), [-1, by.length], [0, by.length]]) {
      const { by: now, lay } = placed([...by, ...notes], [...own, ...notes.map(() => false)], f, as)!;
      for (let i = 0; i < by.length; i++) assert.deepEqual([lay.x[i], lay.y[i], lay.r[i], lay.below[i]], [was.x[i], was.y[i], was.r[i], was.below[i]], `${i} of ${notes.length} notes`);
      const loose = notes.some((n) => n < 0);
      assert.equal(lay.heap !== undefined, loose);
      assert.equal(new Set(lay.order).size, now.length, 'all have a place');
      if (!loose) continue;
      // The heap is at the edge, in the window, and not on the tree.
      const [x, y, R] = [lay.x[lay.heap!]!, lay.y[lay.heap!]!, lay.reach[lay.heap!]!];
      assert.ok(x + R <= f.w / 2 + 1e-9 && x > f.w * 0.35 && Math.abs(y) + R <= f.h / 2);
      for (let i = 0; i < by.length; i++) assert.ok(as ? Math.abs(lay.x[i]! - x) > lay.box!.w[i]! / 2 + R * 0.9 || Math.abs(lay.y[i]! - y) > lay.box!.h[i]! / 2 + R * 0.9 : Math.hypot(lay.x[i]! - x, lay.y[i]! - y) > lay.r[i]! + R, `${i} is under the heap`);
      now.forEach((p, i) => { if (p === lay.heap) assert.ok(Math.hypot(lay.x[i]! - x, lay.y[i]! - y) + lay.r[i]! <= R * 1.02, 'what is loose is in it'); });
    }
  }
  // A goal alone is in the middle, whatever notes there are.
  const { lay } = placed([-1, -1, -1], [true, false, false], f, false)!;
  assert.deepEqual([lay.x[0], lay.y[0], lay.middle], [0, 0, undefined]);
  assert.equal(placed([-1, 0], [false, false], f, false), undefined, 'no kind makes a tree');
});

test('what is of the tree and hangs on nothing waits too, once there is more in the tree', () => {
  const goal = tree(1, 6);
  const { lay, by } = placed([...goal, -1], [...goal, 0].map(() => true), f, false)!;
  assert.equal(by[7], lay.heap);
  // As long as there are only some that begin something they all stand round the place.
  assert.equal(placed([-1, -1, -1, -1, 0], [true, true, true, true, true], f, false)!.lay.heap, undefined);
});

test('slips at one thing lie on nothing', () => {
  const by = [...tree(1, 6, 2), ...Array.from({ length: 5 }, () => 1), 2, 2, 7, 9];
  const { lay: m } = placed(by, by.map((_, i) => i < 19), f, false)!;
  for (let i = 19; i < by.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(m.x[i]! - m.x[j]!, m.y[i]! - m.y[j]!) >= m.r[i]! + m.r[j]!, `${i} on ${j}`);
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
  assert.equal(lineFade(true, 1700), 0, 'a tree has lines of its own');
  assert.ok(Math.abs(live.x[hold]! - from.x[hold]!) < 1e-9);
  assert.ok(Math.abs(live.x[0]! - (dest.x[0]! + (from.x[hold]! - dest.x[hold]!))) < 1e-9);
  const fresh = placeTree(by, f);
  const kept = fresh.x[0];
  movePlace(from, live, hold, false, 5000);
  assert.equal(stepPlace(fresh, 5000), false, 'a chart that did not start the movement is left as it is');
  assert.equal(fresh.x[0], kept);
  assert.equal(lineFade(false, 5000), 1);
});
