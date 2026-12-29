import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Guard, may, type Method, UNKNOWN, unknown, whoIs } from '../src/node/caller';
import type { Rpc } from '../src/node/rpc';

const cap = (domain: string, action: string): Guard => ({ kind: 'Cap', cap: { domain, action } });
const METHODS: Record<string, Method> = {
  'a.read': { params: 'Record<string, never>', result: 'x', read: true, guard: cap('a', 'READ') },
  'a.write': { params: 'X', result: 'x', guard: cap('a', 'CREATE') },
  'a.open': { params: 'X', result: 'x', guard: { kind: 'Open' } },
};
const asked = async (role: string, refusal?: string) => {
  const rpc = { url: 'http://127.0.0.1:1', call: async (type: string) => { if (type === 'session') return { role, did: 'did:me', operatorSource: null }; if (refusal) throw { code: 403, message: refusal }; return []; } };
  return whoIs(rpc as unknown as Rpc, 'session', METHODS);
};
const said = (can: string) => `you have capabilities: [Capability { with: Resource { domain: "a", pointers: ["*"] }, can: [${can}] }], expected: x`;

test('what a session holds decides what is offered', async () => {
  const c = await asked('app', said('"READ", "CREATE"'));
  assert.equal(unknown(c), false);
  assert.equal(may('a.write', METHODS['a.write'], c).open, true);
  assert.deepEqual(may('a.write', METHODS['a.write'], await asked('app', said('"READ"'))), { open: false, kind: 'not-allowed', what: 'needs a:CREATE', because: 'right' });
});

test('not known: nothing that writes, and why; reading may be tried', async () => {
  // The text of the refusal is another one day, or no read was refused at all.
  for (const c of [await asked('app', 'forbidden: a:READ'), await asked('tenant')]) {
    assert.equal(unknown(c), true);
    assert.deepEqual(may('a.write', METHODS['a.write'], c), { open: false, kind: 'not-known', what: UNKNOWN, because: 'unknown' });
    assert.equal(may('a.read', METHODS['a.read'], c).open, true);
  }
  const operator = await asked('operator');
  assert.deepEqual([unknown(operator), may('a.write', METHODS['a.write'], operator).open], [false, true]);
});
