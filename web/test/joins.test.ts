import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Lines, relink, wayBelow } from '../src/map/below';
import { tieOfMap } from '../src/map/connect';
import { readDescription } from '../src/kinds/describe';
import type { Drawing, Named } from '../src/workspace/levels';
import { MemorySpace } from '../src/workspace/memory';
import { tree } from './text';

const DNA = (more: string) => `NEIGHBOURHOOD plot
  NAME "Plot"
  DNA
    MAY ( VALUE create, VALUE edit )
    SHAPE ( NAME Aim, PROPERTY ( NAME title, TYPE string, REQUIRED ), RELATION ( NAME needs, SHAPE Aim, MANY ), RELATION ( NAME part_of, SHAPE Aim ) )
    SHAPE ( NAME Slip, PROPERTY ( NAME text, TYPE string, REQUIRED ), RELATION ( NAME on, SHAPE Aim ) )
  GROUP ( OF Aim, ${['goal', 'a', 'b', 'c'].map((id) => `RECORD ${id} ( title "${id}" )`).join(', ')} )
  GROUP ( OF Slip, RECORD s ( text "s"${more} ) )
`;
/** goal, a and b below it, c below a, s on a or loose. */
function world(rels: Drawing['rels'], by: number[]) {
  const space = new MemorySpace(tree(DNA('')));
  const ids = ['goal', 'a', 'b', 'c', 's'];
  const m = { rels, by, things: ids.map((id) => ({ id: `plot|${id}`, name: id })), at: new Map(ids.map((id, i) => [`plot|${id}`, i])) } as unknown as Drawing;
  return { allOf: () => m, about: (_: string, a: string) => readDescription(space.open(a, ['DESCRIBE', null, false, []])), tree: (id: string) => space.open(id.split('|')[1]!) };
}
const [DOWN, UP, ON] = [{ kind: 'Aim', field: 'needs', down: true }, { kind: 'Aim', field: 'part_of', down: false }, { kind: 'Slip', field: 'on', down: false }];
const BY = [-1, 0, 0, 1, -1];

test('where the parent names its children, the new one gets it and the old one loses it', () => {
  const w = world([DOWN, ON], BY);
  assert.deepEqual(relink(w, 'plot|c', 'plot|b'), [{ address: 'b', action: 'needs.put', values: { needs: 'c' } }, { address: 'a', action: 'needs.take', values: { needs: 'c' } }]);
});
test('where the child names its one parent, it names another', () => {
  assert.deepEqual(relink(world([UP, ON], BY), 'plot|c', 'plot|b'), [{ address: 'c', action: 'edit', values: { part_of: 'b' } }]);
});
test('one that hung on nothing only gets a link, of its own kind', () => {
  assert.deepEqual(relink(world([DOWN, ON], BY), 'plot|s', 'plot|b'), [{ address: 's', action: 'edit', values: { on: 'b' } }]);
});
test('not below what hangs on it, not below itself, not where it is already, and not where the kinds have no word for it', () => {
  const w = world([DOWN, ON], BY);
  for (const [a, b] of [['a', 'c'], ['a', 'a'], ['goal', 'c'], ['c', 'a'], ['b', 's']]) assert.equal(relink(w, `plot|${a}`, `plot|${b}`), undefined, `${a} ${b}`);
});
test('a line of the map is the field of who has it, whichever way it is drawn, or the record it is', () => {
  const m = { things: [{ id: 'p|x' }, { id: 'p|y' }] } as unknown as Drawing;
  const line = (n: Partial<Named>) => tieOfMap(m, { a: 0, b: 1, word: 'w', ...n });
  assert.deepEqual([line({ field: 'on' }).key, line({ field: 'needs', back: true }).key, line({ record: 'r', drawn: true, by: 'did:x' }).key], ['p|x.on>p|y', 'p|y.needs>p|x', 'r']);
  assert.equal(line({ field: 'needs', back: true }).a, 'p|y');
});

// ---- where the kinds have nothing for two things ----

const how = { from: 'source', to: 'target', words: 'label', fromKind: 'a_kind', key: 'key', below: 'includes' };
const lines: Lines = { name: 'Line', how, make: 'create', values: (from, to, words) => ({ source: from, target: to, label: words, a_kind: 'K', key: `${from} ${to}` }) };
test('what no kind puts below another goes there by a connection with the words for it, and comes off what it hung on', () => {
  const w = world([DOWN], BY);
  const line = (from: string, to: string) => ({ address: 'Line', action: 'create', values: { source: from, target: to, label: 'includes', a_kind: 'K', key: `${from} ${to}` } });
  assert.deepEqual(relink(w, 'plot|s', 'plot|b', lines), [line('b', 's')]);
  assert.deepEqual(relink(w, 'plot|b', 'plot|s', lines), [line('s', 'b'), { address: 'goal', action: 'needs.take', values: { needs: 'b' } }]);
});
test('a kind for connections that has no words for it puts nothing below, and it is said why', () => {
  const w = world([DOWN], BY);
  assert.equal(relink(w, 'plot|s', 'plot|b', { ...lines, how: { ...how, below: undefined } }), undefined);
  const way = wayBelow(w, 'plot|s', 'plot|b');
  assert.ok(way.no && way.kind);
  assert.match(wayBelow(w, 'plot|a', 'plot|c', lines).no ?? '', /circle/);
  assert.match(wayBelow(w, 'plot|s', 'plot|b', { ...lines, make: undefined }).no ?? '', /can not change/);
  assert.equal((wayBelow(w, 'plot|c', 'plot|a', lines) as { there?: boolean }).there, true);
});
test('a field nobody can write is no way to hang something: then it is a connection', () => {
  const w = world([UP], BY);
  const fixed = { ...w, about: (s: string, a: string) => { const d = w.about(s, a); const kind = d?.each ?? d; for (const f of kind?.fields ?? []) if (f.name === 'part_of') f.fixed = true; return d; } };
  assert.equal(relink(fixed, 'plot|b', 'plot|c', lines)?.[0]?.address, 'Line');
});
test('what hangs on nothing is there already, and what hangs on something can come off it', () => {
  const w = world([DOWN, ON], BY);
  assert.equal(relink(w, 'plot|s', undefined, lines), undefined);
  assert.deepEqual(relink(w, 'plot|c', undefined, lines), [{ address: 'a', action: 'needs.take', values: { needs: 'c' } }]);
});
