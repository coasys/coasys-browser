import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLACE, placeName } from '../src/kinds/place-name';

test('the words a person reads for a name stand in one place', () => {
  for (const s of [PLACE.label, PLACE.save, PLACE.empty, PLACE.long, PLACE.controls, PLACE.looker, PLACE.theirs]) {
    assert.equal(typeof s, 'string');
    assert.ok(s.length > 0);
    assert.doesNotMatch(s, /node|executor/i);
  }
  assert.match(PLACE.empty, /name/);
  assert.match(PLACE.looker, /place/);
});

test('a name is trimmed, and an empty one is refused with a sentence', () => {
  assert.deepEqual(placeName('  Lantern  '), { ok: true, name: 'Lantern' });
  assert.deepEqual(placeName(''), { ok: false, why: PLACE.empty });
  assert.deepEqual(placeName('   \n\t  '), { ok: false, why: PLACE.empty });
});

test('a name is 1 to 60 characters', () => {
  assert.deepEqual(placeName('a'), { ok: true, name: 'a' });
  assert.equal((placeName('x'.repeat(60)) as { name: string }).name.length, 60);
  assert.deepEqual(placeName('x'.repeat(61)), { ok: false, why: PLACE.long });
  assert.equal(placeName('🌟'.repeat(60)).ok, true);
  assert.deepEqual(placeName(`  ${'🌟'.repeat(61)}  `), { ok: false, why: PLACE.long });
});

test('a name has no control characters, and marks are kept as text', () => {
  assert.deepEqual(placeName('Lantern\nCommons'), { ok: false, why: PLACE.controls });
  assert.equal(placeName('a\u0000b').ok, false);
  assert.equal(placeName('a\u200Bb').ok, false);
  assert.deepEqual(placeName('  <b>Lantern</b> & co  '), { ok: true, name: '<b>Lantern</b> & co' });
});
