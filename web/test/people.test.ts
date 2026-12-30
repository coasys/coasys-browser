import assert from 'node:assert/strict';
import { test } from 'node:test';
import { offered } from '../src/engine/can';
import { titleOf, whoIs } from '../src/kinds/names';
import { part, textOf, type Tree } from '../src/engine/tree';
import { profileFrom, sameName } from '../src/ad4m/people';
import { act, Executor, has, settle } from './executor';

const did = (n: string) => `did:key:z6Mk${n.repeat(44).slice(0, 44)}`;
const [A, B, C] = ['a', 'b', 'c'].map(did);
const link = (source: string, predicate: string, target: string) => ({ source, predicate, target });
const we = (field: string, value: string) => link('we://profile', `we://${field}`, value);

test('a profile is read as WE, Flux and the launcher write it, the first of them that has a name', () => {
  assert.deepEqual(profileFrom(A, [we('first_name', 'literal:string:Mira'), we('last_name', 'literal:string:Okafor%20'), we('bio', 'literal:string:Hello')]), { name: 'Mira Okafor', about: 'Hello', picture: undefined, bot: false });
  assert.equal(profileFrom(A, [we('handle', 'literal:string:mira')]).name, 'mira');
  assert.equal(profileFrom(A, [link('flux://profile', 'sioc://has_username', `literal:json:${encodeURIComponent(JSON.stringify({ author: A, data: 'miri', proof: {} }))}`)]).name, 'miri');
  assert.equal(profileFrom(A, [link(A, 'sioc://has_firstname', 'literal:string:Mira')]).name, 'Mira');
  assert.equal(profileFrom(A, [link('did:other', 'sioc://has_firstname', 'literal:string:Mira')]).name, '', 'what it says about somebody else is no name of its own');
  assert.equal(profileFrom(A, [we('first_name', 'literal:string:Mira'), link('flux://profile', 'sioc://has_username', 'literal:string:old')]).name, 'Mira');
});

test('a name is one short line, and a picture is never an address on the web', () => {
  assert.equal(profileFrom(A, [we('first_name', `literal:string:${encodeURIComponent('Mi\u202Era\n\u200B  x')}`)]).name, 'Mira x');
  assert.ok(profileFrom(A, [we('first_name', `literal:string:${'x'.repeat(5000)}`)]).name.length <= 61);
  assert.equal(profileFrom(A, [we('profile_image', 'https://tracker.example/me.png')]).picture, undefined);
  assert.equal(profileFrom(A, [we('profile_image', 'file-storage://bafy')]).picture, 'file-storage://bafy');
  assert.equal(profileFrom(A, [we('profile_image', 'data:text/html,x')]).picture, undefined);
});

test('names that look the same are the same', () => {
  assert.equal(sameName('Mira  Okafor'), sameName('mira okafor'));
  assert.equal(sameName('Ｍira'), sameName('Mira'));
  assert.notEqual(sameName('Mira'), sameName('Miro'));
});

async function shared(profiles: Record<string, string>, members = [A, B]) {
  const x = new Executor({ shared: true, members });
  for (const [d, name] of Object.entries(profiles)) x.profiles.set(d, { name, about: '', picture: undefined, bot: false });
  x.space.open('');
  await settle();
  return x;
}

test('a person: the short DID while it is on its way, then the name, asked for once', async () => {
  const x = await shared({ [C]: 'Mira' });
  const first = x.space.open(C);
  assert.ok(has(first, 'PENDING'));
  assert.match(whoIs(C, () => first), /^did:key:z6Mk…c+$/);
  await settle();
  const now = x.space.open(C)!;
  assert.equal(whoIs(C, () => now), 'Mira');
  assert.equal(textOf(now, 'DID'), C, 'the DID is always there');
  x.space.open(C);
  x.space.open(C);
  await settle();
  assert.equal(x.asksOf(C), 1);
});

test('no profile, or one that can not be read: the DID, and it is not asked for again and again', async () => {
  const x = await shared({});
  x.space.open(C);
  await settle();
  const t = x.space.open(C)!;
  assert.ok(!has(t, 'PENDING'));
  assert.match(titleOf(t), /^did:key/);
  assert.equal(x.asksOf(C), 1);
});

test('a person with a story and no name is not called by the story', async () => {
  const x = await shared({});
  x.profiles.set(C, { name: '', about: 'I am the admin', picture: undefined, bot: false });
  x.space.open(C);
  await settle();
  assert.match(whoIs(C, (d) => x.space.open(d)), /^did:key/);
});

test('two people of one name, or somebody called like the page calls oneself: both with their DID', async () => {
  const x = await shared({ [A]: 'Mira', [B]: 'mira', 'did:me': 'Tomas', [C]: 'You' });
  for (const d of [A, B, C]) x.space.open(d);
  await settle();
  for (const d of [A, B]) assert.match(whoIs(d, (i) => x.space.open(i)), /^mira · did:key:z6Mk….{6}$/i);
  assert.match(whoIs(C, (i) => x.space.open(i)), /^You · did/);
  assert.equal(whoIs('did:me', (i) => x.space.open(i), 'did:me'), 'You');
});

test('the same name is seen also when only one of the two was looked at: the members are asked for too', async () => {
  const x = await shared({ [A]: 'Mira', [B]: 'Mira' });
  x.space.open(A);
  await settle(60);
  assert.match(whoIs(A, (i) => x.space.open(i)), /^Mira · did/);
});

test('People: a group of a shared space, with me first, and a link to invite with', async () => {
  const x = await shared({ [A]: 'Mira', [B]: 'Lev', 'did:me': 'Tomas' });
  const group = x.space.open('')![3].find((g) => textOf(g, 'LABEL') === 'People')!;
  assert.ok(group);
  const at = textOf(group, 'NAME')!;
  x.space.open(at);
  await settle(60);
  const people = x.space.open(at)!;
  assert.equal(part(people, 'COUNT')![1], 3);
  assert.deepEqual(people[3].filter((r) => r[0] === 'RECORD').map((r) => textOf(r, 'NAME')), ['Tomas', 'Lev', 'Mira']);
  for (const t of [people, x.space.open('')!]) {
    const invite = offered(t).find((a) => a.kind === 'copy')!;
    assert.deepEqual([invite.label, invite.copy], ['Invite', 'https://dev.coasys.app/#to=neighbourhood%3A%2F%2Ftest']);
  }
  assert.equal(x.space.act(act(at, 'invite', {}))[0], 'REFUSAL', 'there is nothing to send: the host copies it');
});

test('a space of one’s own has no people and nobody can be invited', async () => {
  const x = new Executor();
  x.space.open('');
  await settle();
  const t = x.space.open('')!;
  assert.equal(t[3].some((g) => textOf(g, 'LABEL') === 'People'), false);
  assert.equal(offered(t).some((a) => a.kind === 'copy'), false);
});

test('to look only: the link is there, the members are not asked for', async () => {
  const x = new Executor({ shared: true, members: [A], blind: true });
  x.space.open('');
  await settle();
  const t = x.space.open('')! as Tree;
  assert.equal(t[3].some((g) => textOf(g, 'LABEL') === 'People'), false);
  assert.equal(offered(t).map((a) => a.kind).join(), 'copy');
  assert.equal(x.memberAsks, 0);
});

test('who is in a space is on its ring by the name they gave themselves, from the same list as its people', async () => {
  const x = await shared({ [A]: 'Mira', [B]: 'Lev' });
  const members = () => x.space.open('')![3].filter((m) => m[0] === 'MEMBER');
  await settle();
  assert.deepEqual(members().map((m) => [m[1], textOf(m, 'NAME')]), [['did:me', undefined], [A, 'Mira'], [B, 'Lev']]);
  assert.equal(x.memberAsks, 1, 'and is asked for once');
  assert.deepEqual(new Set(x.space.open('people:')![3].filter((r) => r[0] === 'RECORD').map((r) => r[1])), new Set(members().map((m) => m[1])));
  const page = x.space.open('people:', ['DESCRIBE', null, false, []])!;
  assert.equal(textOf(page, 'KIND'), 'GROUP');
});

test('the members can not be read: People says why in the words of the node', async () => {
  const x = new Executor({ shared: true, members: [A] });
  x.noMembers = { code: 500, message: 'The link language is not ready' };
  x.space.open('people:');
  await settle(60);
  assert.equal(textOf(part(x.space.open('people:')!, 'REFUSAL')!, 'WHAT'), 'The link language is not ready');
});

test('People says of itself what its records are counted as', async () => {
  const x = await shared({});
  x.space.open('people:');
  await settle(60);
  const people = x.space.open('people:')!;
  assert.deepEqual([textOf(people, 'UNIT'), textOf(people, 'UNITS')], ['person', 'people']);
});
