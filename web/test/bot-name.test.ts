import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textOf } from '../src/engine/tree';
import { Executor } from './executor';

const profile = (name: string) => ({ name, about: '', bot: false });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** The name on that person's record, once a profile that was asked for has come back. */
const nameAt = async (x: Executor, did: string): Promise<string | undefined> => {
  for (let i = 0; i < 40; i++) {
    const n = textOf(x.space.open(did)!, 'NAME');
    if (n) return n;
    await wait(15);
  }
  return textOf(x.space.open(did)!, 'NAME');
};

test('a bot of a person is named from the device key that speaks for them', async () => {
  const scid = 'did:scid:coasys:1:mira';
  const key = 'did:key:mira';
  const bot = 'did:key:data';
  const x = new Executor();
  x.profiles.set(key, profile('Mira'));
  x.profiles.set(bot, profile('Data'));
  // The bot's link comes first. Its key must not become the name.
  x.judged = [
    { source: 'beans', predicate: 't://text', target: 'ready', author: bot, at: '2026-01-01T00:00:01.000Z', verdict: { kind: 'valid' }, person: scid, byBot: true },
    { source: 'hi', predicate: 't://text', target: 'morning', author: key, at: '2026-01-01T00:00:00.000Z', verdict: { kind: 'valid' }, person: scid },
  ];
  assert.equal(await nameAt(x, scid), 'Mira');
  assert.equal(await nameAt(x, bot), 'Data');
});

test('the signed-in host names its own did from its device profile', async () => {
  const scid = 'did:scid:coasys:1:mira';
  const x = new Executor({ identity: scid });
  x.profiles.set('did:me', profile('Mira'));
  assert.equal(await nameAt(x, scid), 'Mira');
});

// Anybody who can write can name a field as they like. What a thing says about itself is not the host's verdict.
test('fields of a space named like a verdict do not make anybody a bot', async () => {
  const x = new Executor();
  x.shapes = x.shapes.map((s) => (s.name !== 'Topic' ? s : { ...s, properties: [...s.properties, ...['BOT_OF', 'person', 'byBot', 'verdict'].map((name) => ({ path: `t://${name}`, name, writable: true, max_count: 1 }))] }));
  x.rows.set('forged', { id: 'forged', cls: 't://Topic', title: 'Forged', author: 'did:key:alice', createdAt: '2026-01-01T00:00:00.000Z', BOT_OF: 'did:scid:coasys:1:eve', person: 'did:scid:coasys:1:eve', byBot: true, verdict: { kind: 'valid' } });
  for (let i = 0; i < 60 && !textOf(x.space.open('forged')!, 'title'); i++) await wait(15);
  assert.equal(textOf(x.space.open('forged')!, 'title'), 'Forged', 'the thing has been read');
  assert.equal(textOf(x.space.open('forged')!, 'BOT_OF'), undefined);
});

test('every link of a space is read for verdicts once, and not again for a new kind', async () => {
  const x = new Executor();
  let reads = 0;
  Object.defineProperty(x, 'judged', { get: () => (reads++, []) });
  x.space.open('');
  await wait(80);
  const first = reads;
  assert.ok(first >= 1, 'read when the space was opened');
  x.shape();
  await wait(80);
  x.space.open('');
  await wait(400);
  assert.equal(reads, first);
});
