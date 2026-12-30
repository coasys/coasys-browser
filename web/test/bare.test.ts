import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ad4mSpace } from '../src/ad4m/space';
import { offered } from '../src/engine/can';
import { part, textOf } from '../src/engine/tree';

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
  const reader = (name?: string) => ({ me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {}, spaceName: async () => ({ name }), spaceLook: async () => undefined, shapes: async () => [], flows: async () => [], kinds: async () => ({ all: 0, unchecked: 0 }), query: async () => ({ rows: [], total: 0 }), links: async () => [] });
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

test('who joined and has nothing of the place yet is not offered to begin its kinds, also when the node says that it is in step', async () => {
  let come = false;
  const writer = { may: () => ({ open: true }), knows: () => false, renames: () => false, shapes: () => true, carries: async () => ['signals'] };
  const reader = { me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {}, spaceName: async () => ({ name: come ? 'Plan' : undefined }), spaceLook: async () => undefined, shapes: async () => [], flows: async () => [], kinds: async () => ({ all: 0, unchecked: 0 }), query: async () => ({ rows: [], total: 0 }), links: async () => [] };
  const begins = async (author: string, name = 'neighbourhood://x') => {
    const space = new Ad4mSpace(reader as never, { uuid: 'u', name, sharedUrl: 'neighbourhood://x', state: 'SYNCED', author } as never, () => {}, writer as never);
    space.open('');
    await new Promise((r) => setTimeout(r, 200));
    const tree = space.open('')!;
    space.dispose();
    return { begins: offered(tree).some((a) => a.name === 'begin-talk'), waits: Boolean(part(part(tree, 'SHOWS')!, 'PENDING')) };
  };
  assert.deepEqual(await begins('did:other'), { begins: false, waits: true });
  assert.deepEqual(await begins('did:me'), { begins: true, waits: false }, 'who made it');
  come = true;
  assert.deepEqual(await begins('did:other', 'Plan'), { begins: true, waits: false }, 'it has come, and there are no kinds in it');
});

test('nothing has come after a long time: the place is still on its way while this node has met nobody of it', async (t) => {
  let members: string[] = [];
  const writer = { may: () => ({ open: true }), knows: () => true, renames: () => false, shapes: () => true, carries: async () => ['signals'], members: async () => members, online: async () => [], broadcast: async () => true, hear: () => () => {} };
  const reader = { me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {}, spaceName: async () => undefined, spaceLook: async () => undefined, shapes: async () => [], flows: async () => [], kinds: async () => ({ all: 0, unchecked: 0 }), query: async () => ({ rows: [], total: 0 }), links: async () => [] };
  const real = Date.now;
  t.after(() => { Date.now = real; });
  const begins = async () => {
    Date.now = real;
    const space = new Ad4mSpace(reader as never, { uuid: 'u', name: 'neighbourhood://x', sharedUrl: 'neighbourhood://x', state: 'SYNCED', author: 'did:other' } as never, () => {}, writer as never);
    space.open('');
    space.open('people:');
    await new Promise((r) => setTimeout(r, 200));
    Date.now = () => real() + 100_000;
    // As the open page does it, till it looks again by itself.
    for (let i = 0; i < 45; i++) { space.open(''); await new Promise((r) => setTimeout(r, 100)); }
    const yes = offered(space.open('')!).some((a) => a.name === 'begin-talk');
    space.dispose();
    return yes;
  };
  assert.equal(await begins(), false, 'nobody met');
  members = ['did:other'];
  assert.equal(await begins(), true, 'somebody was met, and there is nothing in it');
});
