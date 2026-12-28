import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemorySpace } from '../src/memory';
import { node as n, type Tree } from '../src/tree';
import { cutLine, ease, FACE, fan, gathered, glide, lookedAt, MOST, peopleIn, roomFor } from '../src/who';

const who = (did: string, path: string[], point?: string, call = false): Tree => n('WHO', did, n('PATH', null, ...path.map((a) => n('VALUE', a))), ...(point ? [n('POINT', point, n('X', 0.2), n('Y', 0.4))] : []), ...(call ? [n('CALL', 'c')] : []));
const tree = (...rows: Tree[]): Tree => n('GROUP', null, ...rows);
const on = (ids: string[]) => (a: string) => ids.includes(a);
const width = (s: string) => s.length * 10;

test('one face for a person, the one in a call kept, and the one looking left out', () => {
  const t = tree(who('did:me', ['a']), who('did:b', ['a'], 'p1'), who('did:b', ['b'], undefined, true), who('did:a', ['c']));
  assert.deepEqual(peopleIn(t, 'did:me'), [
    { did: 'did:a', path: ['c'] },
    { did: 'did:b', path: ['b'], call: 'c' },
  ]);
  // The call came second and is kept: a later word without one does not replace it.
  const again = tree(who('did:b', ['a'], undefined, true), who('did:b', ['z']));
  assert.deepEqual(peopleIn(again), [{ did: 'did:b', path: ['a'], call: 'c' }]);
  const quiet = tree(who('did:b', ['bed'], undefined, true), n('SHOW', 'off'));
  // SHOW has to be on the person. A loose word does not hide them.
  assert.equal(peopleIn(quiet)[0]?.hidden, undefined);
  const hid = n('WHO', 'did:b', n('PATH', null, n('VALUE', 'bed')), n('CALL', 'c', n('SHOW', 'off')));
  assert.deepEqual(peopleIn(tree(hid)), [{ did: 'did:b', path: ['bed'], call: 'c', hidden: true }]);
});

test('a face sits on the thing the way goes through, or on what is pointed at on this level', () => {
  const here = ['garden'];
  const has = on(['bed', 'plant']);
  assert.equal(lookedAt(['garden', 'bed', 'plant'], here, undefined, has), 'bed');
  assert.equal(lookedAt(['garden'], here, 'plant', has), 'plant');
  assert.equal(lookedAt(['garden'], here, undefined, has), undefined);
  assert.equal(lookedAt(['other', 'bed'], here, 'plant', has), undefined);
  assert.equal(lookedAt(['garden', 'gone'], here, undefined, has), undefined);
  const people = peopleIn(tree(who('did:a', ['garden', 'bed']), who('did:b', ['garden'], 'plant'), who('did:c', ['shed'])));
  assert.deepEqual(gathered(people, here, has).map((g) => [g.address, g.people.map((p) => p.did)]), [['bed', ['did:a']], ['plant', ['did:b']]]);
});

test('faces fan round a thing without covering each other, and the rest are a count', () => {
  const one = fan(100, 200, 30, 1);
  assert.equal(one.length, 1);
  assert.equal(one[0]!.x, 100);
  assert.ok(one[0]!.y < 200 - 30, 'it stands clear of the body');
  for (const n of [2, 5, 6, 12]) {
    const spots = fan(0, 0, 20, n);
    const faces = n > MOST ? MOST + 1 : n;
    assert.equal(spots.length, faces);
    assert.equal(spots.at(-1)!.more, n > MOST ? n - MOST : 0);
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
      const d = Math.hypot(spots[i]!.x - spots[j]!.x, spots[i]!.y - spots[j]!.y);
      assert.ok(d >= FACE - 1e-6, `${n}: ${i} and ${j} are ${d} apart`);
    }
  }
  const under = fan(0, 40, 10, 3, false);
  assert.ok(under.every((s) => s.y > 40));
});

test('a short ease leaves the start, arrives, and is halfway in the middle', () => {
  assert.equal(ease(0), 0);
  assert.equal(ease(1), 1);
  assert.equal(ease(0.5), 0.5);
  assert.equal(ease(-1), 0);
  assert.equal(ease(2), 1);
  assert.equal(glide(10, 30, 0), 10);
  assert.equal(glide(10, 30, 1), 30);
  assert.equal(glide(10, 30, 0.5), 20);
});

test('on a phone a name stops at the edge, and short of the next one', () => {
  const screen = 390;
  const edge = roomFor({ x: 360, align: 'left', screen, y0: 0, y1: 20, taken: [] });
  assert.ok(edge < 40 && edge > 0);
  const cut = cutLine('Plant 7, a climbing one', width, edge);
  assert.ok(cut.endsWith('…'));
  assert.ok(width(cut) <= edge);
  assert.equal(cutLine('Bed', width, 80), 'Bed');
  const beside = roomFor({ x: 100, align: 'left', screen, y0: 10, y1: 30, taken: [[140, 0, 200, 40]] });
  assert.ok(beside <= 36);
  const line = cutLine('The garden of number 3', width, beside);
  assert.ok(width(line) <= beside);
  // A name above this one does not take its room.
  assert.ok(roomFor({ x: 100, align: 'left', screen, y0: 80, y1: 100, taken: [[140, 0, 200, 40]] }) > 200);
  assert.equal(cutLine('long', width, 5), '');
});

const emit = (address: string, name: string, values: Record<string, unknown>): Tree => {
  const leaf = (symbol: string, value: Tree[1]): Tree => [symbol, value, false, []];
  const held = (v: unknown): Tree => (Array.isArray(v) ? ['LIST', null, false, v.map((x) => leaf('VALUE', x as Tree[1]))] : leaf('VALUE', v as Tree[1]));
  const entries = Object.entries(values).map(([k, v]): Tree => ['ENTRY', null, false, [leaf('NAME', k), held(v)]]);
  return ['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', address), leaf('ARG', name), ['ARG', null, false, [['OBJECT', null, false, entries]]]]]]];
};

test('who is where comes through the port and lays nothing else out', () => {
  const space = new MemorySpace(n('NEIGHBOURHOOD', 'g', n('NAME', 'G'), n('ME', 'did:me')));
  let heard = 0;
  space.near(() => heard++);
  assert.deepEqual(peopleIn(space.open('around:'), 'did:me'), []);
  space.act(emit('around:', 'be', { did: 'did:a', path: ['bed', 'plant'] }));
  space.act(emit('around:', 'point', { did: 'did:a', on: 'plant', x: 0.2, y: 0.5 }));
  space.act(emit('around:', 'be', { path: ['bed'] }));
  assert.equal(heard, 3);
  assert.deepEqual(peopleIn(space.open('around:'), 'did:me'), [{ did: 'did:a', path: ['bed', 'plant'], point: 'plant' }]);
  // A new place, and the point is gone.
  space.act(emit('around:', 'be', { did: 'did:a', path: ['other'] }));
  assert.deepEqual(peopleIn(space.open('around:'), 'did:me'), [{ did: 'did:a', path: ['other'] }]);
  space.act(emit('around:', 'leave', { did: 'did:a' }));
  assert.deepEqual(peopleIn(space.open('around:'), 'did:me'), []);
  assert.deepEqual(space.changes(0)[1], []);
});
