import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressIn, linkFor, pageFor, readLink } from '../src/workspace/goto';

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
});

test('a link with only the place leads to the place itself', () => {
  const link = { to: at.to };
  const url = linkFor('https://app.example.org/', link);
  assert.equal(new URL(url).hash, '#to=neighbourhood%3A%2F%2FQmzSYwdnAbcdefgh123');
  for (const hash of [new URL(url).hash, `#to=${at.to}`, `#to=${at.to}&thing=`]) assert.deepEqual(readLink(hash), { link, rest: '' });
  assert.deepEqual(readLink(`#to=${at.to}&thing=${'a'.repeat(2000)}`), { rest: '' });
});

test('a link for others begins with this page only where they can open it', () => {
  const page = (url: string) => { const u = new URL(url); return pageFor({ protocol: u.protocol, hostname: u.hostname, origin: u.origin, pathname: u.pathname }); };
  assert.equal(page('https://places.example.org/browser/'), 'https://places.example.org/browser/');
  for (const own of ['http://127.0.0.1:4177/', 'http://localhost:5173/', 'http://[::1]:4177/', 'coasys-browser://app/']) assert.equal(page(own), 'https://dev.coasys.app/', own);
  assert.equal(pageFor(undefined), 'https://dev.coasys.app/');
});

test('what is pasted to join with is the link or the address itself', () => {
  for (const pasted of [at.to, ` ${at.to}\n`, linkFor('https://app.coasys.app/', { to: at.to }), ` ${linkFor('https://app.coasys.app/', at)} `]) assert.equal(addressIn(pasted), at.to, pasted);
  for (const other of ['hello', 'https://elsewhere.example/#top']) assert.equal(addressIn(other), other);
});

test('a link can lead to the other side of a place, at a word of it or at all of it', () => {
  for (const dna of ['', 'Task', '~plants']) {
    const link = { to: at.to, dna };
    assert.deepEqual(readLink(new URL(linkFor('https://app.example.org/', link)).hash), { link, rest: '' });
  }
  assert.deepEqual(readLink(`#${new URLSearchParams({ ...at, dna: 'Task' })}`), { link: at, rest: '' });
});
