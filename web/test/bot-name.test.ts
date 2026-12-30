import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textOf } from '../src/tree';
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
