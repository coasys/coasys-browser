import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nativeName, placed, safe, safeAddress } from '../src/engine/safe';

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

test('a native element is given names of a list, and no other', () => {
  for (const good of ['href', 'src', 'alt', 'tabindex', 'title', 'data-we-id', 'aria-label', 'style']) assert.ok(nativeName(good), good);
  for (const bad of ['is', 'slot', 'id', 'class', 'action', 'formaction', 'ping', 'background', 'part', 'popover', 'contenteditable', 'nonce', 'anything']) assert.ok(!nativeName(bad), bad);
});

test('a list of pictures is cut where the browser cuts it', () => {
  for (const bad of ['a.png 1x,javascript:x 2x', ',javascript:x', 'a.png, javascript:x', 'a.png (1x, 2x),javascript:x', ' ,\t,javascript:x 1x']) assert.equal(safe('srcset', bad, HERE), undefined, bad);
  for (const good of ['a.png', 'a.png 1x, b.png 2x', 'data:image/png;base64,AA 1x,b.png 2x', 'a.png,b.png']) assert.equal(safe('srcset', good, HERE), good);
});

test('a style asks for no address that is not one for a picture', () => {
  const style = (background: string) => safe('styles', { background, color: 'red' }, HERE);
  for (const bad of ['url(http://127.0.0.1:12000/x)', 'url("javascript:x")', "red URL( 'data:text/html,x' )", 'u\\72l(https://a.org/x)', 'url(https://a.org/x', 'image-set("http://a.org/x" 1x)', '@import "https://a.org"', 'url(https://a.org/x), url(file:///x)']) {
    assert.deepEqual(style(bad), { color: 'red' }, bad);
    assert.equal(safe('bg', bad, HERE), undefined, bad);
  }
  for (const good of ['url(https://a.org/x.png)', 'url("data:image/svg+xml,%3Csvg/%3E")', 'image-set("https://a.org/x" 1x)', 'conic-gradient(from 210deg, var(--a), red)', 'url(#g)']) assert.deepEqual(style(good), { background: good, color: 'red' }, good);
  assert.equal(safe('label', 'how to write url(x', HERE), 'how to write url(x');
});

test('a word of data that is an address after all', () => {
  assert.deepEqual(safe('items', [{ action: 'java\tscript:x', data: 'data:text/html,x', label: 'A' }, { action: 'topic:edit', data: 'any: thing', ref: 'topic-1' }], HERE), [{ label: 'A' }, { action: 'topic:edit', data: 'any: thing', ref: 'topic-1' }]);
});

test('a view stands in its own frame, and nowhere over the browser', () => {
  for (const [name, bad] of [['position', 'fixed'], ['position', ' FIXED !important'], ['zIndex', 9999], ['z-index', '2147483647'], ['zIndex', 'var(--x)'], ['cursor', 'none'], ['cursor', 'url(https://a.org/x), auto'], ['popover', 'manual'], ['cursor', 'var(--c)']] as const) {
    assert.equal(safe(name, bad, HERE), undefined, `${name} ${bad}`);
    assert.deepEqual(safe('styles', { [name]: bad, color: 'red' }, HERE), { color: 'red' }, `${name} ${bad} in styles`);
  }
  for (const [name, good] of [['position', 'relative'], ['position', 'sticky'], ['zIndex', 2], ['zIndex', 'auto'], ['cursor', 'pointer'], ['cursor', 'ns-resize']] as const) assert.equal(safe(name, good, HERE), good);
  for (const bad of ['color: red; position: fixed', 'POSITION:fixed', 'z-index: 99', 'position: fi\\78 ed', 'pos/**/ition: fixed']) assert.equal(safe('style', bad, HERE), undefined, bad);
  assert.equal(safe('style', 'color: red; position: absolute', HERE), 'color: red; position: absolute');
});

test('an address under any name of a component is looked at; words with a colon stay words', () => {
  for (const name of ['avatar', 'icon', 'logo', 'cover', 'link', 'to', 'uri', 'picture']) {
    for (const bad of ['javascript:alert(1)', 'java\tscript:x', 'data:text/html,<b>', 'data:,x', 'file:///etc/passwd', 'vbscript:x']) assert.equal(safe(name, bad, HERE), undefined, `${name} ${bad}`);
    for (const good of ['https://a.org/x.png', 'data:image/png;base64,AA', 'star', 'topic:edit', 'ad4m://self', 'data: five rows', 'file: the plan']) assert.equal(safe(name, good, HERE), good, `${name} ${good}`);
  }
  assert.deepEqual(safe('menu', [{ to: 'javascript:x', label: 'javascript: the good parts' }], HERE), [{ label: 'javascript: the good parts' }]);
});

test('no view names the colours the browser asks with, however it writes them', () => {
  for (const name of ['--asks-text', '--ASKS-text', '--asksText', '-AsksText', '--asks-surface']) assert.equal(placed(name, 'red'), false, name);
  assert.equal(safe('style', '--asks-text: red', HERE), undefined);
  assert.deepEqual(safe('styles', { '--asks-text': 'red', color: 'red' }, HERE), { color: 'red' });
  assert.ok(placed('--task-size', '1px'));
});
