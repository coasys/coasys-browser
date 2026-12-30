import assert from 'node:assert/strict';
import { test } from 'node:test';
import { node as n, part, textOf, type Tree } from '../src/engine/tree';
import { Unread } from '../src/panels/unread';
import { Executor, LOOK, settle } from './executor';

const store = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const space = (...at: [string, string][]): Tree => n('NEIGHBOURHOOD', 'x', n('NEWS', null, ...at.map(([a, t]) => n('PLACE', a, n('AT', t), n('BY', 'did:other')))));

test('what was there before this device knew the space is not new, what comes after is, until it is read there', () => {
  const kept = store();
  let now = space(['', '2026-01-01T10:00:00.000Z']);
  const u = new Unread(kept, () => now, () => '2026-01-02T00:00:00.000Z');
  assert.equal(u.look('s'), false);
  assert.equal(u.is('s', ''), false);
  now = space(['', '2026-01-03T10:00:00.000Z'], ['t://1', '2026-01-03T11:00:00.000Z']);
  assert.equal(u.look('s'), true);
  assert.deepEqual([...u.places('s')], ['', 't://1']);
  assert.equal(u.saw('s', '', '2026-01-03T10:00:00.000Z'), true);
  assert.deepEqual([...u.places('s')], ['t://1'], 'each place by itself');
  assert.equal(u.saw('s', '', '2026-01-03T09:00:00.000Z'), false, 'reading further up takes nothing back');
  now = space(['', '2026-01-04T10:00:00.000Z'], ['t://1', '2026-01-03T11:00:00.000Z']);
  u.look('s');
  assert.equal(u.saw('s', '', '2026-01-03T10:00:00.000Z') && !u.is('s', ''), true, 'an answer to an old line stands further up, and is read with the chat');
  const later = new Unread(kept, () => now);
  later.look('s');
  assert.deepEqual([...later.places('s')], ['t://1'], 'it is kept on the device');
});
test('how many lines are new at a place, and since one read there', () => {
  let when = ['2026-01-03T12:00:00.000Z', '2026-01-03T11:00:00.000Z', '2026-01-01T10:00:00.000Z'];
  const news = (): Tree => n('NEIGHBOURHOOD', 'x', n('NEWS', null, n('PLACE', 't://1', n('AT', when[0]), n('BY', 'did:other'), ...when.map((w) => n('WHEN', w)))));
  const u = new Unread(store(), news, () => '2026-01-02T00:00:00.000Z');
  u.look('s');
  assert.equal(u.many('s', 't://1'), '2');
  u.saw('s', 't://1', when[0]);
  when = ['2026-01-04T10:00:00.000Z', ...when];
  u.look('s');
  assert.equal(u.many('s', 't://1'), '1');
  when = Array.from({ length: 21 }, (_, i) => `2026-01-05T10:00:${59 - i}.000Z`);
  assert.equal(u.many('s', 't://1'), '20+');
});
test('a store that is broken or full is no reason to stop', () => {
  const u = new Unread({ getItem: () => '{', setItem: () => { throw new Error('full'); } }, () => space(['', '2030-01-01T00:00:00.000Z']), () => '2026-01-01T00:00:00.000Z');
  u.look('s');
  assert.equal(u.is('s', ''), true);
});

test('a space says who else said something last, and at which of its things', async () => {
  const x = new Executor({ shared: true });
  x.put('Topic', 't://hedge', { title: 'Hedge' }, true);
  x.put('Comment', 'c://1', { text: 'One', topic: 't://hedge' }, true);
  x.space.open('');
  await settle(LOOK + 300);
  const news = () => part(x.space.open('')!, 'NEWS')![3].map((p) => [p[1], textOf(p, 'BY'), textOf(p, 'AT')]);
  assert.deepEqual(news().map((p) => p.slice(0, 2)), [['t://hedge', 'did:other']]);
  const [[, , before]] = news();
  x.put('Comment', 'c://2', { text: 'Two', topic: 't://hedge' });
  await settle(LOOK + 600);
  assert.ok(news()[0][2]! > before!);
  x.put('Topic', 't://mine', { title: 'Mine' }, true);
  x.put('Comment', 'c://3', { text: 'I say', topic: 't://mine', author: 'did:me' });
  await settle(LOOK + 600);
  assert.equal(news().length, 1, 'what I say myself is not new to me');
});
