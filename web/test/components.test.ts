import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { PARTS } from '../src/agent/words';
import { list as coasys } from '../src/components/libraries/coasys.list';
import { html } from '../src/components/libraries/html';
import { ASKS, asksOf, fromWeb } from '../src/components/libraries/we.asks';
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
  for (const n of [...Object.keys(TRUSTED), ...Object.keys(ASKS), ...Object.keys(WITHHELD)]) assert.ok(all[n], n);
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
  // Ours alone: where a popover opens (for a view from a space the browser puts it), classes, what a lane of panels is told, and what WE's own graph takes and ours leaves.
  const OURS = /^(button\.class|BlockRenderer\.rootClass|popover\.placement|Row\.(resize|foldEmpty)|GraphView\..*)$/;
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
  for (const n of Object.keys(ASKS)) assert.match(PARTS, new RegExp(`we:${n}\\+?\\* `), `${n} is there, with its mark`);
  assert.equal(PARTS.split('*').length - 1, Object.keys(ASKS).length + 1, 'and one line says what the mark is');
  assert.doesNotMatch(PARTS, /hideclosebutton|trigger \(click\|hover|we:tooltip.*open\?/, 'nor of what such a view can not say');
  assert.match(PARTS, /Before one with a \* is shown, the person is asked/);
  assert.ok(PARTS.length < 14_400, String(PARTS.length));
});
test('the page has every part once, with what is said about it', () => {
  const text = componentsView([{ address: 'builtin:we', name: 'WE', shared, get: () => undefined, list: () => list }]);
  for (const d of list) assert.equal(text.split(`VALUE "we:${d.name}"`).length, 2, d.name);
});
test('what the person is asked: two short things, what the view wants and what follows, in words for anybody', () => {
  for (const [n, { sentence, short }] of Object.entries(ASKS)) {
    assert.ok(!TRUSTED[n], `${n} is asked about or refused, and not both`);
    assert.match(sentence, /^This view wants [^.]+\. [A-Z].*\.$/, n);
    assert.ok(sentence.length < 200 && short.length < 50 && !/^[A-Z]|\.$/.test(short), n);
    assert.doesNotMatch(sentence, /iframe|modal|popover|overlay|geocod|tile|API|URL|TLS/i, n);
  }
  assert.ok(componentsView([{ address: 'builtin:we', name: 'WE', shared, get: () => undefined, list: () => list }]).includes(ASKS.modal!.sentence), 'the page says the same');
});
test('an answer counts for what the sentence names: another server is another question', () => {
  const ask = (n: string, src?: unknown) => asksOf(n)!({ src });
  assert.deepEqual(ask('modal'), { name: 'we:modal', sentence: ASKS.modal!.sentence, short: ASKS.modal!.short });
  assert.equal(asksOf('button'), undefined);
  assert.equal(asksOf('constructor'), undefined);
  const [tube, vimeo] = [ask('iframe', 'https://www.youtube.com/embed/a'), ask('iframe', 'https://player.vimeo.com/video/1')] as { name: string; sentence: string }[];
  assert.notEqual(tube!.name, vimeo!.name);
  assert.match(vimeo!.sentence, /Vimeo then sees/);
  for (const bad of [undefined, '', '/?inside', 'http://www.youtube.com/embed/a', 'https://www.youtube.com/watch?v=a', 'https://www.youtube.com:444/embed/a', 'https://user@evil.example/embed/a', 'https://www.youtube.com.evil.example/embed/a', 'javascript:1']) assert.ok('never' in ask('iframe', bad)!, String(bad));
  assert.match((ask('AudioVisualiser', 'https://a.example/x.wav') as { sentence: string }).sentence, /from a\.example/);
  assert.notDeepEqual(ask('AudioVisualiser', 'https://a.example/x.wav'), ask('AudioVisualiser', 'https://b.example/x.wav'));
  assert.ok('never' in ask('AudioVisualiser', 'http://127.0.0.1:12000/x')!);
});
test('a sound or a picture comes from the web, and never from this machine', () => {
  const page = 'http://127.0.0.1:4177/';
  assert.deepEqual(fromWeb('/tone.wav', page), { url: 'http://127.0.0.1:4177/tone.wav' });
  assert.deepEqual(fromWeb('https://a.example/x', page), { url: 'https://a.example/x', host: 'a.example' });
  for (const bad of ['http://a.example/x', 'http://127.0.0.1:12000/x', 'https://127.0.0.1/x', 'https://127.1/x', 'https://2130706433/x', 'https://localhost/x', 'https://node.localhost./x', 'https://[::1]/x', 'https://[::ffff:127.0.0.1]/x', 'https://0.0.0.0/x', 'ws://a.example', 'javascript:1', '', undefined]) assert.equal(fromWeb(bad, page), undefined, String(bad));
});
test('who may not have a part reads why', () => assert.equal(refusal('builtin:we#iframe', { kind: 'element', tag: 'we-iframe', trusted: true, why: 'It loads a page.' }), 'builtin:we#iframe: only for views that come with the browser. It loads a page.'));
