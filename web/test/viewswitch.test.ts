import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitting } from '../src/map/mapside';
import { offersAt } from '../src/map/mapviews';
import { MOST, seat, stands, type Way } from '../src/panels/viewswitch';

const way = (key: string): Way => ({ key, label: key, icon: 'cube', on: false, go: () => {} });
const some = (n: number): Way[] => Array.from({ length: n }, (_, i) => way(`w${i}`));

test('as many as have room stand side by side, and of more the last are behind More', () => {
  assert.equal(stands(some(MOST)).shown.length, MOST);
  assert.deepEqual(stands(some(MOST)).more, []);
  const { shown, more } = stands(some(MOST + 2));
  // With More itself there are no more than before.
  assert.equal(shown.length + 1, MOST);
  assert.deepEqual([...shown, ...more].map((w) => w.key), some(MOST + 2).map((w) => w.key));
});

test('it stands in the middle, moves for what is at a side, and says when it has no room', () => {
  assert.equal(seat(300, 0, 1000, 500), 350);
  assert.equal(seat(300, 420, 1000, 500), 420);
  assert.equal(seat(300, 0, 600, 500), 300);
  assert.equal(seat(300, 420, 700, 500), undefined);
});

test('of the column at the left the words go first, then all but the button', () => {
  const high = { words: 300, dots: 180 };
  assert.equal(fitting(high, 300, false), 'words');
  assert.equal(fitting(high, 299, false), 'dots');
  assert.equal(fitting(high, 100, false), 'fold');
  assert.equal(fitting(high, 900, true), 'fold');
});

test('a thing offers the view it has first, then the others that fit, each once and with whose it is', () => {
  const world = {
    viewOf: () => 'record',
    brings: { which: (_: string, view: string) => (view === 'theirs' ? { name: 'Bed plan', from: 'space' as const } : undefined) },
    otherViews: () => [{ view: 'theirs', card: true }, { view: 'record', card: false }, { view: 'ported/plant-large', card: true }],
  };
  assert.deepEqual(offersAt(world, 'garden|bed').map((o) => [o.name, o.source]), [['Record', 'browser'], ['Bed plan', 'space'], ['Card', 'browser']]);
  assert.deepEqual(offersAt({ viewOf: () => undefined }, 'garden|bed'), []);
});
