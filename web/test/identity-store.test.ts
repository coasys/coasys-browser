import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_IDENTITY_STORE, identityGuide, noIdentityStore } from '../src/machine/store';

const USUAL = 'Without an identity you can begin at once.';
const LOST = 'This computer lost the key that opens what your other devices send it.';

test('no identity store is said in the guide, and a lost key is not that', () => {
  assert.equal(noIdentityStore('This universe has no identity store, or a store URL without its key.'), true);
  assert.equal(noIdentityStore('no-store-keys: the url has no key'), true);
  assert.equal(noIdentityStore(LOST), false);
  assert.equal(noIdentityStore(null), false);
  const said = identityGuide('This universe has no identity store.', USUAL);
  assert.match(said, /no identity store/);
  assert.equal(said.startsWith(NO_IDENTITY_STORE), true);
  assert.equal(said.includes(USUAL), true);
  assert.equal(identityGuide(LOST, USUAL), USUAL);
  assert.match(NO_IDENTITY_STORE, /You can go on without one/);
  const later = `${USUAL} You can make it later, behind the gear under “Your identity”: what you made before stays yours.`;
  const fixed = identityGuide('This universe has no identity store.', later);
  assert.match(fixed, /can not be made here/);
  assert.doesNotMatch(fixed, /make it later/i);
  assert.match(fixed, /begin at once/);
});
