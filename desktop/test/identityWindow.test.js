import assert from 'node:assert/strict';
import test from 'node:test';

import { createIdentity, isIdentityStep } from '../electron/we/identityWindow.js';

const address = { kind: 'address', url: 'https://host.example' };

test('a hosted device is added with a host, and the secret of an invite link when one was pasted', () => {
  assert.equal(isIdentityStep({ kind: 'add-hosted-device', host: address }), true);
  assert.equal(isIdentityStep({ kind: 'add-hosted-device', host: address, invite: 'abc-DEF_1' }), true);
  assert.equal(isIdentityStep({ kind: 'add-hosted-device', host: { kind: 'coasys' } }), true);
  for (const invite of [1, null, {}, ['abc']]) assert.equal(isIdentityStep({ kind: 'add-hosted-device', host: address, invite }), false, JSON.stringify(invite));
  assert.equal(isIdentityStep({ kind: 'add-hosted-device', invite: 'abc' }), false, 'no host');
  assert.equal(isIdentityStep({ kind: 'add-hosted-device', host: { kind: 'address' } }), false, 'a host with no address');
});

test('custody starts the step as it was asked for, the invite with it', async () => {
  const calls = [];
  let closed;
  const identity = createIdentity({
    custody: () => ({ call: async (method, params) => (calls.push([method, params]), { screen: { screen: 'host-joining' }, outcome: null }) }),
    openWindow: ({ onClosed }) => ((closed = onClosed), { isDestroyed: () => false, focus() {}, close() {} }),
  });
  const step = { kind: 'add-hosted-device', host: address, invite: 'abc-DEF_1' };
  const ended = identity.open(step);
  await identity.start();
  assert.deepEqual(calls, [['start', { step }]]);
  closed();
  assert.equal(await ended, 'cancelled');
  await assert.rejects(identity.open({ ...step, invite: 7 }), /not an identity step/);
});
