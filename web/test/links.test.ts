import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asked, chosen, MEANS, missing, overOf, templateData, type Template, titleOf, wayOf } from '../src/node/links';

const t = (name: string, ...params: string[]): Template => ({ address: name, name, description: '', author: '', params });
const SERVER = t('server-link-language', 'SERVER_URL', 'UID');
const DIFF = t('perspective-diff-sync', 'uid', 'name', 'description');
const TIDE = t('Tide pool sync', 'uid', 'ROOM_COLOUR', 'TIDE_TABLE');
const RELAY = t('somebody’s relay', 'SERVER_URL', 'UID');

test('what a language does is said only of those that are known', () => {
  assert.deepEqual([SERVER, DIFF, TIDE, RELAY].map(wayOf), ['server', 'holochain', 'unknown', 'other-server']);
  assert.equal(titleOf(SERVER, { SERVER_URL: 'https://link-dev.coasys.app' }), 'Coasys link server (link-dev.coasys.app)');
  assert.equal(titleOf(SERVER, { SERVER_URL: 'https://links.example.org' }), 'Link server (links.example.org)');
  assert.equal(titleOf(DIFF), 'Holochain, peer to peer');
  assert.equal(titleOf(RELAY), 'somebody’s relay');
  assert.match(MEANS.holochain, /Peer to peer.*no server.*has to be online/s);
  assert.match(MEANS.server, /can not read it.*not sealed/s);
  assert.match(MEANS.unknown, /does not know/);
  // Of a server nobody knows nothing is claimed about what it can read.
  assert.doesNotMatch(MEANS['other-server'], /sealed/);
});
test('what the page fills by itself is not asked for, and what is not given is said', () => {
  assert.deepEqual([SERVER, DIFF, TIDE].map(asked), [['SERVER_URL'], [], ['ROOM_COLOUR', 'TIDE_TABLE']]);
  assert.equal(missing({ template: TIDE, values: { ROOM_COLOUR: 'teal' } }), '“Tide pool sync” asks for TIDE_TABLE');
  assert.equal(missing({ template: SERVER, values: { SERVER_URL: '' } }), undefined);
  assert.match(missing({ template: SERVER, values: { SERVER_URL: 'link.example.org' } })!, /begins with/);
  const made = templateData({ template: TIDE, values: { ROOM_COLOUR: ' teal ', TIDE_TABLE: 'neap' } }, 'Rock pool');
  assert.deepEqual(Object.keys(made).sort(), ['ROOM_COLOUR', 'TIDE_TABLE', 'uid']);
  assert.equal(made.ROOM_COLOUR, 'teal');
  assert.equal(templateData({ template: SERVER, values: { SERVER_URL: 'https://x.example/' } }, 'n').SERVER_URL, 'https://x.example');
});
test('the one over a server comes first, and Holochain where the node names no server', () => {
  const list = [TIDE, DIFF, SERVER];
  assert.equal(chosen({ list, server: 'https://link-dev.coasys.app' })!.template, SERVER);
  assert.equal(chosen({ list, server: '' })!.template, DIFF);
  assert.equal(chosen({ list: [], server: '' }), undefined);
});
test('the page of a place says over what it is shared', () => {
  const applied = (x: object) => ({ name: 'Orchard', templateAppliedParams: JSON.stringify(x) });
  assert.equal(overOf(applied({ SERVER_URL: 'https://link-dev.coasys.app', UID: '1', name: 'Orchard' })), 'Shared over a Coasys link server: link-dev.coasys.app.');
  assert.equal(overOf(applied({ uid: '1' }), { name: 'perspective-diff-sync', possibleTemplateParams: ['uid'] }), 'Shared peer to peer with Holochain.');
  assert.equal(overOf(applied({ UID: '1' }), { name: 'server-link-language', possibleTemplateParams: ['SERVER_URL', 'UID'] }), 'Shared over a link server: the one built into its link language.');
  assert.equal(overOf(applied({ uid: '1', ROOM_COLOUR: 'teal' }), { name: 'Tide pool sync' }), 'Shared over “Tide pool sync”, with ROOM_COLOUR teal.');
  assert.equal(overOf({}), '');
});
