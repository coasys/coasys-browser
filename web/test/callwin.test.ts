import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOT, inCall, kindOf, kinds, MOST, NEAR, seats, shortOf, windowOf, wordsOf } from '../src/callwin';
import { MemorySpace } from '../src/memory';
import { node as n, type Tree } from '../src/tree';
import { FACE, gathered, peopleIn } from '../src/who';

const SHORT = 1000;
const hit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const box = (x: number, y: number, w: number, h: number) => ({ x: x - w / 2, y: y - h / 2, w, h });

test('a face and a live window each wait until one is clearly in, and stay until one is clearly out', () => {
  assert.equal(kindOf('dot', SHORT * NEAR.face - 1, SHORT, true), 'dot');
  assert.equal(kindOf('dot', SHORT * NEAR.face, SHORT, true), 'face');
  assert.equal(kindOf('face', SHORT * NEAR.back, SHORT, true), 'face');
  assert.equal(kindOf('face', SHORT * NEAR.back - 1, SHORT, true), 'dot');
  assert.equal(kindOf('face', SHORT * NEAR.live - 1, SHORT, true), 'face');
  assert.equal(kindOf('face', SHORT * NEAR.live, SHORT, true), 'live');
  assert.equal(kindOf('live', SHORT * NEAR.liveBack, SHORT, true), 'live');
  assert.equal(kindOf('live', SHORT * NEAR.liveBack - 1, SHORT, true), 'face');
  // No camera: near is a letter tile, never a video.
  assert.equal(kindOf('dot', SHORT, SHORT, false), 'tile');
  assert.equal(kindOf('live', SHORT, SHORT, false), 'tile');
  assert.equal(kindOf('face', SHORT * NEAR.live - 1, SHORT, false), 'face');
  assert.equal(shortOf({ w: 1440, h: 900, top: 64 }), 836);
  assert.equal(shortOf({ w: 390, h: 844, top: 64 }), 390);
  assert.deepEqual(windowOf(390), { w: 84, h: 63 });
  assert.deepEqual(windowOf(836), { w: 112, h: 84 });
});

test('at most a few are live, and while the camera moves none of them is', () => {
  const five = ['a', 'b', 'c', 'd', 'e'].map((did, i) => ({ did, reach: 1000 - i, was: 'face' as const, camera: true }));
  const settled = kinds(five, SHORT);
  assert.equal(settled.filter((p) => p.show === 'live').length, MOST);
  assert.deepEqual(settled.filter((p) => p.show === 'live').map((p) => p.did), ['a', 'b', 'c']);
  assert.ok(settled.filter((p) => p.did === 'd' || p.did === 'e').every((p) => p.show === 'face' && p.kind === 'face'));
  // Who was live stays, ahead of somebody nearer who was not.
  const held = kinds([
    { did: 'near', reach: 900, was: 'face', camera: true },
    { did: 'was', reach: 500, was: 'live', camera: true },
    { did: 'b', reach: 800, was: 'live', camera: true },
    { did: 'c', reach: 700, was: 'live', camera: true },
  ], SHORT);
  assert.deepEqual(held.filter((p) => p.show === 'live').map((p) => p.did).sort(), ['b', 'c', 'was']);
  const moving = kinds(five, SHORT, true);
  assert.ok(moving.every((p) => p.show !== 'live'));
  assert.equal(moving.filter((p) => p.kind === 'live').length, MOST);
  // A letter tile does not take a video.
  const quiet = kinds([...five, { did: 'quiet', reach: 1000, was: 'face', camera: false }], SHORT);
  assert.equal(quiet.find((p) => p.did === 'quiet')?.show, 'tile');
  assert.equal(quiet.filter((p) => p.show === 'live').length, MOST);
});

test('a window sits on the free side, clear of the words and of the next person', () => {
  const win = { w: 112, h: 84 };
  for (const above of [true, false]) {
    const at = seats(100, 200, 40, ['live', 'face', 'dot'], above, win);
    const words = wordsOf(100, 200, 40);
    at.forEach((p, i) => {
      const size = i === 0 ? win : i === 1 ? { w: FACE, h: FACE } : { w: DOT, h: DOT };
      assert.equal(hit(box(p.x, p.y, size.w, size.h), words), false, `${above} ${i} covers the words`);
      assert.ok(above ? p.y < words.y : p.y > words.y + words.h);
    });
    for (let i = 1; i < at.length; i++) assert.ok(at[i]!.x - at[i - 1]!.x >= DOT);
  }
  assert.equal(seats(0, 0, 10, [], true).length, 0);
  // A plant is smaller than the smallest card. The window still sits clear of that card.
  const small = wordsOf(0, 0, 12);
  assert.ok(small.w >= 84 && small.h >= 52);
  const one = seats(0, 0, 12, ['live'], true, win);
  assert.equal(hit(box(one[0]!.x, one[0]!.y, win.w, win.h), small), false);
  // Near, the body is huge and the card is not. The window stays by the card.
  const big = wordsOf(500, 450, 400);
  assert.ok(big.h <= 260 && big.w <= 330);
  const near = seats(500, 450, 400, ['live'], false, win);
  assert.ok(near[0]!.y < 900, 'it stays on the screen');
  assert.equal(hit(box(near[0]!.x, near[0]!.y, win.w, win.h), big), false);
});

const emit = (address: string, name: string, values: Record<string, unknown>): Tree => {
  const leaf = (symbol: string, value: Tree[1]): Tree => [symbol, value, false, []];
  const held = (v: unknown): Tree => (Array.isArray(v) ? ['LIST', null, false, v.map((x) => leaf('VALUE', x as Tree[1]))] : leaf('VALUE', v as Tree[1]));
  const entries = Object.entries(values).map(([k, v]): Tree => ['ENTRY', null, false, [leaf('NAME', k), held(v)]]);
  return ['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', address), leaf('ARG', name), ['ARG', null, false, [['OBJECT', null, false, entries]]]]]]];
};

test('somebody in a call with no place, or with showing off, has no mark', () => {
  const people = [
    { did: 'did:a', path: ['bed'], call: 'c' },
    { did: 'did:b', path: ['bed'], call: 'c', hidden: true },
    { did: 'did:c', path: ['gone'], call: 'c' },
    { did: 'did:d', path: ['bed'] },
    { did: 'did:e', path: [] as string[], call: 'c' },
  ];
  const on = (a: string) => a === 'bed';
  assert.deepEqual(gathered(inCall(people), [], on).map((g) => [g.address, g.people.map((p) => p.did)]), [['bed', ['did:a']]]);
  const space = new MemorySpace(n('NEIGHBOURHOOD', 'g', n('NAME', 'G'), n('ME', 'did:me')));
  space.act(emit('around:', 'be', { did: 'did:a', path: ['bed'], call: 'c' }));
  space.act(emit('around:', 'be', { did: 'did:b', path: ['bed'], call: 'c', show: 'off' }));
  space.act(emit('around:', 'be', { did: 'did:c', path: [], call: 'c' }));
  space.act(emit('around:', 'be', { did: 'did:d', path: ['bed'] }));
  const read = peopleIn(space.open('around:'), 'did:me');
  assert.deepEqual(gathered(inCall(read), [], on).map((g) => g.people.map((p) => p.did)), [['did:a']]);
  assert.ok(read.find((p) => p.did === 'did:b')?.hidden);
  assert.equal(read.find((p) => p.did === 'did:c')?.call, 'c');
  assert.equal(read.find((p) => p.did === 'did:d')?.call, undefined);
});
