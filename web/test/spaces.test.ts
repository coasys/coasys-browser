import assert from 'node:assert/strict';
import { test } from 'node:test';

import './text';
import { start, watch } from '../src/engine/engine';
import type { Handle, Reader } from '../src/ad4m/reader';
import { Ad4mSpaces, sourceOf } from '../src/ad4m/spaces';

const URL = 'http://localhost:12000';
const later = (ms = 30) => new Promise((ok) => setTimeout(ok, ms));

/** The spaces of a node whose list is told by hand, and how often whoever opened them was told. */
async function opened() {
  // The wasm is there already: the engine of the page takes it.
  await start();
  let tell: (list: Handle[]) => void = () => {};
  const reader = { me: 'did:me', spaces: (changed: (list: Handle[]) => void) => void (tell = changed), onGap: () => () => {}, close: () => {} } as unknown as Reader;
  let changed = 0;
  const all = await Ad4mSpaces.open(URL, 't', () => changed++, undefined, Promise.resolve(reader));
  return { all, tell: (list: Handle[]) => tell(list), changed: () => changed };
}
const shared: Handle = { uuid: 'u', name: 'Lantern', sharedUrl: 'neighbourhood://x', state: 'SYNCED' };

test('a space that only stands otherwise is told to whoever looks at it, and the list of the spaces is not read again for it', async () => {
  const { all, tell, changed } = await opened();
  tell([shared]);
  assert.equal(changed(), 1, 'the first list is told');
  let poked = 0;
  const stop = watch(sourceOf(URL, 'u'), () => poked++);
  // The link language of the node goes out of step and back, again and again.
  for (const state of ['LINK_LANGUAGE_INSTALLED_BUT_NOT_SYNCED', 'SYNCED', 'LINK_LANGUAGE_INSTALLED_BUT_NOT_SYNCED']) tell([{ ...shared, state }]);
  await later();
  assert.equal(changed(), 1, 'nobody is told that the list changed');
  assert.ok(poked > 0, 'the space itself says how it stands now');
  stop();
  all.close();
});

test('a space that came, went, has another name or is shared since now is told', async () => {
  const { all, tell, changed } = await opened();
  const told = (list: Handle[], why: string) => { const before = changed(); tell(list); assert.ok(changed() > before, why); };
  told([shared], 'the first list');
  told([{ ...shared, name: 'Lantern Commons' }], 'another name');
  told([{ ...shared, name: 'Lantern Commons' }, { uuid: 'v', name: 'Mine', state: 'PRIVATE' }], 'one came');
  told([{ ...shared, name: 'Lantern Commons' }, { uuid: 'v', name: 'Mine', sharedUrl: 'neighbourhood://v', state: 'NEIGHBOURHOOD_CREATION_INITIATED' }], 'it is shared');
  told([{ ...shared, name: 'Lantern Commons' }], 'one went');
  assert.deepEqual(all.sources(), [sourceOf(URL, 'u')]);
  all.close();
});
