// from coasys/we, packages/schema-system/shared/tests/spanningForest.test.ts, commit 0e712f95e42fa90fca82027ca8384b94241f9deb, MIT
import assert from 'node:assert/strict';
import { test } from 'node:test';

const describe = (_name: string, fn: () => void) => fn();

import { spanningForest } from '../src/map/spanningForest.ts';

const eq = (actual: unknown, expected: unknown): void => {
  const norm = (v: unknown): unknown => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v;
  assert.deepEqual(norm(actual), norm(expected));
};
const match = (actual: object | undefined, expected: object): void => {
  assert.ok(actual);
  for (const [k, v] of Object.entries(expected)) assert.deepEqual((actual as Record<string, unknown>)[k], v);
};

/**
 * The one tree the sidebar's Knowledge shows.
 *
 * Oldest structural link wins; a later link into a card that has a parent is a reference; a link that
 * would close a cycle is a reference; typed links never build the tree; a card with no structural link
 * is not in it.
 */


const link = (id: string, source: string, target: string, createdAt: string, relationshipTypeId = '') => ({
  id,
  source,
  target,
  createdAt,
  relationshipTypeId,
});
const at = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString();
const cards = (...ids: string[]) => ids.map((id) => ({ id }));

describe('spanningForest', () => {
  test('puts a target under its source, and the source at the top, as interpretation writes a link', () => {
    const f = spanningForest(cards('goal', 'a'), [link('l1', 'goal', 'a', at(1))]);
    eq(f.roots, ['goal']);
    eq(f.children, { goal: ['a'] });
    eq(f.references, {});
  });

  test('keeps the oldest link as the parent, whatever order the links are given in', () => {
    const newer = link('l2', 'other', 'a', at(5));
    const older = link('l1', 'goal', 'a', at(2));
    const f = spanningForest(cards('goal', 'other', 'a'), [newer, older]);
    eq(f.children.goal, ['a']);
    assert.equal(f.children.other, undefined);
  });

  test('shows a later second parent as a reference under it', () => {
    const f = spanningForest(cards('goal', 'other', 'a'), [
      link('l1', 'goal', 'a', at(1)),
      link('l2', 'other', 'a', at(2)),
    ]);
    eq(f.children, { goal: ['a'] });
    eq(f.references, { other: ['a'] });
    eq(f.roots, ['goal', 'other']);
  });

  test('shows a link that would close a cycle as a reference', () => {
    const f = spanningForest(cards('a', 'b', 'c'), [
      link('l1', 'b', 'a', at(1)),
      link('l2', 'c', 'b', at(2)),
      link('l3', 'a', 'c', at(3)),
    ]);
    // c is the top; b under c; a under b. The link a -> c would make c sit under a.
    eq(f.roots, ['c']);
    eq(f.children, { b: ['a'], c: ['b'] });
    eq(f.references, { a: ['c'] });
  });

  test('ignores a typed link, and a link to itself, or to a card that is not placed', () => {
    const f = spanningForest(cards('a', 'b'), [
      link('l1', 'b', 'a', at(1), 'depends-on'),
      link('l2', 'a', 'a', at(2)),
      link('l3', 'ghost', 'a', at(3)),
    ]);
    eq(f.roots, []);
    eq(f.children, {});
    eq(f.references, {});
  });

  test('leaves out a card with no structural link, and one with only typed links', () => {
    const f = spanningForest(cards('goal', 'a', 'lonely', 'typed'), [
      link('l1', 'goal', 'a', at(1)),
      link('l2', 'goal', 'typed', at(2), 'blocks'),
    ]);
    const shown = [...f.roots, ...Object.values(f.children).flat(), ...Object.values(f.references).flat()];
    eq(shown.sort(), ['a', 'goal']);
  });

  test('shows a card that only references point at as a top, with the reference under it', () => {
    const f = spanningForest(cards('goal', 'b', 'a'), [link('l1', 'goal', 'a', at(1)), link('l2', 'b', 'a', at(2))]);
    eq(f.roots, ['goal', 'b']);
    eq(f.children, { goal: ['a'] });
    eq(f.references, { b: ['a'] });
  });

  test('decides the same way for equal timestamps, by link id', () => {
    const l1 = link('l1', 'x', 'a', at(1));
    const l2 = link('l2', 'y', 'a', at(1));
    const nodes = cards('x', 'y', 'a');
    const one = spanningForest(nodes, [l1, l2]);
    const two = spanningForest(nodes, [l2, l1]);
    eq(two, one);
    eq(one.children, { x: ['a'] });
    eq(one.references, { y: ['a'] });
  });

  test('moves a card to its next-oldest parent when its tree link is deleted', () => {
    const l1 = link('l1', 'goal', 'a', at(1));
    const l2 = link('l2', 'other', 'a', at(2));
    const l3 = link('l3', 'third', 'a', at(3));
    const nodes = cards('goal', 'other', 'third', 'a');
    eq(spanningForest(nodes, [l1, l2, l3]).children, { goal: ['a'] });
    const after = spanningForest(nodes, [l2, l3]);
    eq(after.children, { other: ['a'] });
    eq(after.references, { third: ['a'] });
  });

  test('never moves a placed card when a newer link arrives', () => {
    const before = spanningForest(cards('goal', 'other', 'a'), [link('l1', 'goal', 'a', at(1))]);
    const after = spanningForest(cards('goal', 'other', 'a'), [
      link('l1', 'goal', 'a', at(1)),
      link('l9', 'other', 'a', at(9)),
    ]);
    eq(after.children, before.children);
  });

  test('shows the same pair said twice once', () => {
    const f = spanningForest(cards('goal', 'a'), [link('l1', 'goal', 'a', at(1)), link('l2', 'goal', 'a', at(2))]);
    eq(f.children, { goal: ['a'] });
    eq(f.references, {});
  });

  test('lists every card below a card, nearest first, for a tree that is only nested so far', () => {
    const f = spanningForest(cards('r', 'a', 'b', 'c'), [
      link('l1', 'r', 'a', at(1)),
      link('l2', 'a', 'b', at(2)),
      link('l3', 'b', 'c', at(3)),
    ]);
    eq(f.descendants.r, ['a', 'b', 'c']);
    eq(f.descendants.a, ['b', 'c']);
    assert.equal(f.descendants.c, undefined);
  });

  test('keys cards by id, with the entries it was given', () => {
    const goal = { id: 'goal', title: 'Goal' };
    const f = spanningForest([goal, { id: 'a' }], [link('l1', 'goal', 'a', at(1))]);
    assert.equal(f.cards.goal, goal);
  });

  test('answers an empty forest for input that is not lists', () => {
    eq(spanningForest(undefined, 'x'), {
      roots: [],
      children: {},
      references: {},
      descendants: {},
      cards: {},
    });
  });

  test('orders links without a creation time after those with one', () => {
    const f = spanningForest(cards('x', 'y', 'a'), [
      { id: 'l0', source: 'x', target: 'a', relationshipTypeId: '' },
      link('l1', 'y', 'a', at(1)),
    ]);
    eq(f.children, { y: ['a'] });
    eq(f.references, { x: ['a'] });
  });
});
