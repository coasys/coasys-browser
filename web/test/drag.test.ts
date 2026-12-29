import assert from 'node:assert/strict';
import { test } from 'node:test';
import { whyBelow } from '../src/drag';

test('held over one that cannot take it, the page says why', () => {
  const no = whyBelow('other', false);
  assert.equal(no.say, 'It can not be put below that one.');
  assert.equal(no.onto, undefined);
  assert.equal(whyBelow('other', false, no.told).say, undefined);
  assert.deepEqual(whyBelow('other', true), { onto: 'other' });
  assert.equal(whyBelow(undefined, false).say, undefined);
});
