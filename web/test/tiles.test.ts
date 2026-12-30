import assert from 'node:assert/strict';
import { test } from 'node:test';
import { letters, SPACE, standing } from '../src/calls/tiles';

const wide = { width: 1180, height: 640 };
const window_ = { width: 354, height: 590 };

test('the people of a call stand so that the pictures are as large as they can be', () => {
  assert.equal(standing(1, wide).columns, 'repeat(1, minmax(0, 1fr))');
  assert.equal(standing(2, wide).columns, 'repeat(2, minmax(0, 1fr))');
  assert.equal(standing(5, { width: 1156, height: 662 }).columns, 'repeat(2, minmax(0, 1fr))', 'as We solves it');
  assert.equal(standing(2, window_).columns, 'repeat(1, minmax(0, 1fr))');
});

test('in a window they are as high as they are, and never higher than there is room', () => {
  assert.equal(Math.round(standing(2, window_).height), Math.round((2 * 354 * 9) / 16 + SPACE));
  for (let n = 1; n < 14; n++) assert.ok(standing(n, window_).height <= window_.height, String(n));
});

test('one in front: the others are a strip where there is room left, and alone there is none', () => {
  const s = standing(5, wide, true);
  assert.equal(s.strip, 'side');
  assert.ok(!s.scroll);
  assert.equal(standing(5, { width: 900, height: 800 }, true).strip, 'under');
  assert.ok(standing(12, window_, true).scroll, 'so many are scrolled past');
  assert.equal(standing(5, wide, true, true).strip, undefined);
});

test('two letters for a face', () => {
  assert.equal(letters('Mira Okafor'), 'MO');
  assert.equal(letters('did:key:z6Mk'), 'Z');
});
