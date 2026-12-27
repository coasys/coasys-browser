import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safe, safeAddress } from '../src/safe';

const HERE = 'http://127.0.0.1:4177/';

test('an address is one of the few kinds, read as the browser reads it', () => {
  for (const good of ['https://a.org/x.png', 'http://a.org', 'blob:http://127.0.0.1/1', 'data:image/png;base64,AA', '/mark.svg', 'x.png', '#part', 'mailto:a@b.org', '']) assert.ok(safeAddress(good, HERE), good);
  for (const bad of ['javascript:alert(1)', ' javascript:alert(1)', 'java\tscript:alert(1)', 'java\nscript:alert(1)', '\u0001javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'vbscript:x', 'data:text/html,<script>', 'data:,x', 'file:///etc/passwd', 'ad4m://self', 'http://[']) assert.ok(!safeAddress(bad, HERE), JSON.stringify(bad));
});

test('nothing that would be code or markup, on any element', () => {
  for (const name of ['innerHTML', 'innerhtml', 'outerHTML', 'srcdoc', 'onclick', 'onClick', 'ONLOAD', '__proto__']) assert.equal(safe(name, 'alert(1)', HERE), undefined, name);
  const own = () => {};
  assert.equal(safe('onSelect', own, HERE), own, 'a handler the host made');
  assert.equal(safe('href', 'java\tscript:x', HERE), undefined);
  assert.equal(safe('srcset', 'a.png 1x, javascript:x 2x', HERE), undefined);
  assert.equal(safe('label', 'javascript: the good parts', HERE), 'javascript: the good parts');
});

test('addresses inside lists and objects, and the same value where nothing is wrong', () => {
  const good = [{ label: 'A', href: 'https://a.org', action: 'topic:edit' }, { label: 'B', at: { url: '/b' } }];
  assert.equal(safe('items', good, HERE), good);
  assert.deepEqual(safe('items', [{ label: 'A', href: 'javascript:x' }, { innerHTML: '<b>', deep: [{ onclick: 'x', n: 1 }] }], HERE), [{ label: 'A' }, { deep: [{ n: 1 }] }]);
  assert.deepEqual(safe('srcs', ['a.png', 'javascript:x'], HERE), ['a.png']);
});
