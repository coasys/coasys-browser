import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { keepServers, noWay, ownServers, serverOf, withOwn } from '../src/ice';

let kept: Record<string, string> = {};
Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v), removeItem: (k: string) => void delete kept[k] } });
beforeEach(() => void (kept = {}));
const turn = { address: 'turn:turn.example.org:3478', name: 'ann', password: 'hunter2' };
const both = ['turn:turn.example.org:3478?transport=udp', 'turn:turn.example.org:3478?transport=tcp'];

test('an address, or several of them, in the form the browser takes', () => {
  assert.deepEqual(serverOf(turn), { urls: both, username: 'ann', credential: 'hunter2' });
  assert.deepEqual(serverOf({ address: 'STUN:Stun.example.org', name: 'x', password: 'y' }), { urls: ['stun:stun.example.org:3478'] });
  assert.deepEqual(serverOf({ ...turn, address: 'stun:a.example.org:1, turns:b.example.org\nturn:c.example.org:9?transport=udp' }).urls, ['stun:a.example.org:1', 'turns:b.example.org:5349?transport=tcp', 'turn:c.example.org:9?transport=udp']);
});
test('what is not right is refused with a sentence that repeats nothing of it, and what was kept stays', () => {
  keepServers([turn]);
  for (const address of ['', 'https://a.b', 'turn:ann:hunter2@turn.example.org', 'stun:a.b:99999', 'stun:a.b?x=1', 'stun:', 'turn:a.b:0', 'turn:ok.example.org http://hunter2']) assert.throws(() => keepServers([{ ...turn, address }]), (e: Error) => /address/.test(e.message) && !/hunter2/.test(e.message), address);
  for (const less of [{ name: '' }, { password: ' ' }]) assert.throws(() => keepServers([{ ...turn, ...less }]), /asks for a name and a password/);
  assert.throws(() => keepServers(Array.from({ length: 11 }, () => turn)), /more addresses/);
  assert.deepEqual(ownServers(), [turn]);
});
test('one key keeps them, and it is gone with the last one', () => {
  keepServers([{ address: ' turn:turn.example.org:3478 ', name: ' ann', password: 'hunter2 ' }]);
  assert.equal(Object.keys(kept).length, 1);
  assert.deepEqual(ownServers(), [turn]);
  keepServers([]);
  assert.deepEqual(kept, {});
});
test('something broken in the storage stops no call', () => {
  keepServers([turn]);
  const [key] = Object.keys(kept);
  for (const text of ['{', '3', 'null', '[null]']) { kept[key] = text; assert.deepEqual(ownServers(), [], text); }
  kept[key] = JSON.stringify([{ address: 'http://x' }, turn]);
  assert.deepEqual(ownServers(), [turn]);
});
test('a call takes them beside those of the node, and without them all is as it was', () => {
  const node = { mode: 'mesh' as const, fallback: 'mesh' as const, maxMeshParticipants: 4, iceServers: [{ urls: ['stun:node.example.org'] }] };
  assert.equal(withOwn(node), node);
  assert.equal(withOwn(undefined), undefined);
  keepServers([turn]);
  assert.deepEqual(withOwn(node), { ...node, iceServers: [serverOf(turn), ...node.iceServers] });
  assert.deepEqual(withOwn({ ...node, iceServers: [] })!.iceServers.flatMap((s) => s.urls).map((u) => u.split(':')[0]), ['turn', 'turn', 'stun', 'stun'], 'the public STUN stays beside a TURN');
  assert.equal(withOwn(undefined)!.iceServers.length, 2);
  keepServers([{ address: 'stun:own.example.org', name: '', password: '' }]);
  assert.deepEqual(withOwn(undefined)!.iceServers, [{ urls: ['stun:own.example.org:3478'] }], 'a STUN of one’s own takes the place of the public one');
});
test('the sentence that says there is no way leads to them', () => {
  assert.match(noWay('Yuki', 'mesh', false), /your node has no relay.*A relay at one of you is enough.*“Connection”/);
  assert.match(noWay('Yuki', 'mesh', true), /the relay of your node did not help.*“Connection”/);
  keepServers([turn]);
  assert.match(noWay('Yuki', 'mesh', true), /your own TURN server did not help. .*Try it under “Connection”/);
  assert.doesNotMatch(noWay('Yuki', 'relay', false), /Connection/);
});
