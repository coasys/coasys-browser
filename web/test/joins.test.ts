import assert from 'node:assert/strict';
import { test } from 'node:test';
import { relink } from '../src/below';
import { tieOfMap } from '../src/connect';
import { readDescription } from '../src/describe';
import type { Drawing, Named } from '../src/levels';
import { MemorySpace } from '../src/memory';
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
