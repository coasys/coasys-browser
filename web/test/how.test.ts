import test from 'node:test';
import assert from 'node:assert/strict';
import { hide, HIDDEN } from '../src/how/hide';
import { howOf, openOf, runs } from '../src/how/words';
import { MOST, shown, spots } from '../src/how/ring';
import { overParts } from '../src/node/links';

const NOW = new Date(2026, 11, 29, 15, 0).getTime();
const AT = new Date(2026, 11, 29, 14, 2).getTime();
const server = { way: 'server' as const, name: 'server-link-language', host: 'links.example.org' };
const hc = { way: 'holochain' as const, name: 'perspective-diff-sync', host: '' };

test('in step, and what waits to go out', () => {
  assert.equal(howOf({ sync: { lastAt: NOW } }, server, 'in-order', NOW).mood, 'ok');
  const w = howOf({ sync: { lastAt: NOW }, outbound: { queuedDiffs: 3 } }, server, 'in-order', NOW);
  assert.deepEqual([w.mood, w.say], ['busy', '3 changes of yours wait to go out.']);
  assert.equal(howOf({ outbound: { queuedDiffs: 1 } }, hc, 'in-order', NOW).say, '1 change of yours waits to go out.');
});
test('a sync that runs again with nothing new is no movement', () => {
  assert.equal(howOf({ sync: { lastAt: NOW - 1, nextAt: NOW + 5000 }, language: { inFlight: 1, report: { cursor: 9, roomHead: 9 } } }, server, 'in-order', NOW).mood, 'ok');
});
test('how far it has come is said only where the language says it', () => {
  assert.match(howOf({ language: { report: { cursor: 214, roomHead: 380 } } }, server, 'coming', NOW).say, /214 of 380/);
  const h = howOf({}, hc, 'coming', NOW);
  assert.equal(h.mood, 'busy');
  assert.ok(!/\d/.test(h.say) && h.more.some((m) => /nobody says/.test(m)));
});
test('a server that does not answer, since when, and what waits for it', () => {
  const h = howOf({ sync: { lastAt: AT, lastErrorAt: NOW - 1, lastError: 'error sending request: connection refused' }, outbound: { queuedDiffs: 2 } }, server, 'coming', NOW);
  assert.deepEqual([h.mood, h.say], ['off', 'The server has not answered since 14:02.']);
  assert.ok(h.more.some((m) => /2 changes of yours wait to go out, as soon/.test(m)));
  assert.equal(howOf({ sync: { lastErrorAt: 5, lastError: 'fetch failed' } }, server, 'coming', NOW).say, 'The server does not answer.');
  // Somebody who said no has answered. And over Holochain there is no server to blame.
  assert.doesNotMatch(howOf({ sync: { lastErrorAt: 5, lastError: 'not a member' } }, server, '', NOW).say, /server/);
  assert.doesNotMatch(howOf({ sync: { lastErrorAt: 5, lastError: 'network error' } }, hc, '', NOW).say, /server/);
});
test('what is not known is not said', () => {
  assert.equal(howOf(undefined, undefined, '', NOW).mood, 'none');
  assert.deepEqual(openOf(undefined).shut, []);
  assert.equal(runs({ ...server, host: 'links.example.org:443' }), 'who runs it is not known here');
  assert.equal(runs({ ...server, host: 'links.coasys.org' }), 'run by Coasys');
  assert.equal(runs({ ...server, host: 'notcoasys.org' }), 'who runs it is not known here');
});
test('the parts of a language: server, Holochain, unknown', () => {
  assert.deepEqual(overParts({ name: 'x links', templateAppliedParams: '{"SERVER_URL":"https://links.example.org/a","UID":"u"}' }, { name: 'server-link-language', possibleTemplateParams: ['SERVER_URL', 'UID'] }), server);
  assert.equal(overParts({ name: 'x links' }, { name: 'perspective-diff-sync', possibleTemplateParams: ['uid'] }).way, 'holochain');
  assert.deepEqual(overParts({ name: 'x links' }, { name: 'Tide pool sync', possibleTemplateParams: ['uid'] }), { way: 'unknown', name: 'Tide pool sync', host: '' });
});

// ---- nothing secret on the page ----
const JWT = 'eyJhbGciOiJFZERTQSJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJlLXNpZ25hdHVyZQ';
const KEY = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';
for (const [what, line, secret] of [
  ['a bearer', `GET https://links.example.org Authorization: Bearer abc.def-123`, 'abc.def-123'],
  ['a signed token', `auth ok ${JWT} go`, 'c2lnbmF0dXJl'],
  ['a token in an address', 'ws open wss://links.example.org/ws?token=s3cr3t-value&room=1', 's3cr3t-value'],
  ['a token in JSON', '{"accessToken":"s3cr3t value","ok":true}', 's3cr3t value'],
  ['JSON within a string', 'body "{\\"token\\":\\"s3cr3tvalue\\"}"', 's3cr3tvalue'],
  ['a password', "login password='open sesame'", 'open sesame'],
  ['a room key by its name', 'roomKey: AAECAwQ=', 'AAECAwQ='],
  ['a key without a name', `opened ${KEY}`, KEY],
  ['the words of a phrase', 'mnemonic: apple river stone cloud', 'river'],
  ['a password in an address', 'https://ada:hunter2@links.example.org/x', 'hunter2'],
  ['an invitation', 'joined neighbourhood://QmzABC123 now', 'QmzABC123'],
  ['the room', 'init complete: did=did:key:z6Mk1, uid=5f2c-77aa', '5f2c-77aa'],
  ['a cookie', 'set-cookie: sid=abcdef; Path=/', 'abcdef'],
] as const) test(`hidden: ${what}`, () => { const out = hide(line); assert.ok(!out.includes(secret), out); });
test('what helps stays: sentences, times, addresses of languages and people', () => {
  for (const s of ['[server-link-language] render: snapshot at sequence 380 loaded in 2 page(s)', 'token error', 'failed to get token for WS auth: timeout', 'did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK', 'language QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG']) assert.equal(hide(s), s);
  assert.ok(hide('password=x').includes(HIDDEN));
});

test('who stands on the ring: those here now, no more than fit, and each at a spot of their own', () => {
  const all = Array.from({ length: 19 }, (_, i) => ({ did: `d${String(i).padStart(2, '0')}`, name: 'x', hue: 0, on: i > 15 }));
  const s = shown(all);
  assert.equal(s.faces.length, MOST);
  assert.equal(s.more, 19 - MOST);
  assert.equal(s.faces.filter((f) => f.on).length, 3);
  const at = spots(8);
  for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.17, JSON.stringify([a, b]));
});
