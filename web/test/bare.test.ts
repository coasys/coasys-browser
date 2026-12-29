import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ad4mSpace } from '../src/ad4m/space';
import { textOf } from '../src/tree';

test('a shared space without kinds says why, and they are there when the node could check who wrote them', async () => {
  let ready = false;
  const shape = { name: 'Task', cls: 'x://Task', parents: [], abstract: false, properties: [] };
  const writer = { may: () => ({ open: true }), knows: () => false, renames: () => false, shapes: () => true, carries: async () => [] };
  const reader = { me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {}, spaceName: async () => undefined, spaceLook: async () => undefined, shapes: async () => (ready ? [shape] : []), flows: async () => [], kinds: async () => ({ all: 8, unchecked: ready ? 0 : 8 }), query: async () => ({ rows: [], total: 0 }), links: async () => [] };
  const space = new Ad4mSpace(reader as never, { uuid: 'u', name: 'neighbourhood://x', sharedUrl: 'neighbourhood://x' }, () => {}, writer as never);
  space.open('');
  await new Promise((r) => setTimeout(r, 200));
  assert.match(textOf(space.open('')!, 'WAITS') ?? '', /can not check yet who wrote it/);
  ready = true;
  await new Promise((r) => setTimeout(r, 4300));
  assert.equal(textOf(space.open('')!, 'WAITS'), undefined);
  space.dispose();
});

test('who made a space is not told to wait, and nobody who has been told its name is', async () => {
  const writer = { may: () => ({ open: true }), knows: () => false, renames: () => false, shapes: () => true, carries: async () => [] };
  const reader = (name?: string) => ({ me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {}, spaceName: async () => name, spaceLook: async () => undefined, shapes: async () => [], flows: async () => [], kinds: async () => ({ all: 0, unchecked: 0 }), query: async () => ({ rows: [], total: 0 }), links: async () => [] });
  const at = async (handle: string, name?: string) => {
    const space = new Ad4mSpace(reader(name) as never, { uuid: 'u', name: handle, sharedUrl: 'neighbourhood://x' }, () => {}, writer as never);
    space.open('');
    await new Promise((r) => setTimeout(r, 200));
    const why = textOf(space.open('')!, 'WAITS');
    space.dispose();
    return why;
  };
  assert.equal(await at('Riverside garden'), undefined);
  assert.equal(await at('neighbourhood://x', 'Riverside garden'), undefined);
  assert.match((await at('neighbourhood://x')) ?? '', /Waiting for what is in this space/);
});
