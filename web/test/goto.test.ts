import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkFor, readLink } from '../src/goto';

const at = { to: 'neighbourhood://QmzSYwdnAbcdefgh123', thing: 'soa://two' };

test('a link holds the place and the thing, and nothing else', () => {
  const url = linkFor('https://app.example.org/', at);
  assert.equal(new URL(url).search, '');
  assert.deepEqual(readLink(new URL(url).hash), { link: at, rest: '' });
});

test('what else stands in the fragment stays for who reads it; a place that is not shared leads nowhere', () => {
  assert.deepEqual(readLink('#ad4m=http://127.0.0.1:1&token=t'), { rest: '#ad4m=http://127.0.0.1:1&token=t' });
  assert.deepEqual(readLink(`#${new URLSearchParams({ node: 'x', ...at })}`), { link: at, rest: '#node=x' });
  assert.deepEqual(readLink('#to=https://elsewhere.example&thing=a'), { rest: '' });
  assert.deepEqual(readLink('#to=neighbourhood://QmzSYwdnAbcdefgh123'), { rest: '' });
});

test('a link can lead to the other side of a place, at a word of it or at all of it', () => {
  for (const dna of ['', 'Task', '~plants']) {
    const link = { to: at.to, dna };
    assert.deepEqual(readLink(new URL(linkFor('https://app.example.org/', link)).hash), { link, rest: '' });
  }
  assert.deepEqual(readLink(`#${new URLSearchParams({ ...at, dna: 'Task' })}`), { link: at, rest: '' });
});
