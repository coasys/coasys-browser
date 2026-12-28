import assert from 'node:assert/strict';
import test from 'node:test';

import { bytes, counters, inviteLink, near, publicAddress } from '../src/node/host.ts';

test('the counters of a node are added up over what they are counted for', () => {
  const c = counters('# HELP ad4m_x a\n# TYPE ad4m_x counter\nad4m_x{perspective="p{1}"} 4\nad4m_x{perspective="p2"} 1.5\nad4m_open 3\nother 9\n');
  assert.deepEqual(c, { ad4m_x: 5.5, ad4m_open: 3 });
});
test('an address for others is https, and the node itself', () => {
  assert.equal(publicAddress(' host.example:12001 '), 'https://host.example:12001');
  assert.equal(publicAddress('wss://host.example/api/v1/ws'), 'https://host.example');
  for (const bad of ['http://host.example', 'https://a:b@host.example', 'https://host.example/x', 'https://host.example/?a=1', 'https://', 'ftp://host.example']) assert.throws(() => publicAddress(bad), (e: { code: number }) => e.code === 400, bad);
});
test('what is only in the house is known by how it is written', () => {
  for (const n of ['localhost', '127.0.0.1', '[::1]', '192.168.1.4', '10.0.0.1', '172.20.0.1', '100.100.1.1', 'miguel', 'miguel.local', 'a.ts.net']) assert.equal(near(n), true, n);
  for (const n of ['host.example', '8.8.8.8', '172.32.0.1', '100.128.0.1']) assert.equal(near(n), false, n);
});
test('an invitation keeps the host and the secret behind the #', () => {
  const url = new URL(inviteLink('https://host.example:12001', 'a-b_c'));
  assert.equal(url.pathname + url.search, '/invite');
  assert.deepEqual(Object.fromEntries(new URLSearchParams(url.hash.slice(1))), { host: 'https://host.example:12001', secret: 'a-b_c' });
});
test('sizes in words', () => assert.deepEqual([bytes(0), bytes(730_000), bytes(251e6), bytes(27.6e9)], ['0 KB', '730 KB', '251 MB', '27.6 GB']));
