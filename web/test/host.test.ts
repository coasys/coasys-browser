import assert from 'node:assert/strict';
import test from 'node:test';

import { NOUNS } from '../src/node/description.ts';
import { DEEDS, READS } from '../src/node/own.ts';
import { bytes, counters, HOST_DEEDS, HOST_READS, inviteLink, inviteState, looksLikeInvite, near, publicAddress, readInvite } from '../src/node/host.ts';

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

test('an invite link is read back to its host and secret, in the form the host CLI writes it too', () => {
  assert.deepEqual(readInvite(inviteLink('https://host.example:12001', 'a-b_c')), { host: 'https://host.example:12001', secret: 'a-b_c' });
  // `ad4m host invite create` and WE write the host unescaped.
  assert.deepEqual(readInvite(' https://coasys.id/invite#host=https://h.example&secret=abc '), { host: 'https://h.example', secret: 'abc' });
  assert.deepEqual(readInvite('https://coasys.id/invite/#secret=abc&host=https%3A%2F%2Fh.example%2Fapi%2Fv1%2Fws'), { host: 'https://h.example', secret: 'abc' });
  assert.deepEqual(readInvite('https://coasys.id/invite#host=http%3A%2F%2F127.0.0.1%3A12000&secret=abc'), { host: 'http://127.0.0.1:12000', secret: 'abc' }, 'this computer may be plain');
  for (const bad of [
    'https://coasys.id/invite#host=https%3A%2F%2Fh.example', 'https://coasys.id/invite#secret=abc', 'https://coasys.id/invite?host=https%3A%2F%2Fh.example#secret=abc',
    'https://coasys.id/invite#host=http%3A%2F%2Fh.example&secret=abc', 'https://coasys.id/invite#host=https%3A%2F%2Fa%3Ab%40h.example&secret=abc', 'https://coasys.id/invite#host=https%3A%2F%2Fh.example&secret=has%20space',
    'https://coasys.id/i#abc', 'h.example', '',
  ]) assert.equal(readInvite(bad), undefined, bad);
  assert.equal(looksLikeInvite('https://coasys.id/invite#host=x'), true);
  for (const no of ['h.example', 'https://h.example', 'https://coasys.id/invites', 'ftp://coasys.id/invite']) assert.equal(looksLikeInvite(no), false, no);
});
test('an invite is cancelled, used, expired or open, in that order', () => {
  const now = 1_000_000_000_000;
  const i = { id: 'i', createdAt: 1, expiresAt: now / 1000 + 60, revoked: false, usedBy: null };
  assert.equal(inviteState(i, now), 'Open');
  assert.equal(inviteState({ ...i, expiresAt: now / 1000 }, now), 'Expired');
  assert.equal(inviteState({ ...i, usedBy: 'tenant-1', expiresAt: 1 }, now), 'Used');
  assert.equal(inviteState({ ...i, usedBy: 'tenant-1', revoked: true }, now), 'Cancelled');
});
/** An `Own` whose executor answers `host.*` from a list of invites, as `rpc_host.rs` does. */
function hostOf(list: Record<string, unknown>[], origins?: string[]) {
  const calls: [string, unknown][] = [];
  const o = { rpc: { url: 'http://127.0.0.1:12000', call: async (type: string, p?: Record<string, unknown>) => {
    calls.push([type, p]);
    if (type === 'runtime.config') return { values: { public_origins: origins }, restartPending: false };
    if (type === 'host.listInvites') return list;
    if (type === 'host.createInvite') return { inviteId: 'new', secret: 's3cret-_', expiresAt: 4_000_000_000 };
    throw new Error(type);
  } }, kept: new Map() } as never;
  return { o, calls };
}
test('the invites are listed newest first, in words, and only an open one can be cancelled', async () => {
  const late = Date.now() / 1000 + 86_400;
  const { o } = hostOf([
    { id: 'a', createdAt: 100, expiresAt: late, revoked: false, usedBy: null, note: 'Sam' },
    { id: 'b', createdAt: 300, expiresAt: late, revoked: true, usedBy: null, note: null },
    { id: 'c', createdAt: 200, expiresAt: 150, revoked: false, usedBy: null, note: 'Ana' },
    { id: 'd', createdAt: 250, expiresAt: late, revoked: false, usedBy: 'tenant-1', note: 'Kim' },
  ]);
  const rows = (await HOST_READS.invites(o)) as Record<string, unknown>[];
  assert.deepEqual(rows.map((r) => [r.id, r.note, r.state, r._open]), [['b', 'No note', 'Cancelled', false], ['d', 'Kim', 'Used', false], ['c', 'Ana', 'Expired', false], ['a', 'Sam', 'Open', true]]);
  assert.ok(rows.every((r) => typeof r.until === 'string' && r.until), 'each says when it expires, whatever became of it');
  assert.deepEqual(rows.map((r) => String(r.said).replace(/until .+$/, 'until …')), ['No note · Cancelled', 'Kim · Used', 'Ana · Expired', 'Sam · Open until …'], 'the list shows only the title: it says where each stands');
  assert.doesNotMatch(JSON.stringify(rows), /tenant-1/, 'who used it is a record of the host, and no word for the operator');
});
test('an invite is made for 1 to 30 days, and its link is shown once with the public address in it', async () => {
  const { o, calls } = hostOf([], ['https://host.example', 'http://127.0.0.1:12000']);
  const said = String(await HOST_DEEDS.invite(o, { note: 'Sam', expiresInDays: '3' }));
  assert.deepEqual(calls.at(-1), ['host.createInvite', { note: 'Sam', expiresInDays: 3 }]);
  const link = /^\S+/.exec(said)![0];
  assert.deepEqual(readInvite(link), { host: 'https://host.example', secret: 's3cret-_' });
  assert.match(said, /Copy it now\. It isn't shown again\. It lets one person join, for 3 days\.$/);
  const { o: alone } = hostOf([]);
  assert.match(String(await HOST_DEEDS.invite(alone, {})), /for 7 days\. It works only on this computer until you give this host an address\.$/);
  for (const days of ['0', '31', '2.5', 'x']) await assert.rejects(HOST_DEEDS.invite(o, { expiresInDays: days }), (e: { message: string }) => e.message === 'Choose a whole number of days, from 1 to 30.', days);
});

test('the list of invites is read and acted on by this file, with the calls the host has', async () => {
  const noun = NOUNS.Invite;
  assert.equal(READS[noun.by!], HOST_READS.invites);
  assert.equal(DEEDS[noun.make!.add.by!], HOST_DEEDS.invite);
  assert.deepEqual([noun.make!.add.method, noun.item!.revoke.method, noun.item!.revoke.needs], ['host.createInvite', 'host.revokeInvite', { field: '_open', why: 'only an open invite can be cancelled' }]);
  const { o } = hostOf([{ id: 'a', createdAt: 1, expiresAt: 2, revoked: false, usedBy: null, note: null }]);
  const [row] = (await HOST_READS.invites(o)) as Record<string, unknown>[];
  assert.deepEqual(Object.keys(row).filter((k) => !k.startsWith('_')).sort(), Object.keys(noun.fields!).sort(), 'each word of a row has a field, and each field a word');
  assert.equal(noun.title, 'said', 'a list shows the title of each row, and that says where the invite stands');
});
