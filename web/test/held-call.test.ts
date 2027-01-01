import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ad4mSpace } from '../src/ad4m/space';
import { roomOf } from '../src/ad4m/we';
import { part, textOf, type Tree } from '../src/engine/tree';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const of = (cls: string, name: string) => ({ name, cls, parents: [], abstract: false, properties: [{ path: 'x#type', name: 'flag', has_value: cls }] });

test('a call pressed while the kinds are read again is begun when they are there, and the button stays meanwhile', async () => {
  const ops: { class: string }[][] = [];
  type Seen = (l: { source: string; predicate: string; target: string }) => void;
  const seen = new Set<Seen>();
  const link: Seen = (l) => seen.forEach((f) => f(l));
  let asked = 0;
  const writer = { shapes: () => true, may: () => ({ open: true }), knows: () => true, renames: () => false, members: async () => [], online: async () => [], broadcast: async () => true, hear: () => () => {},
    // What a space can carry is known a moment after its kinds.
    carries: async () => (asked++, await wait(150), ['signals']), write: async (_: string, list: never[]) => void ops.push(list), finder: () => ({ overlays: async () => [], lacks: async () => '' }) };
  const reader = { me: 'did:me', onGap: () => () => {}, profile: () => null, watch: (_: string, f: Seen) => (seen.add(f), () => seen.delete(f)), shapes: async () => (await wait(60), [of('we://CollectionBlock', 'CollectionBlock'), of('we://TextBlock', 'TextBlock')]),
    flows: async () => [], kinds: async () => ({ all: 2, unchecked: 0 }), query: async () => ({ rows: [], total: 0 }), links: async () => [], spaceName: async () => undefined, spaceLook: async () => undefined, classesOf: async () => ({}) };
  const space = new Ad4mSpace(reader as never, { uuid: 'u', name: 'x', sharedUrl: 'neighbourhood://x' }, () => {}, writer as never);
  const calls = () => (part(space.open('')!, 'CAN')?.[3] ?? []).some((a) => textOf(a, 'NAME') === 'call');
  space.open('');
  await wait(500);
  assert.ok(calls(), 'there is a call to begin');
  // The node tells of the shapes once more, as it does after a space was shared.
  link({ source: 's', predicate: 'sh://path', target: 't' });
  const leaf = (s: string, v: string): Tree => [s, v, false, []];
  const receipt = space.act(['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', ''), leaf('ARG', 'call'), ['ARG', null, false, [['OBJECT', null, false, [['ENTRY', null, false, [leaf('NAME', 'participants'), ['LIST', null, false, [leaf('VALUE', 'did:me')]]]]]]]]]]]]);
  assert.equal(receipt[0], 'RECEIPT');
  for (let i = 0; i < 12; i++) { await wait(40); assert.ok(calls(), 'the button does not go away while they are read'); }
  await wait(300);
  assert.equal(ops.flat().filter((o) => o.class === 'we://CollectionBlock').length, 1, JSON.stringify(space.open('')![3].filter((c) => c[0] === 'LAST')));
  assert.ok(asked >= 2);
  space.dispose();
});

test('the room of a call has the same name for who begins it and who comes to it, also when its record can not be read yet', async () => {
  let there = false;
  const writer = { shapes: () => true, may: () => ({ open: true }), knows: () => true, renames: () => false, members: async () => [], online: async () => [], broadcast: async () => true, hear: () => () => {}, carries: async () => ['signals'], finder: () => ({ overlays: async () => [], lacks: async () => '' }) };
  const reader = { me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {}, shapes: async () => [of('we://CollectionBlock', 'CollectionBlock'), of('we://TextBlock', 'TextBlock')],
    flows: async () => [], kinds: async () => ({ all: 2, unchecked: 0 }), query: async () => ({ rows: [], total: 0 }), links: async () => [], spaceName: async () => undefined, spaceLook: async () => undefined, classesOf: async () => (there ? { 'x:call': ['we://CollectionBlock'] } : {}) };
  const space = new Ad4mSpace(reader as never, { uuid: 'u', name: 'x', sharedUrl: 'neighbourhood://x' }, () => {}, writer as never);
  space.open('');
  await wait(300);
  const early = roomOf(await space.callKind('x:call'), 'x:call');
  there = true;
  assert.equal(early, 'call:x:call');
  assert.equal(roomOf(await space.callKind('x:call'), 'x:call'), early);
  space.dispose();
});

test('a host that gave no answer about who it serves is asked again, and what it said holds meanwhile', async () => {
  const answers: (boolean | undefined)[] = [undefined, true];
  let asked = 0;
  const writer = { shapes: () => true, may: () => ({ open: true }), knows: () => true, renames: () => false, members: async () => [], online: async () => [], broadcast: async () => true, hear: () => () => {}, carries: async () => ['signals', 'relay'], finder: () => ({ overlays: async () => [], lacks: async () => '' }),
    serves: async () => { const a = answers[asked++]; await wait(20); if (a === undefined) throw { code: 503, message: 'busy' }; return a; } };
  const reader = { me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {}, shapes: async () => [of('we://CollectionBlock', 'CollectionBlock')], flows: async () => [], kinds: async () => ({ all: 1, unchecked: 0 }), query: async () => ({ rows: [], total: 0 }), links: async () => [], spaceName: async () => undefined, spaceLook: async () => undefined, classesOf: async () => ({}) };
  const space = new Ad4mSpace(reader as never, { uuid: 'u', name: 'x', sharedUrl: 'neighbourhood://x' }, () => {}, writer as never);
  const said = () => part(space.open('serves:["did:me"]')!, 'SERVED')?.[1];
  said();
  await wait(60);
  assert.equal(said(), undefined, 'no answer is not a no');
  assert.equal(asked, 1, 'and it is not asked all the time');
  await wait(2100);
  said();
  await wait(60);
  assert.equal(said(), true);
  assert.equal(asked, 2);
  space.dispose();
});
