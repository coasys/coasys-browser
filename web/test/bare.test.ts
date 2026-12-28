import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ad4mSpace } from '../src/ad4m/space';
import { textOf } from '../src/tree';

test('a shared space without kinds says why, and they are there when the node could check who wrote them', async () => {
  let ready = false;
  const shape = { name: 'Task', cls: 'x://Task', parents: [], abstract: false, properties: [] };
  const writer = { may: () => ({ open: true }), knows: () => false, renames: () => false, shapes: () => true, carries: async () => [] };
  const reader = { me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {}, shapes: async () => (ready ? [shape] : []), flows: async () => [], kinds: async () => ({ all: 8, unchecked: ready ? 0 : 8 }), query: async () => ({ rows: [], total: 0 }), links: async () => [] };
  const space = new Ad4mSpace(reader as never, { uuid: 'u', name: 'x', sharedUrl: 'neighbourhood://x' }, () => {}, writer as never);
  space.open('');
  await new Promise((r) => setTimeout(r, 200));
  assert.match(textOf(space.open('')!, 'WAITS') ?? '', /can not check yet who wrote it/);
  ready = true;
  await new Promise((r) => setTimeout(r, 4300));
  assert.equal(textOf(space.open('')!, 'WAITS'), undefined);
  space.dispose();
});
