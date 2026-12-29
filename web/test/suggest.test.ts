import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldOf } from '../src/arrange';
import type { Description } from '../src/describe';
import { ghosts } from '../src/ghosts';
import type { Drawing } from '../src/levels';
import { chart } from '../src/map';
import { asked, ordered, placesFor, type Suggestion, tieOf } from '../src/suggest';
import { placeTree } from '../src/treeplace';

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
