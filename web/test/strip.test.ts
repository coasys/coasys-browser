import assert from 'node:assert/strict';
import { test } from 'node:test';
import { node as n, type Tree } from '../src/tree';
import { aim, facesIn, goingAlong, HOLD, keptPlace, keyOf, leftAlong, LOUD, movedAway, ownPlace, resize, speaking, stood, stepAlong, tellsPlace, type Stood, type Tail } from '../src/strip';

const who = (did: string, path: string[], point?: string, call?: string): Tree => n('WHO', did, n('PATH', null, ...path.map((a) => n('VALUE', a))), ...(point ? [n('POINT', point, n('X', 0.2), n('Y', 0.4))] : []), ...(call ? [n('CALL', call)] : []));

test('a voice is speaking only while it is loud or the word has not finished, and never while muted', () => {
  assert.deepEqual(speaking(true, 0.9, 5_000, 5_100), { speaks: false, heard: 0 });
  assert.deepEqual(speaking(false, LOUD, 0, 1_000), { speaks: false, heard: 0 });
  assert.deepEqual(speaking(false, LOUD + 0.001, 0, 1_000), { speaks: true, heard: 1_000 });
  assert.deepEqual(speaking(false, 0, 1_000, 1_000 + HOLD - 1), { speaks: true, heard: 1_000 });
  assert.deepEqual(speaking(false, 0, 1_000, 1_000 + HOLD), { speaks: false, heard: 1_000 });
});

test('the big size is the whole stage, and back returns to the size it had', () => {
  assert.deepEqual(resize('small', 'large', 'small'), { size: 'large', before: 'small' });
  assert.deepEqual(resize('middle', 'large', 'middle'), { size: 'large', before: 'middle' });
  assert.deepEqual(resize('large', 'back', 'middle'), { size: 'middle', before: 'middle' });
  assert.deepEqual(resize('large', 'large', 'small'), { size: 'small', before: 'small' });
  assert.deepEqual(resize('large', 'back', 'large'), { size: 'small', before: 'small' });
  assert.deepEqual(resize('large', 'small', 'middle'), { size: 'small', before: 'small' });
  assert.deepEqual(resize('small', 'middle', 'small'), { size: 'middle', before: 'middle' });
});

test('showing where I am is on until it is kept off, and off writes no place', () => {
  assert.equal(tellsPlace(undefined), true);
  assert.equal(tellsPlace({}), true);
  assert.equal(tellsPlace({ where: false }), false);
  assert.deepEqual(keptPlace(true), {});
  assert.deepEqual(keptPlace(false), { where: false });
  assert.deepEqual(ownPlace(true, ['garden', 'bed'], false), { write: 'be', path: ['garden', 'bed'] });
  assert.deepEqual(ownPlace(false, ['garden'], false), { write: 'leave' });
  assert.deepEqual(ownPlace(false, ['garden'], true), { write: 'be', path: [] });
  assert.deepEqual(ownPlace(true, [], true), { write: 'be', path: [] });
});

test('every person heard is one row, the call wins, and the one looking stays', () => {
  const t = n('GROUP', null, who('did:me', ['a']), who('did:ada', ['bed']), who('did:ada', ['gone'], undefined, 'c1'), who('did:bo', ['shed'], 'plant', 'c1'));
  assert.deepEqual(stood(t), [
    { did: 'did:ada', path: ['gone'], call: 'c1' },
    { did: 'did:bo', path: ['shed'], point: 'plant', call: 'c1' },
    { did: 'did:me', path: ['a'] },
  ] satisfies Stood[]);
  // A later word without a call does not replace the one in the call.
  assert.deepEqual(stood(n('GROUP', null, who('did:ada', ['bed'], undefined, 'c1'), who('did:ada', ['z']))), [{ did: 'did:ada', path: ['bed'], call: 'c1' }]);
});

test('a face names the thing they look at, or the place, or the space', () => {
  const name = (a: string) => ({ bed: 'Bed 2', plant: 'The rose' })[a] ?? '';
  assert.deepEqual(aim(['garden', 'bed'], 'plant', name), { where: 'Bed 2 · The rose', open: ['garden', 'bed'], frame: 'plant' });
  assert.deepEqual(aim(['garden', 'bed'], undefined, name), { where: 'Bed 2', open: ['garden', 'bed'], frame: 'bed' });
  assert.deepEqual(aim([], undefined, name), { where: 'the space', open: [] });
  assert.equal(aim(['x'], undefined, () => '').where, 'x');
});

test('the strip is me, the list, and whoever is in this call, each once, and my place is the local one', () => {
  const around = stood(n('GROUP', null, who('did:me', ['published'], undefined, 'c1'), who('did:ada', ['garden', 'bed'], 'plant', 'c1'), who('did:bo', ['shed']), who('did:cy', ['other'], undefined, 'c9'), who('did:dee', ['hall'], undefined, 'c1')));
  const faces = facesIn({
    me: 'did:me', meName: 'You', mePath: ['garden'], meMuted: true,
    present: [{ did: 'did:ada', name: 'Ada' }, { did: 'did:bo', name: 'Bo' }, { did: 'did:me', name: 'You' }],
    around, callId: 'c1', nameOfDid: (d) => ({ 'did:dee': 'Dee' })[d] ?? d, muted: (d) => d === 'did:bo',
    speaks: ['did:ada', 'did:me', 'did:bo'], alongDid: 'did:ada', nameOfPlace: (a) => ({ garden: 'Glass garden', bed: 'Bed 2', plant: 'The rose', shed: 'Shed', hall: 'Hall' })[a] ?? a,
  });
  assert.deepEqual(faces.map((f) => [f.did, f.name, f.where, f.speaks, f.along, f.frame]), [
    ['did:me', 'You', 'Glass garden · muted', false, false, 'garden'],
    ['did:ada', 'Ada', 'Bed 2 · The rose', true, true, 'plant'],
    ['did:bo', 'Bo', 'Shed · muted', false, false, 'shed'],
    ['did:dee', 'Dee', 'Hall', false, false, 'hall'],
  ]);
  assert.deepEqual(faces[1]!.open, ['garden', 'bed']);
  assert.equal(keyOf(faces[1]!), 'garden/bed|plant');
});

test('going along flies when their place changes, and any move of mine ends it', () => {
  const tail: Tail = { did: 'did:ada', name: 'Ada', key: 'bed|bed', open: ['bed'], frame: 'bed' };
  assert.deepEqual(stepAlong(undefined, undefined, true), {});
  assert.deepEqual(stepAlong(tail, { did: 'did:ada', name: 'Ada', open: ['bed'], frame: 'bed' }, false), { tail: { ...tail, open: ['bed'] } });
  const next = stepAlong(tail, { did: 'did:ada', name: 'Ada', open: ['shed'], frame: 'shed' }, false);
  assert.equal(next.said, undefined);
  assert.deepEqual(next.go, { open: ['shed'], frame: 'shed' });
  assert.equal(next.tail?.key, 'shed|shed');
  assert.equal(stepAlong(tail, undefined, false).said, leftAlong('Ada'));
  assert.equal(stepAlong(tail, { did: 'did:ada', name: 'Ada', open: ['bed'], frame: 'bed' }, true).said, movedAway);
  assert.equal(goingAlong('Ada'), 'Going along with Ada.');
});
