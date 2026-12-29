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

test('who is online and was never listed for this call is put into it when heard in it, and one who was listed is taken at the list’s word', () => {
  let now = 0;
  const u = new Unlisted('room', () => 'did:me', () => now);
  type Agent = { did: string; status?: { data: { links: { data: { source: string; predicate: string; target: string } }[] } } };
  const link = (target: string) => ({ data: { source: 'did:a#d1', predicate: 'ad4m://session/in-call', target } });
  const old: Agent = { did: 'did:a', status: { data: { links: [link('the call before')] } } };
  const rooms = (all: Agent[]) => all.flatMap((a) => (a.status?.data.links ?? []).filter((l) => l.data.predicate === 'ad4m://session/in-call').map((l) => `${a.did} ${l.data.target}`));
  u.hear(said('did:a', 'room'));
  // The list is behind: it still says the call before.
  assert.deepEqual(rooms(u.add([old], () => false)), ['did:a the call before', 'did:a room']);
  assert.equal(old.status!.data.links.length, 1, 'what the list gave is not written into');
  // Now it says this one, and later that they left: that holds, whatever was heard.
  assert.deepEqual(rooms(u.add([{ did: 'did:a', status: { data: { links: [link('room')] } } }], () => false)), ['did:a room']);
  assert.deepEqual(rooms(u.add([old], () => false)), ['did:a the call before']);
  // Heard long ago and never listed: the list is behind no longer.
  u.hear(said('did:b', 'room'));
  now = 40_000;
  assert.deepEqual(rooms(u.add([{ did: 'did:b' } as Agent], () => false)).filter((r) => r.startsWith('did:b')), []);
});
