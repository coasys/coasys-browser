import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addRelay, minted, relayRows, relayUrls, relayWords, removeRelay } from '../src/node/relay';

test('an address as somebody types it, and nothing that holds a password', () => {
  assert.deepEqual(relayUrls('turn.example.org'), ['turn:turn.example.org:3478?transport=udp', 'turn:turn.example.org:3478?transport=tcp']);
  assert.deepEqual(relayUrls(' turns:Turn.example.org '), ['turns:turn.example.org:5349?transport=tcp']);
  assert.deepEqual(relayUrls('turn.example.org:443'), ['turns:turn.example.org:443?transport=tcp']);
  assert.deepEqual(relayUrls('turn:10.0.0.1:99?transport=udp'), ['turn:10.0.0.1:99?transport=udp']);
  for (const x of ['', 'https://a.b', 'me:secret@turn.example.org', 'a b', 'turn.example.org:99999']) assert.throws(() => relayUrls(x), (e: { message: string }) => !/secret/.test(e.message) && /no address/.test(e.message));
});
test('the word for a shared password is the one the node makes', async () => {
  const { username, credential } = await minted('ad4m-test-turn-secret', 0);
  assert.equal(username, '600:try');
  const { createHmac } = await import('node:crypto');
  assert.equal(credential, createHmac('sha1', 'ad4m-test-turn-secret').update(username).digest('base64'));
});
test('the password goes into the setting of the node, and is in nothing that is shown, answered or refused', async () => {
  let list: unknown[] | undefined = [{ urls: ['stun:s.example.org'] }];
  let refuse = '';
  const sent: string[] = [];
  const o = { rpc: { call: async (type: string, p: { set?: Record<string, unknown[]>; unset?: string[] } = {}) => { sent.push(type); if (type === 'runtime.config') return { values: { sfu_ice_servers: list }, restartPending: sent.length > 2 }; if (refuse) return { refused: [{ key: 'x', reason: refuse, detail: 'hunter2 is bad' }] }; list = p.set?.sfu_ice_servers; return { refused: [] }; } }, kept: new Map() } as never;
  const shown = [await addRelay(o, { address: 'turn.example.org', name: 'ann', password: 'hunter2' }), await addRelay(o, { address: 'b.example.org', name: '', password: 'hunter2' }), await relayRows(o)];
  assert.deepEqual(list, [{ urls: ['stun:s.example.org'] }, { urls: relayUrls('turn.example.org'), username: 'ann', credential: 'hunter2' }, { urls: relayUrls('b.example.org'), secret: 'hunter2' }]);
  assert.equal((shown[2] as unknown[]).length, 2, 'what is no relay is not shown, and stays');
  assert.doesNotMatch(JSON.stringify(shown), /hunter2/);
  refuse = 'invalid';
  await assert.rejects(addRelay(o, { address: 'c.example.org', name: 'x', password: 'hunter2' }), (e: { message: string }) => !/hunter2/.test(e.message));
  refuse = '';
  await removeRelay(o, {}, (shown[2] as Record<string, unknown>[])[0]);
  assert.equal(list!.length, 2);
});
test('how a try went, in words', () => {
  assert.equal(relayWords({ answered: 300, passed: true, codes: [] }).good, true);
  assert.match(relayWords({ answered: 0, passed: false, codes: [701, 401] }).words, /did not take the name or the password/);
  assert.match(relayWords({ answered: 0, passed: false, codes: [701] }).words, /did not answer/);
});
