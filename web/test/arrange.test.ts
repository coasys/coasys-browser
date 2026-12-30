import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrange, fieldOf, type Item, over, type Pin, pinOf, readArrange, roomOf, SMALLEST, type Spot, spotOf, tidied, WIDE } from '../src/map/arrange';
import type { Link } from '../src/workspace/plane';
import { tree } from './text';

/** So many things, some belonging to others. The key says when each was made. */
const things = (n: number, from = 0): Item[] => Array.from({ length: n }, (_, i) => ({ id: `t${from + i}`, key: String(from + i).padStart(5, '0'), by: (from + i) % 4 ? `t${Math.floor((from + i) / 4) * 4}` : undefined }));
const places = (l: Link[]) => new Map(l.map((x): [string, Spot] => [x.child, [x.x, x.y]]));
const parts = (l: Link[], f = WIDE) => new Map(l.map((x): [string, Spot] => [x.child, [x.x / f.w, x.y / f.h]]));
const high = (l: Link) => l.d * (l.r ?? 1);
/** Two that cover each other: every side of one is over the other. */
const clashes = (l: Link[]) => l.flatMap((a, i) => l.slice(i + 1).filter((b) => Math.abs(a.x - b.x) < (a.d + b.d) / 2 - 1e-9 && Math.abs(a.y - b.y) < (high(a) + high(b)) / 2 - 1e-9).map((b) => `${a.child} ${b.child}`));
const outside = (l: Link[], f = WIDE) => l.filter((a) => Math.abs(a.x) + a.d / 2 > f.w / 2 + 1e-6 || Math.abs(a.y) + high(a) / 2 > f.h / 2 + 1e-6).map((a) => a.child);
/** The same things in another order: as they may come over the line to somebody else. */
const shuffled = <T>(list: T[], seed: number): T[] => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { seed = (seed * 48271) % 2147483647; const j = seed % (i + 1); [out[i], out[j]] = [out[j], out[i]]; } return out; };

for (const mode of ['grow', 'tree', 'free'] as const) {
  test(`${mode}: one of 40 is moved, 10 come from somebody else`, () => {
    const one = arrange(things(40), { mode });
    assert.deepEqual([one.folded, clashes(one.links), outside(one.links)], [[], [], []]);
    const pins = new Map<string, Pin>([['t7', { x: 0.31, y: 0.2 }]]);
    const two = arrange(things(40), { mode, pins, was: parts(one.links), step: one.step });
    const three = arrange(things(50), { mode, pins, was: parts(two.links), step: one.step });
    assert.deepEqual(places(three.links).get('t7'), [0.31 * WIDE.w, 0.2 * WIDE.h], 'what was moved stands where it was put');
    assert.deepEqual([clashes(three.links), outside(three.links), three.links.length + three.folded.length], [[], [], 50]);
    const before = places(two.links);
    const far = three.links.filter((l) => before.has(l.child)).map((l) => Math.hypot(l.x - before.get(l.child)![0], l.y - before.get(l.child)![1]));
    assert.ok(Math.max(...far) < 1e-9, `none of the others moved: ${Math.max(...far)}`);
    assert.ok(three.links.length > 44, `most of the new ones have room: ${three.links.length}`);
  });
  test(`${mode}: the picture is made of the content, not of the order it came in`, () => {
    const pins = new Map<string, Pin>([['t9', { x: -0.3, y: 0.3 }], ['t14', { by: 't12', angle: 0.4, far: 2.5 }]]);
    const look = (list: Item[]) => new Map([...places(arrange(list, { mode, pins }).links)].sort());
    const all = things(37);
    for (const seed of [3, 17, 99]) assert.deepEqual(look(shuffled(all, seed)), look(all));
  });
}

test('one more at the end stands where the next one who comes in finds it', () => {
  const mixed = (n: number): Item[] => things(n).map((i, k) => (k % 5 === 2 ? { ...i, by: undefined } : i));
  const [one, all] = [arrange(mixed(22)), arrange(mixed(23))];
  assert.equal(one.step, all.step);
  const live = arrange(mixed(23), { was: parts(one.links), same: true, step: one.step });
  const round = (l: Link[]) => l.map((x) => [x.child, x.x.toFixed(9), x.y.toFixed(9)]);
  assert.deepEqual(round(live.links), round(all.links));
  assert.deepEqual(tidied(live.links, all, () => false), [], 'so there is nothing to tidy up');
});

test('tidy up moves as few as it can: with one hole not everybody', () => {
  const all = things(30);
  const one = arrange(all);
  const gone = all.filter((i) => i.id !== 't5');
  const now = arrange(gone, { was: parts(one.links), step: one.step });
  const moves = tidied(now.links, arrange(gone), () => false);
  assert.ok(moves.length >= 1 && moves.length <= 6, `${moves.length} of 29`);
  assert.ok(tidied(now.links, arrange(gone), (id) => id === moves[0].child).length === moves.length - 1, 'who was put there stays');
});

test('something new stands beside what it belongs to', () => {
  const one = arrange(things(12));
  const two = arrange([...things(12), { id: 'new', by: 't8', key: '9' }], { was: parts(one.links), step: one.step });
  const [n, p] = ['new', 't8'].map((id) => two.links.find((l) => l.child === id)!);
  assert.ok(Math.abs(n.x - p.x) < 2.5 * p.d && Math.abs(n.y - p.y) < 3.5 * high(p), `${(n.x - p.x) / p.d} ${(n.y - p.y) / high(p)}`);
});

test('a place is a part of the level: the same on a wide screen and on a phone', () => {
  const phone = fieldOf(360, 640);
  const hold = (f = WIDE) => arrange(things(12), { field: f, floor: SMALLEST, pins: new Map<string, Pin>([['t3', { x: 0.4, y: -0.4 }], ['t5', { by: 't4', angle: Math.PI / 2, far: 2 }]]) });
  for (const f of [WIDE, phone]) {
    const { links } = hold(f);
    assert.deepEqual([clashes(links), outside(links, f)], [[], []]);
    const at = (id: string) => links.find((l) => l.child === id)!;
    assert.ok(at('t3').x > 0 && at('t3').y < -f.h * 0.3, 'upper right on both');
    const [a, b] = [at('t4'), at('t5')];
    assert.ok(Math.abs(b.x - a.x) < a.d * 0.8 && b.y > a.y, 'and below what it belongs to on both');
    assert.ok(Math.min(...links.map((l) => high(l) * f.px)) >= 44, 'big enough for a finger');
  }
});

test('from where it was put to a pin and back', () => {
  const by = { id: 'p', x: 0.1, y: -0.05, w: 0.2 };
  for (const pin of [pinOf([0.2, 0.1], WIDE), pinOf([0.2, 0.1], WIDE, by)]) {
    const [x, y] = spotOf(pin, WIDE, by)!;
    assert.ok(Math.hypot(x - 0.2, y - 0.1) < 2e-4, JSON.stringify(pin));
  }
  // The thing it belongs to is half as big and elsewhere: it goes along.
  const [x, y] = spotOf(pinOf([0.3, -0.05], WIDE, by), WIDE, { x: -0.2, y: 0.1, w: 0.1 })!;
  assert.ok(Math.hypot(x + 0.1, y - 0.1) < 2e-4);
});

test('what can become bigger has the room for it from the start', () => {
  const of = (size: number) => things(8).map((i) => (i.by ? i : { ...i, size, most: 1.32 }));
  const [small, big] = [arrange(of(1)), arrange(of(1.32))];
  assert.deepEqual(places(small.links), places(big.links));
  assert.deepEqual(clashes(big.links), []);
});

test('how many a screen can show', () => {
  assert.ok(roomOf(WIDE) >= 40, `${roomOf(WIDE)} on a wide one`);
  assert.ok(roomOf(fieldOf(360, 640)) >= 9 && roomOf(fieldOf(360, 640)) <= 18, `${roomOf(fieldOf(360, 640))} on a phone`);
  const { links, folded } = arrange(things(30), { field: fieldOf(360, 640), floor: SMALLEST });
  assert.ok(folded.length > 0 && links.length + folded.length === 30 && !clashes(links).length, 'who has no room is said, and nobody covers another');
});

test('600 at once fit when they may be small, and how long that takes', () => {
  for (const mode of ['grow', 'tree', 'free'] as const) {
    const t0 = performance.now();
    const all = arrange(things(600), { mode });
    const t1 = performance.now();
    arrange(things(620), { mode, was: parts(all.links), step: all.step });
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
