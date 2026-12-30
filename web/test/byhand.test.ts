import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldOf } from '../src/map/arrange';
import { branch, byHand, elbow, type Hand, halves, landing } from '../src/map/byhand';
import { chart, type Chart } from '../src/map/map';
import { placed } from '../src/map/place';
import { placeTree } from '../src/map/treeplace';

const f = fieldOf(1160, 700);
const narrow = fieldOf(366, 620);
/** A goal, `a` below it, and `b` below each of these. */
const tree = (a: number, b: number): number[] => { const by = [-1]; for (let i = 0; i < a; i++) by.push(0); for (let i = 0; i < a; i++) for (let k = 0; k < b; k++) by.push(1 + i); return by; };
const born = (i: number) => String(i).padStart(6, '0');
const NOW = '9';
const lies = (c: Chart, w = f, which = (_: number) => true): string[] => { const half = halves(c, w); const out: string[] = []; for (let i = 0; i < c.x.length; i++) for (let k = 0; k < i; k++) { const [[a, b], [p, q]] = [half(i), half(k)]; if ((which(i) || which(k)) && Math.abs(c.x[i]! - c.x[k]!) < (a + p) * 0.98 && Math.abs(c.y[i]! - c.y[k]!) < (b + q) * 0.98) out.push(`${k} ${i}`); } return out; };
const still = (a: Chart, b: Chart, but: Set<number>): boolean => a.x.every((v, i) => but.has(i) || (v === b.x[i] && a.y[i] === b.y[i]));

for (const [what, make] of [['round', (by: number[]) => chart(by, f)], ['the tree', (by: number[]) => placeTree(by, f)]] as const) {
  test(`${what}: it stands where it was put, what hangs on it goes along, and nobody else moves`, () => {
    const by = tree(5, 3);
    const lay = make(by);
    const own = new Set(branch(lay, 2));
    const [dx, dy] = landing(lay, 2, 0.1, 0.12, f);
    const at: Hand = { x: lay.x[2]! + dx, y: lay.y[2]! + dy, at: NOW };
    const it = byHand(lay, by, new Map([[2, at]]), f, born);
    assert.ok(Math.abs(it.x[2]! - at.x) < 1e-9 && Math.abs(it.y[2]! - at.y) < 1e-9);
    for (const i of own) assert.ok(Math.abs(it.x[i]! - lay.x[i]! - dx) < 1e-9 && Math.abs(it.y[i]! - lay.y[i]! - dy) < 1e-9, `${i} goes along`);
    assert.ok(still(lay, it, own));
    assert.deepEqual(lies(it, f, (i) => own.has(i)), lies(lay, f, (i) => own.has(i)));
    assert.equal(it.hand![2], 1);
  });
  test(`${what}: put right onto others it takes the nearest free place, and they stay`, () => {
    const by = tree(6, 4);
    const lay = make(by);
    const [x, y] = [lay.x[4]! - lay.x[2]!, lay.y[4]! - lay.y[2]!];
    const [dx, dy] = landing(lay, 2, x, y, f);
    const it = byHand(lay, by, new Map([[2, { x: lay.x[2]! + dx, y: lay.y[2]! + dy, at: NOW }]]), f, born);
    const own = new Set(branch(lay, 2));
    assert.ok(still(lay, it, own));
    assert.deepEqual(lies(it, f, (i) => own.has(i) !== false).filter((p) => p.split(' ').some((i) => own.has(Number(i))) && !p.split(' ').every((i) => own.has(Number(i)))), []);
  });
}
test('what comes later goes round it: the one with a spot does not move', () => {
  const by = tree(3, 0);
  const lay = chart(by, f);
  const next = chart([...by, 0], f);
  // Put exactly where the next one would come.
  const hands = new Map([[1, { x: next.x[4]!, y: next.y[4]!, at: born(3) }]]);
  const it = byHand(next, [...by, 0], hands, f, born);
  assert.deepEqual([it.x[1], it.y[1]], [next.x[4], next.y[4]]);
  assert.notDeepEqual([it.x[4], it.y[4]], [next.x[4], next.y[4]]);
  assert.deepEqual(lies(it), []);
  assert.ok(lay.x.length === 4);
});
test('one below it that was put elsewhere by itself stays there when it goes', () => {
  const by = tree(3, 2);
  const lay = chart(by, f);
  const hands = new Map([[1, { x: -0.2, y: 0.1, at: NOW }], [4, { x: 0.3, y: -0.2, at: NOW }]]);
  const it = byHand(lay, by, hands, f, born);
  assert.deepEqual([it.x[4], it.y[4]], [0.3, -0.2]);
});
test('a spot holds on another window, and never leads out of it', () => {
  const by = tree(4, 2);
  const lay = chart(by, narrow);
  const it = byHand(lay, by, new Map([[1, { x: -0.49 * narrow.w, y: 0.49 * narrow.h, at: NOW }]]), narrow, born);
  const [w, h] = halves(lay, narrow)(1);
  assert.ok(Math.abs(it.x[1]!) + w <= narrow.w / 2 + 1e-9 && Math.abs(it.y[1]!) + h <= narrow.h / 2 + 1e-9);
});
test('the order in which the spots come makes no difference', () => {
  const by = tree(5, 3);
  const lay = chart(by, f);
  const two: [number, Hand][] = [[1, { x: -0.3, y: 0.2, at: '7' }], [3, { x: 0.2, y: 0.25, at: '8' }]];
  const [a, b] = [two, [...two].reverse()].map((l) => byHand(lay, by, new Map(l), f, born));
  assert.deepEqual([...a!.x], [...b!.x]);
});
test('a loose one that was put somewhere waits at the edge no more, and is as big as the others', () => {
  const by = [...tree(4, 0), -1, -1];
  const own = [1, 1, 1, 1, 1, 0, 0];
  for (const asTree of [false, true]) {
    const it = placed(by, own, f, asTree, undefined, undefined, new Map([[5, 1]]))!;
    assert.equal(it.by[5], -1);
    assert.equal(it.by[6], it.lay.heap);
    const lay = byHand(it.lay, it.by, new Map([[5, { x: 0.1, y: -0.15, at: NOW }]]), f, born);
    assert.deepEqual([lay.x[5], lay.y[5]], [0.1, -0.15]);
    assert.ok(lay.r[5]! > lay.r[6]!);
    if (asTree) assert.ok(lay.box!.w[5]! > 0);
  }
});
test('the line of a tree leaves a box and comes to the other, whichever way it lies', () => {
  const box = (x: number, y: number) => ({ x, y, w: 2, h: 1 });
  assert.deepEqual(elbow(box(0, 0), box(5, 6)), [-5, -5, -5, -3, 0, -3, 0, -1]);
  assert.deepEqual(elbow(box(0, 6), box(5, 0)), [-5, 5, -5, 3, 0, 3, 0, 1]);
  assert.deepEqual(elbow(box(0, 0), box(9, 0)), [-7, 0, -4.5, 0, -4.5, 0, -2, 0]);
});
test('650 things with thirty spots take a few milliseconds', () => {
  const by = [-1]; for (let i = 1; i < 650; i++) by.push(Math.floor((i - 1) / 5));
  const lay = chart(by, f);
  const hands = new Map(Array.from({ length: 30 }, (_, k): [number, Hand] => [k * 20 + 3, { x: ((k % 6) - 2.5) * 0.12, y: (Math.floor(k / 6) - 2) * 0.09, at: NOW }]));
  byHand(lay, by, hands, f, born);
  const t0 = performance.now();
  for (let k = 0; k < 5; k++) byHand(lay, by, hands, f, born);
  const ms = (performance.now() - t0) / 5;
  console.log(`# ${ms.toFixed(1)} ms`);
  assert.ok(ms < 60, `${ms} ms`);
});
