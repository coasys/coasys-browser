import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bundleDna } from '../src/ad4m/dna';
import { readNote } from '../src/ad4m/kinds';
import { fieldOf } from '../src/map/arrange';
import type { Description } from '../src/kinds/describe';
import { ghosts } from '../src/map/ghosts';
import type { Drawing } from '../src/workspace/levels';
import { chart } from '../src/map/map';
import { kindOf, type Shape } from '../src/kinds/shapes';
import { asked, meant, ordered, placesFor, type Suggestion, tieOf } from '../src/calls/suggest';
import { node, part, textOf } from '../src/engine/tree';
import { placeTree } from '../src/map/treeplace';

const one = (name: string, more: Partial<Suggestion> = {}): Suggestion => ({ id: `s|${name}`, address: name, source: 's', call: 'c', name, kind: 'State', label: 'state', first: 99, run: 'r1', made: '10:00', by: '', said: '', line: '', own: true, hangs: true, up: { id: 's|up', name: 'up' }, ...more });
const names = (l: Suggestion[]) => l.map((s) => s.name).join('');
test('those with a place come first, then the newest reading, then what its kind puts first, then the newest line', () => {
  const list = [one('a', { up: undefined, run: 'r2', made: '11:00' }), one('b'), one('c', { run: 'r2', made: '11:00', said: '10:58' }), one('d', { run: 'r2', made: '11:01', said: '10:59' }), one('e', { run: 'r2', made: '11:00', first: 1 }), one('f', { up: undefined, hangs: false, run: 'r3', made: '12:00' }), one('g', { change: 'x', run: 'r3', made: '12:00' })];
  assert.equal(names(ordered(list)), 'fedcbag');
  assert.equal(names(ordered([...list].reverse())), 'fedcbag', 'the same for everybody, however it came');
  assert.equal(names(asked([one('a', { by: 'me' }), one('b', { by: 'you', run: 'r2', made: '11:00' }), one('c')], 'me')), 'abc', 'mine are asked first');
});
const kinds: Record<string, unknown> = { State: { name: 'State', fields: [{ name: 'requires', of: 'State', many: true }] }, Note: { name: 'Note', fields: [{ name: 'on', of: '' }] }, Task: { name: 'Task', fields: [{ name: 'part_of', of: 'Task' }] } };
const kind = (n: string) => kinds[n] as Description | undefined;
const rels = [{ kind: 'State', field: 'requires', down: true }, { kind: 'Note', field: 'on', down: false }, { kind: 'Task', field: 'part_of', down: false }];
test('what can hang where is said by the kinds, whichever of the two names the other', () => {
  assert.deepEqual(tieOf(rels, kind, 'State', 'State'), rels[0]);
  assert.deepEqual(tieOf(rels, kind, 'Note', 'State'), rels[1]);
  assert.deepEqual(tieOf(rels, kind, 'Task', 'Task'), rels[2]);
  assert.equal(tieOf(rels, kind, 'State', 'Note'), undefined);
  assert.equal(tieOf(rels, kind, 'Task', 'State'), undefined);
});
const f = fieldOf(1168, 700);
/** A goal with some below it, and each of these with some. */
const by = (a: number, b: number): number[] => [-1, ...Array.from({ length: a }, () => 0), ...Array.from({ length: a * b }, (_, i) => 1 + (i % a))];
test('two places for one that has none: by the words, and else those with most below them', () => {
  const up = by(3, 2);
  const m = { ...chart(up, f), things: ['We release the beta', 'People tell us what they think', 'The map can be read', 'It runs fast', 'a1', 'b1', 'c1', 'a2', 'b2', 'c2'].map((name, i) => ({ id: `s|${i}`, name })) } as unknown as Drawing;
  const to = (name: string, line = '') => placesFor(one(name, { line }), m, () => true, () => 'State').map((p) => p.name);
  assert.equal(to('Every map has a legend that can be read')[0], 'The map can be read');
  assert.equal(to('There is a form', 'so that people tell us what they miss')[0], 'People tell us what they think');
  assert.deepEqual(to('Xyz qrs').length, 2);
  assert.equal(to('Xyz qrs')[0], 'We release the beta');
  assert.deepEqual(placesFor(one('The map'), m, () => false, () => 'State'), []);
});
test('it stands beside what it would hang on, on nothing else, and nothing moves for it', () => {
  for (const [a, b] of [[3, 0], [5, 3], [8, 2], [1, 0]] as const) for (const tree of [false, true]) {
    const up = by(a, b);
    const m = tree ? placeTree(up, f) : chart(up, f);
    const was = JSON.stringify([...m.x, ...m.y]);
    const at = [0, 1, 1];
    const all = ghosts(m, at, f);
    assert.equal(JSON.stringify([...m.x, ...m.y]), was);
    assert.deepEqual(ghosts(m, at, f), all, 'the same each time');
    const spot = all.map((g, i) => ({ x: m.x[at[i]!]! + g.dx, y: m.y[at[i]!]! + g.dy, r: g.r, w: g.w ?? 0, h: g.h ?? 0 }));
    spot.forEach((s, i) => {
      for (let k = 0; k < up.length; k++) {
        const over = tree ? Math.min(s.x + s.w / 2, m.x[k]! + m.box!.w[k]! / 2) - Math.max(s.x - s.w / 2, m.x[k]! - m.box!.w[k]! / 2) > 1e-9 && Math.min(s.y + s.h / 2, m.y[k]! + m.box!.h[k]! / 2) - Math.max(s.y - s.h / 2, m.y[k]! - m.box!.h[k]! / 2) > 1e-9 : Math.hypot(s.x - m.x[k]!, s.y - m.y[k]!) < s.r + m.r[k]!;
        assert.ok(!over, `${a} ${b} ${tree ? 'tree' : 'round'}: number ${i} lies on ${k}`);
      }
      const near = Math.hypot(s.x - m.x[at[i]!]!, s.y - m.y[at[i]!]!);
      assert.ok(near < 0.75, `${a} ${b} ${tree}: near it, ${near}`);
    });
    for (let i = 0; i < 3; i++) for (let k = 0; k < i; k++) assert.ok(tree ? Math.abs(spot[i]!.x - spot[k]!.x) + 1e-9 >= spot[i]!.w || Math.abs(spot[i]!.y - spot[k]!.y) + 1e-9 >= spot[i]!.h : Math.hypot(spot[i]!.x - spot[k]!.x, spot[i]!.y - spot[k]!.y) >= spot[i]!.r + spot[k]!.r, 'and not on each other');
  }
});

test('a set can have other words for the model than for people, and each gets their own', () => {
  const n = node;
  const shape = n('SHAPE', null, n('NAME', 'State'), n('ADDRESS', 'x://State'), n('WHAT_FOR', 'What we want'), n('MODEL', 'Return []'), n('SUGGEST', 1), n('PROPERTY', null, n('NAME', 'title'), n('TYPE', 'string'), n('WHAT_FOR', 'in one sentence')), n('PROPERTY', null, n('NAME', 'status'), n('TYPE', 'string'), n('WHAT_FOR', 'how far it is'), n('MODEL', 'leave this out')));
  const { shapes, links } = bundleDna([shape], [], () => undefined);
  const json = shapes[0] as { target_class: string; interpretation_hint: string; properties: { name?: string; interpretation_hint?: string }[] };
  assert.deepEqual([json.interpretation_hint, json.properties.find((p) => p.name === 'status')?.interpretation_hint, json.properties.find((p) => p.name === 'title')?.interpretation_hint], ['Return []', 'leave this out', 'in one sentence']);
  const note = readNote((links[0] as { target: string }).target);
  assert.equal(note.first, 1);
  const read = n('DESCRIPTION', '', ...kindOf('State', new Map([['State', { name: 'State', cls: 'x://State', parents: [], abstract: false, hint: json.interpretation_hint, properties: json.properties, ...note } as unknown as Shape]]), []));
  assert.equal(textOf(read, 'WHAT_FOR'), 'What we want');
  assert.deepEqual(read[3].filter((f) => f[0] === 'FIELD').map((f) => part(f, 'WHAT_FOR')?.[1]), ['in one sentence', 'how far it is']);
});

test('it goes below the one that is spoken of by its name, and where none is, below nothing', () => {
  const all = { things: [{ id: 's|fair', name: 'The summer fair' }, { id: 's|food', name: 'Food at the fair' }, { id: 's|tents', name: 'Tents' }] } as unknown as Drawing;
  const to = (name: string, line = '', takes = () => true) => meant({ name, line }, all, takes)?.id;
  assert.equal(to('Paint the sign', 'for the summer fair we need a sign'), 's|fair');
  assert.equal(to('Ask who brings food to the fair'), 's|food');
  assert.equal(to('The fair is on Sunday'), undefined, 'one word of two is not its name');
  assert.equal(to('Order the tents', '', () => false), undefined);
});
test('what goes into the place itself stands beside the middle, on nothing else', () => {
  const m = chart([-1, -1, -1], f);
  const [g] = ghosts(m, [-1], f);
  const at = [m.middle!.x + g!.dx, m.middle!.y + g!.dy];
  for (const i of [0, 1, 2]) assert.ok(Math.hypot(at[0]! - m.x[i]!, at[1]! - m.y[i]!) >= g!.r + m.r[i]!);
  assert.ok(Math.hypot(g!.dx, g!.dy) > m.middle!.r + g!.r);
});
