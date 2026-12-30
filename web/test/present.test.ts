import assert from 'node:assert/strict';
import { test } from 'node:test';
import { everybody, presentIn } from '../src/calls/present';
import { node as n, type Tree } from '../src/engine/tree';

const NOW = 1e12;
const refs = (...dids: string[]): Tree[] => dids.map((d) => ['REF', d, true, []]);
const call = (ago: number, list: string[], here = true) => n('RECORD', 'c', n('began', new Date(NOW - ago).toISOString()), n('GROUP', null, n('NAME', 'crowd'), ...refs(...list)), ...(here ? [['HERE', 'here:c', true, []] as Tree] : []));
const at = (...dids: string[]) => () => n('GROUP', null, n('NAME', 'here:c'), ...refs(...dids));
const who = (c: Tree, look: () => Tree | null) => presentIn(c, 'crowd', 'began', look, NOW);

test('who is there now counts, and not who came', () => {
  assert.deepEqual(who(call(3600_000, ['a', 'b']), at('b')), { who: ['b'], sure: true });
  assert.deepEqual(who(call(3600_000, ['a', 'b']), at()), { who: [], sure: true }, 'all of them went without a word');
});
test('one that began just now is not over because nobody has been heard yet', () => {
  assert.deepEqual(who(call(2000, ['a']), at()), { who: ['a'], sure: true });
});
test('as long as it is not known the list is taken, and it is said to be unsure', () => {
  assert.deepEqual(who(call(3600_000, ['a']), () => n('GROUP', null, n('PENDING'))), { who: ['a'], sure: false });
});
test('without signals there is the list, for half a day', () => {
  assert.deepEqual(who(call(3600_000, ['a'], false), () => null), { who: ['a'], sure: false });
  assert.deepEqual(who(call(13 * 3600_000, ['a'], false), () => null), { who: [], sure: false });
});
test('everybody in one call: me, who is there, who says that they are in it, and who is on its list and never said it', () => {
  const says = (who: string, call: string): Tree => n('WHO', who, n('CALL', call));
  const around = n('GROUP', null, says('did:late', 'c'), says('did:other', 'd'), n('WHO', 'did:looking'));
  const heard = new Set<string>();
  assert.deepEqual(everybody('did:me', ['did:there'], ['did:we', 'did:me'], around, 'c', heard), ['did:late', 'did:me', 'did:there', 'did:we']);
  // Who said it and is gone stays on a list of who came: that list does not count them any more.
  assert.deepEqual(everybody('did:me', [], ['did:late', 'did:we'], null, 'c', heard), ['did:me', 'did:we']);
});
