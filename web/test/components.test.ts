import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { PARTS } from '../src/agent/words';
import { list as coasys } from '../src/components/libraries/coasys.list';
import { html } from '../src/components/libraries/html';
import { all, list, shared, takes, TRUSTED, WITHHELD } from '../src/components/libraries/we.list';
import { componentsView } from '../src/components/page';
import { find, type Library, libraries, refusal, register } from '../src/components/registry';
import { solidEvent } from '../src/engine/solidEvent';

const root = `${process.cwd()}/`;
const library = (address: string, parts: string[]): Library => ({ address, name: address, get: (n) => (parts.includes(n) ? { kind: 'element', tag: n } : undefined), list: () => [] });

test('a part is found by the address of its library, and by an address from before', () => {
  register(library('test:a', ['one']), ['test:old']);
  register(library('test:b', ['two']));
  assert.deepEqual(find('test:a', 'one'), { kind: 'element', tag: 'one' });
  assert.equal(find('test:old', 'one')?.kind, 'element');
  assert.equal(find('test:b', 'one'), undefined);
  assert.equal(find('test:none', 'one'), undefined);
  assert.deepEqual(libraries().map((l) => l.address), ['test:a', 'test:b'], 'each once');
});
test('every part of WE has a sentence and an example, and no name is left over', () => {
  assert.deepEqual(Object.keys(all).filter((n) => !list.some((d) => d.name === n)), []);
  for (const n of [...Object.keys(TRUSTED), ...Object.keys(WITHHELD)]) assert.ok(all[n], n);
  for (const d of [...list, ...coasys, ...html.list()]) assert.ok(d.about.endsWith('.') && d.example.includes(d.name), d.name);
  for (const d of [...list, ...coasys]) assert.equal(Boolean(d.trusted), Boolean(d.why), d.name);
});
test('a view from a space may say what is described of a part, and nothing else', () => {
  const [icon, tooltip, column] = [takes('icon'), takes('tooltip'), takes('Column')];
  for (const n of ['name', 'size', 'width', 'data-x', 'aria-label', 'styles', 'title']) assert.ok(icon(n), n);
  // `svg` is drawn as markup, and the others are the page's own or WE's.
  for (const n of ['svg', 'className', 'class', 'classList', 'id', '_open', 'error', 'innerHTML', 'part', 'adoptedStyleSheets']) assert.ok(!icon(n), n);
  assert.ok(tooltip('content') && !tooltip('open') && !tooltip('styles'));
  assert.ok(column('gap') && column('onMeasure') && !column('class'));
});
test('what the views in this repository say to a part of WE is described', () => {
  const unknown = new Set<string>();
  for (const f of readdirSync(`${root}trees`, { recursive: true }).map(String).filter((f) => f.endsWith('.tree'))) {
    const open: { indent: number; name: string }[] = [];
    for (const line of readFileSync(`${root}trees/${f}`, 'utf8').split('\n')) {
      const indent = line.search(/\S/);
      while (open.length && open.at(-1)!.indent >= indent) open.pop();
      const at = /^\s*(we:[\w-]+|html:\w+)/.exec(line)?.[1];
      if (at) open.push({ indent, name: at });
      const of = open.at(-1)?.name.replace('we:', '');
      if (!of || of.startsWith('html:') || !all[of]) continue;
      for (const m of line.matchAll(/PROP(?: \(|\n) NAME ([\w-]+)/g)) if (!takes(of)(m[1]!)) unknown.add(`${of}.${m[1]}`);
    }
  }
  // Ours alone: classes, what a lane of panels is told, and what WE's own graph takes and ours leaves.
  const OURS = /^(button\.class|BlockRenderer\.rootClass|Row\.(resize|foldEmpty)|GraphView\..*)$/;
  assert.deepEqual([...unknown].filter((u) => !OURS.test(u)), []);
});
test('an event of a part is heard however a tree writes it', () => {
  assert.equal(solidEvent('imagechange', ['imageChange']), 'onImageChange');
  assert.equal(solidEvent('mouseenter'), 'onMouseEnter');
  assert.equal(solidEvent('click', ['change']), 'onClick');
});
test('the agent knows the parts it may use, and is not told of the others', () => {
  assert.match(PARTS, /we:button\+ Something to press\. variant \(.*solid/);
  assert.match(PARTS, /coasys:TreeCanvas/);
  for (const n of Object.keys(TRUSTED)) assert.ok(!PARTS.includes(`we:${n} `) && !PARTS.includes(`we:${n}+`), n);
  assert.ok(!PARTS.includes('DnaMap'));
  assert.ok(PARTS.length < 14_000, String(PARTS.length));
});
test('the page has every part once, with what is said about it', () => {
  const text = componentsView([{ address: 'builtin:we', name: 'WE', shared, get: () => undefined, list: () => list }]);
  for (const d of list) assert.equal(text.split(`VALUE "we:${d.name}"`).length, 2, d.name);
});
test('who may not have a part reads why', () => assert.equal(refusal('builtin:we#iframe', { kind: 'element', tag: 'we-iframe', trusted: true, why: 'It loads a page.' }), 'builtin:we#iframe: only for views that come with the browser. It loads a page.'));
