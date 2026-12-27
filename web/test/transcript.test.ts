import assert from 'node:assert/strict';
import { test } from 'node:test';
import { later, readSwitch } from '../src/transcript';

test('the latest word about the transcript counts, for everybody the same one', () => {
  const a = { on: true, by: 'did:a', n: 5 };
  const b = { on: false, by: 'did:b', n: 5 };
  assert.equal(later(a, b), b);
  assert.equal(later(b, a), b);
  assert.equal(later(a, { ...a, n: 6, on: false })!.on, false);
  assert.equal(later(undefined, a), a);
});
test('what is no word about it is not listened to', () => {
  for (const x of [undefined, '', '{}', '{"on":1,"by":"x","n":1}', '{"on":true,"by":"x","n":"1"}', 'null']) assert.equal(readSwitch(x), undefined);
  assert.deepEqual(readSwitch('{"on":true,"by":"did:a","n":3,"more":1}'), { on: true, by: 'did:a', n: 3 });
});
