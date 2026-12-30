import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ad4mSpace } from '../src/ad4m/space';
import type { Tree } from '../src/engine/tree';

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('what was spoken in a call is not counted or listed among the texts of the place, unless somebody asks for it', async () => {
  const asked: { where?: unknown; count?: boolean }[] = [];
  const text = { name: 'TextBlock', cls: 'we://TextBlock', parents: [], abstract: false, properties: [{ path: 'x#type', name: 'flag', has_value: 'we://TextBlock' }, { path: 'we://text', name: 'text', datatype: 'xsd:string', max_count: 1 }, { path: 'we://source', name: 'source', datatype: 'http://www.w3.org/2001/XMLSchema#string', max_count: 1 }] };
  const reader = { me: 'did:me', onGap: () => () => {}, profile: () => null, watch: () => () => {}, shapes: async () => [text], flows: async () => [], kinds: async () => ({ all: 1, unchecked: 0 }),
    query: async (_: string, cls: string, q: never) => (cls === 'we://TextBlock' && asked.push(q), { rows: [], total: 0 }), links: async () => [], spaceName: async () => undefined, spaceLook: async () => undefined, classesOf: async () => ({}) };
  const space = new Ad4mSpace(reader as never, { uuid: 'u', name: 'x', sharedUrl: null } as never, () => {}, undefined as never);
  space.open('');
  await wait(100);
  space.open('');
  space.open('TextBlock');
  space.open('TextBlock', n('ASK', null, n('WHERE', null, n('OBJECT', null, n('ENTRY', null, n('NAME', 'source'), n('VALUE', 'spoken'))))));
  await wait(100);
  const no = { NOT: { source: 'spoken' } };
  assert.ok(asked.length >= 3, JSON.stringify(asked));
  assert.deepEqual(asked[0].where, no, 'the count');
  assert.deepEqual(asked.find((q) => !q.count)?.where ?? no, no);
  assert.ok(asked.some((q) => JSON.stringify(q.where) === '{"source":"spoken"}'), JSON.stringify(asked));
  space.dispose();
});
