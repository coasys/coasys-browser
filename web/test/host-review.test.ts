/**
 * Review of host mode (PR 11). Each test names the behaviour Data asked for.
 * The first one fails until "Add public address" keeps this computer's own addresses.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { actOn } from '../src/node/hostAct.ts';

type Tree = [string, string | number | boolean | null, boolean, Tree[]];
const leaf = (symbol: string, value: Tree[1] = null): Tree => [symbol, value, false, []];

function emit(name: string, values: Record<string, string | boolean> = {}): Tree {
  const entries = Object.entries(values).map((pair): Tree => ['ENTRY', null, false, [leaf('NAME', pair[0]), leaf('VALUE', pair[1])]]);
  return ['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', 'HostScreen/-'), leaf('ARG', name), ['ARG', null, false, [['OBJECT', null, false, entries]]]]]]];
}

test('add public address keeps this computer’s own addresses and refuses an empty field', async () => {
  const sent: { type: string; params: { set?: { public_origins?: string[] }; unset?: string[] } }[] = [];
  const call = async (type: string, params: Record<string, unknown> = {}) => {
    sent.push({ type, params: params as { set?: { public_origins?: string[] }; unset?: string[] } });
    if (type === 'runtime.config') return { values: { public_origins: ['http://127.0.0.1:12000'] } };
    if (type === 'runtime.setConfig') return { refused: [] };
    return null;
  };
  actOn(call, emit('setAddress', { address: 'https://host.example:12001' }), undefined, { url: 'http://127.0.0.1:12000' });
  await new Promise((done) => setTimeout(done, 40));
  const write = sent.find((row) => row.type === 'runtime.setConfig');
  const origins = write?.params.set?.public_origins ?? [];
  assert.deepEqual(origins, ['https://host.example:12001', 'http://127.0.0.1:12000', 'http://localhost:12000', 'http://[::1]:12000']);
  const before = sent.filter((row) => row.type === 'runtime.setConfig').length;
  const empty = actOn(call, emit('setAddress', { address: '  ' }));
  assert.equal(empty[0], 'REFUSAL');
  assert.equal(sent.filter((row) => row.type === 'runtime.setConfig').length, before);
});
