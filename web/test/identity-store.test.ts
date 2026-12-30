import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_IDENTITY_STORE, identityGuide, noIdentityStore } from '../src/machine/store';

const USUAL = 'You can begin without an ID.';
const LOST = 'This computer lost the key that opens what your other devices send it.';

test('no identity store is said in the guide, and a lost key is not that', () => {
  assert.equal(noIdentityStore('This universe has no identity store, or a store URL without its key.'), true);
  assert.equal(noIdentityStore('no-store-keys: the url has no key'), true);
  assert.equal(noIdentityStore(LOST), false);
  assert.equal(noIdentityStore(null), false);
  const said = identityGuide('This universe has no identity store.', USUAL);
  assert.match(said, /nowhere to keep an ID/);
  assert.equal(said.startsWith(NO_IDENTITY_STORE), true);
  assert.equal(said.includes(USUAL), true);
  assert.equal(identityGuide(LOST, USUAL), USUAL);
  assert.match(NO_IDENTITY_STORE, /You can continue without one/);
  const later = `${USUAL} You can make one later, behind the gear under “Your ID”. What you made before stays yours.`;
  const fixed = identityGuide('This universe has no identity store.', later);
  assert.match(fixed, /can’t make one here/);
  assert.doesNotMatch(fixed, /make one later/i);
  assert.match(fixed, /begin without an ID/);
});
