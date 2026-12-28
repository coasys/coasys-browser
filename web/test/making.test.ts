import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Making } from '../src/ad4m/making';
import { settle } from './executor';

function page(wait = 20) {
  const here = new Set<string>();
  const said: string[] = [];
  let again = 0;
  const m = new Making({ has: (u) => here.has(u), again: () => void again++, say: (t) => void (said.at(-1) !== t && said.push(t)), wait });
  let ok = (_: unknown) => {};
  let no = (_: unknown) => {};
  const ask = (params: object, type: 'make' | 'join' = 'make') => m.asked(type, params as Record<string, unknown>, new Promise((a, b) => ([ok, no] = [a, b])));
  return { m, here, said, again: () => again, ask, ok: (r: unknown) => ok(r), no: (e: unknown) => no(e) };
}

test('a space that is being made is said at once, until it is on the page', async () => {
  const p = page();
  p.ask({ name: 'Slowly' });
  assert.deepEqual(p.said, ['Making “Slowly”…']);
  await settle(60);
  assert.equal(p.said.length, 1, 'however long the node takes');
  p.here.add('u');
  p.ok({ uuid: 'u' });
  await settle();
  assert.deepEqual([p.said.at(-1), p.again()], ['', 0]);
});
test('the news can come after the answer: it is waited for, and asked for when it does not come', async () => {
  const p = page();
  p.ask({ name: 'Late' });
  p.ok({ uuid: 'u' });
  await settle(5);
  assert.equal(p.said.at(-1), 'Making “Late”…');
  await settle(30);
  assert.equal(p.again(), 1);
  p.here.add('u');
  p.m.look();
  assert.equal(p.said.at(-1), '');
  await settle(120);
  assert.equal(p.again(), 1, 'and not once more');
});
test('when it never comes that is said, and what one can do', async () => {
  const p = page(4);
  p.ask({ name: 'Lost' });
  p.ok({ uuid: 'u' });
  await settle(200);
  assert.ok(p.again() > 1 && p.again() < 6);
  assert.match(p.said.at(-1)!, /“Lost” is made.*Load it again/);
});
test('one the node refuses is said where it was asked, and no longer here; joining has its own words', async () => {
  const p = page();
  p.ask({ url: 'neighbourhood://x' }, 'join');
  assert.equal(p.said.at(-1), 'Joining the space…');
  p.no({ code: 500, message: 'no' });
  await settle();
  assert.deepEqual([p.said.at(-1), p.again()], ['', 0]);
});
test('two at once, and one that is made for a moment only', async () => {
  const p = page();
  p.ask({ name: 'A' });
  p.ask({ name: 'B' });
  assert.equal(p.said.at(-1), 'Making “A” and 1 more…');
  p.m.close();
  assert.equal(p.said.at(-1), '');
});
