/** The documents for agents that write views: what they say has to be right for a view that comes from a space. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { quoted } from '../../scripts/agent-docs-read.mjs';
import { VIEW_SHAPE } from '../src/ad4m/kinds';
import { documents } from '../src/agent/docs';
import { list as coasys } from '../src/components/libraries/coasys.list';
import { html } from '../src/components/libraries/html';
import { list as we, takes } from '../src/components/libraries/we.list';
import type { Tree } from '../src/engine/tree';
import { check } from '../src/kinds/views';
import { engine, tree } from './text';

const all = documents(quoted((path: string) => readFileSync(`${process.cwd()}/${path}`, 'utf8')), '0123456789abcdef');
const page = new Map(all.flatMap(([topics, text]) => topics.map((t) => [t, text] as const)));
const reads = { tree, add: (name: string, text: string) => void engine.addView(name, text), fits: (name: string) => engine.fits(name) };
const quotes = (text: string): string[] => [...text.matchAll(/```\n([^]*?)\n```/g)].map((m) => m[1]!);
const USES = ['we', 'coasys', 'html'].map((p) => `  USES ( PREFIX ${p}, ADDRESS builtin:${p} )`).join('\n');

test('each part that a view from a space may have has a page, and the others say why not', () => {
  for (const [prefix, list] of [['we', we], ['coasys', coasys]] as const) for (const d of list) {
    const text = page.get(`components/${prefix}:${d.name}`);
    assert.ok(text?.includes(`# ${prefix}:${d.name}\n`), d.name);
    assert.equal(/Only the views that come with the browser may use it/.test(text), Boolean(d.trusted), d.name);
    if (!d.trusted) assert.ok(new RegExp(`${prefix}:${d.name}(: | \\(with | \\(the person)|\\b${d.name}[,)]`).test(page.get('components')!), d.name);
  }
  for (const d of we.filter((x) => x.asks)) {
    assert.ok(page.get('components')!.includes(`- we:${d.name} (the person is asked): `), d.name);
    assert.ok(page.get(`components/we:${d.name}`)!.includes(`“${d.asks}”`), d.name);
  }
  assert.match(page.get('components/we:modal')!, /only right after a press/);
  assert.doesNotMatch(page.get('components/we:iframe')!, /right after a press|allow:/);
  assert.ok(!page.get('components')!.includes('- we:ToastContainer'));
  assert.equal(page.get('components/we:table-cell'), page.get('components/we:table'));
  for (const d of html.list()) assert.ok(page.get('components/html')!.includes(`html:${d.name}:`), d.name);
});
test('every example is a view the browser takes from a space', () => {
  let n = 0;
  for (const topic of page.keys()) for (const q of quotes(page.get(topic)!)) {
    if (q.startsWith('{')) continue;
    const text = /^(VIEW|FRAGMENT)\b/.test(q) ? q : `VIEW\n  FORMAT 1\n${USES}\n  FOR Book\n  BODY\n    ${q}`;
    assert.deepEqual(check(text, reads).errors, [], topic);
    n++;
  }
  assert.ok(n > 80, String(n));
});
test('no page offers a property that is not taken from a view of a space', () => {
  for (const d of we.filter((x) => !x.trusted)) {
    const text = page.get(`components/we:${d.name}`)!.split(/^# /m).find((x) => x.startsWith(`we:${d.name}\n`))!;
    const said = [...text.split('Properties:\n')[1]?.split('\n\n')[0]?.matchAll(/^- (\S+): /gm) ?? []].map((m) => m[1]!);
    assert.deepEqual(said.filter((p) => !takes(d.name)(p)), [], d.name);
  }
  assert.ok(!/^- open:/m.test(page.get('components/we:tooltip')!));
  assert.ok(!/position:.*\bfixed\b/.test(page.get('components/look')!));
});
test('the class of a view is the one the browser looks for', () => assert.deepEqual(JSON.parse(quotes(page.get('views/class')!)[0]!), JSON.parse(JSON.stringify(VIEW_SHAPE))));
test('every page is small, and leads only to pages that are there', () => {
  for (const [topic, text] of page) {
    assert.ok(Buffer.byteLength(text) < 7000, `${topic}: ${Buffer.byteLength(text)}`);
    assert.ok(text.startsWith('# ') && !text.includes('data:image'), topic);
    for (const [, to] of text.matchAll(/topic="([^"]+)"/g)) assert.ok(page.has(to!), `${topic} leads to ${to}`);
  }
  const parts = (t: Tree): number => 1 + t[3].reduce((s, c) => s + parts(c), 0);
  assert.ok(parts(tree(quotes(page.get('views')!)[0]!)) > 50);
});
