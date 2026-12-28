import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ad4mSpace } from '../src/ad4m/space';
import { textOf } from '../src/tree';

test('a space whose language is not ready says no at first: it is asked again, and who is there is heard then', async () => {
  let ready = false;
  let heard = 0;
  const writer = { may: () => ({ open: true }), knows: () => true, renames: () => false, carries: async () => (ready ? ['signals'] : []), members: async () => [], broadcast: async () => true, hear: () => (heard++, () => {}) };
  const reader = { me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {} };
  const space = new Ad4mSpace(reader as never, { uuid: 'u', name: 'x', sharedUrl: 'neighbourhood://x' }, () => {}, writer as never);
  const stop = space.near(() => {});
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(heard, 0);
  assert.equal(textOf(space.open('around:')!, 'MISSING'), undefined, 'one no is not said yet');
  ready = true;
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(heard, 1);
  stop();
  space.dispose();
});
