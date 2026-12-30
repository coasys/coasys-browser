import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Box, boxAt, edgeAt, freeAt, nearOf, seatFor, type Size, sizeOf, type Solid, standAt, together, clearAt, leastAt, untangle } from '../src/calls/seats';

const FREE: Box = [0, 70, 1440, 820];
const over = (a: Box, b: Box) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0;
const W = sizeOf('window');
const stand = (body: Box, size: Size, solids: Solid[], was?: ReturnType<typeof seatFor>) => boxAt(...standAt(body, seatFor(body, size, solids, FREE, was), size, FREE), size);

test('far a dot, nearer a face, near a window, and no going to and fro at the border', () => {
  assert.deepEqual([3, 12, 60].map((r) => nearOf(r)), ['dot', 'face', 'window']);
  assert.equal(nearOf(28), 'face');
  assert.equal(nearOf(28, 'window'), 'window');
  assert.equal(nearOf(20, 'window'), 'face');
  assert.ok(sizeOf('window', false, true)[0] < W[0], 'mine is small');
});

test('they stand beside the thing, and not over words, cards or other people', () => {
  const body: Box = [600, 400, 700, 480];
  assert.ok(!over(stand(body, W, []), body));
  const words: Solid[] = [{ box: [560, 484, 760, 520], heavy: 4 }, { box: [708, 400, 900, 470], heavy: 4 }];
  const at = stand(body, W, words);
  for (const s of [body, ...words.map((w) => w.box)]) assert.ok(!over(at, s), JSON.stringify([at, s]));
  // All round it something stands: then farther out.
  const ring: Solid[] = [[440, 390, 595, 490], [705, 390, 860, 490], [560, 300, 740, 395], [560, 485, 740, 570]].map((b) => ({ box: b as unknown as Box, heavy: 4 }));
  const out = stand(body, sizeOf('face'), ring);
  for (const s of ring) assert.ok(!over(out, s.box));
});

test('at the edge of the window they stay in it, and in a thing that fills it they stand inside', () => {
  const low = stand([600, 780, 700, 815], W, []);
  assert.ok(low[3] <= FREE[3] && low[1] >= FREE[1]);
  const inside = stand([-200, -100, 1700, 1100], W, []);
  assert.ok(inside[0] >= FREE[0] && inside[2] <= FREE[2] && inside[1] >= FREE[1] && inside[3] <= FREE[3]);
});

test('near the rim of the window they are not pushed onto what stands beside', () => {
  const card: Solid = { box: [560, 730, 740, 815], heavy: 4 };
  const at = stand([600, 640, 700, 720], W, [card]);
  assert.ok(!over(at, card.box) && at[3] <= FREE[3], JSON.stringify(at));
});

test('where they stand stays, unless it is clearly worse than another place', () => {
  const body: Box = [600, 400, 700, 480];
  const first = seatFor(body, W, [], FREE);
  const right = { side: 1, ring: 0 };
  const side = (s: ReturnType<typeof seatFor>) => [s.side, s.ring];
  assert.deepEqual(side(seatFor(body, W, [], FREE, right)), [1, 0]);
  assert.deepEqual(side(seatFor(body, W, [{ box: [704, 380, 900, 484], heavy: 4 }], FREE, right)), side(first));
});

test('several stand together, none on another', () => {
  for (const n of [1, 2, 3, 4, 5, 7]) {
    const sizes = Array.from({ length: n }, (_, i): Size => (i ? W : sizeOf('window', false, true)));
    const { size, at } = together(sizes);
    const all = at.map(([x, y], i) => boxAt(x, y, sizes[i]!));
    all.forEach((a, i) => { all.slice(i + 1).forEach((b) => assert.ok(!over(a, b))); assert.ok(a[0] >= -size[0] / 2 - 0.01 && a[2] <= size[0] / 2 + 0.01 && a[1] >= -size[1] / 2 - 0.01 && a[3] <= size[1] / 2 + 0.01); });
  }
});

test('what is not in the window has its people at the edge in its direction, side by side', () => {
  const s = sizeOf('face');
  const right = edgeAt(FREE, { x: 4000, y: 445 }, s);
  assert.ok(Math.abs(right.x - (1440 - s[0] / 2)) < 1 && Math.abs(right.y - 445) < 1);
  const up = edgeAt(FREE, -Math.PI / 2, s);
  assert.ok(Math.abs(up.y - (70 + s[1] / 2)) < 1);
  const next = freeAt(FREE, up, s, [boxAt(up.x, up.y, s)]);
  assert.ok(!over(boxAt(next.x, next.y, s), boxAt(up.x, up.y, s)) && next.y === up.y);
  // A card at the edge is gone round too, when that is not far; where all is cards they stand on one.
  const card: Box = [up.x - 60, FREE[1], up.x + 60, FREE[1] + 90];
  assert.ok(!over(boxAt(...((p) => [p.x, p.y] as const)(freeAt(FREE, up, s, [], [card])), s), card));
  assert.deepEqual(freeAt(FREE, up, s, [], [FREE]), freeAt(FREE, up, s, []));
});

test('where they stand they do not stay, when a name has come to lie under them', () => {
  const body: Box = [600, 400, 700, 480];
  const was = seatFor(body, W, [], FREE);
  const stood = boxAt(...standAt(body, was, W, FREE), W);
  // Only its end: a few hundred of their points.
  const name: Box = [stood[0] - 70, stood[3] - 12, stood[0] + 14, stood[3] + 3];
  assert.ok(over(stood, name));
  const now = stand(body, W, [{ box: name, heavy: 4 }], was);
  assert.ok(!over(now, name) && !over(now, body), JSON.stringify([now, name]));
});

test('where nothing beside is free, the nearest spot that lies on nothing, and none that is too far', () => {
  const body: Box = [380, 280, 420, 320];
  const words: Box = [200, 120, 600, 480];
  const at = clearAt(FREE, body, [100, 60], [words], 400)!;
  const [l, t, r, b] = boxAt(...at, [100, 60]);
  assert.ok(r <= words[0] || l >= words[2] || b <= words[1] || t >= words[3], `${[l, t, r, b]}`);
  assert.equal(clearAt(FREE, body, [100, 60], [words], 100), undefined);
});

test('where every spot lies on words, the one that hides the least is taken, and never one on what is firm', () => {
  const words: [number, number, number, number][] = [[0, 0, 100, 200], [100, 0, 200, 40]];
  const at = leastAt([0, 0, 200, 200], [90, 90, 100, 100], [100, 180], [], words, 500)!;
  assert.ok(at[0] === 150 || at[0] >= 146);
  assert.equal(leastAt([0, 0, 200, 200], [90, 90, 100, 100], [100, 180], [[0, 0, 200, 200]], words, 500), undefined);
});

test('two that stand in each other’s way change places, and not onto anything', () => {
  const free: Box = [0, 0, 1000, 800];
  const two = () => [{ at: [100, 600] as [number, number], size: [200, 100] as Size, to: [300, 200] as const }, { at: [100, 200] as [number, number], size: [200, 100] as Size, to: [300, 600] as const }];
  const freed = two();
  untangle(freed, free, []);
  assert.deepEqual(freed.map((c) => c.at), [[100, 200], [100, 600]]);
  // Where the other place has a word under it for the taller one, both stay.
  const kept = two();
  kept[0]!.size = [200, 140];
  untangle(kept, free, [[0, 262, 200, 290]]);
  assert.deepEqual(kept.map((c) => c.at), [[100, 600], [100, 200]]);
});
