import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

register(new URL('./ts-resolve.mjs', import.meta.url), { parentURL: import.meta.url });

const { NO_IDENTITY_STORE, identityGuide, noIdentityStore } = await import('../src/machine/store.ts');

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
});
