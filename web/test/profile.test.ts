import assert from 'node:assert/strict';
import { test } from 'node:test';
import { profileFrom } from '../src/ad4m/people';
import { shownOf, whoFrom } from '../src/people/profile';
import { node } from '../src/engine/tree';

const did = (n: string) => `did:key:z6Mk${n.repeat(44).slice(0, 44)}`;
const A = did('a');
const link = (source: string, predicate: string, target: string) => ({ source, predicate, target });
const we = (field: string, value: string) => link('we://profile', `we://${field}`, value);

test('a link on a profile is kept, and a word that is not a link is not', () => {
  assert.deepEqual(profileFrom(A, [we('link', 'literal:string:https://mira.example/me'), we('bio', 'literal:string:Hello'), we('first_name', 'literal:string:Mira')]).links, ['https://mira.example/me']);
  assert.equal(profileFrom(A, [we('bio', 'literal:string:https://mira.example/me')]).links, undefined);
});

test('a face shows the profile, leaves out what is not there, and never a key as the title', () => {
  assert.deepEqual(shownOf({ name: 'Mira', about: 'Hello', picture: 'data:image/png,x', links: ['https://mira.example/me'] }), { title: 'Mira', about: 'Hello', picture: 'data:image/png,x', links: ['https://mira.example/me'], key: false });
  assert.deepEqual(shownOf({ name: '' }), { title: 'Somebody', links: [], key: false });
  assert.deepEqual(shownOf({ name: A }), { title: 'Somebody', links: [], key: false });
  assert.equal(JSON.stringify(shownOf({ name: 'Mira' })).includes(A), false);
  const tree = node('RECORD', A, node('NAME', 'Mira'), node('about', 'Hello'), node('PICTURE', 'data:image/png,x'), node('kind', 'a program'), node('LINK', 'https://mira.example/me'), node('DID', A));
  assert.equal(whoFrom(tree).ofName, undefined);
  assert.deepEqual(shownOf(whoFrom(tree)), { title: 'Mira', about: 'Hello', picture: 'data:image/png,x', links: ['https://mira.example/me'], key: false });
  const owner = did('n');
  const bot = node('RECORD', A, node('NAME', 'Data'), node('BOT_OF', owner), node('DID', A));
  assert.equal(whoFrom(bot, (d) => (d === owner ? 'Nico' : '')).ofName, 'Nico');
  assert.deepEqual(shownOf(whoFrom(bot, () => 'Nico')), { title: 'Data', ofName: 'Nico', links: [], key: false });
  assert.equal(JSON.stringify(shownOf(whoFrom(tree))).includes('did:'), false);
});
