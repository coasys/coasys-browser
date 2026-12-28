import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Unlisted } from '../src/ad4m/unlisted';

const said = (author: string, call: string, valid = true, device = 'd1') => ({ author, proof: { valid }, data: { links: [{ author, proof: { valid }, data: { source: JSON.stringify({ device, message: { v: 1, call, kind: 'beat' } }), predicate: 'ad4m://session/rtc' } }] } });
test('who speaks for the call and is not on the list is put on it, and nobody else', () => {
  let now = 0;
  const u = new Unlisted('room', () => 'did:me', () => now);
  u.hear(said('did:host', 'room'));
  u.hear(said('did:other', 'another room'));
  u.hear(said('did:forged', 'room', false));
  u.hear(said('did:me', 'room'));
  u.hear(said('did:listed', 'room'));
  u.hear({ data: {} });
  const all = u.add([{ did: 'did:listed' }], () => false) as { did: string; status?: { data: { links: { data: object }[] } } }[];
  assert.deepEqual(all.map((a) => a.did), ['did:listed', 'did:host']);
  assert.deepEqual(all[1].status!.data.links.map((l) => l.data), [{ source: 'did:host#d1', predicate: 'ad4m://session/in-call', target: 'room' }, { source: 'did:host#d1', predicate: 'ad4m://session/in-call-beat', target: 'room' }]);
  now = 60_000;
  assert.equal(u.add([], (p) => p === 'did:host#d1').length, 2);
  now = 100_000;
  assert.deepEqual(u.add([], () => false).map((a) => (a as { did: string }).did), ['did:host'], 'the one with a line stays, the silent one goes');
  now = 200_000;
  assert.deepEqual(u.add([], () => false), []);
});
