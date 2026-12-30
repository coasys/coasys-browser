import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dnaOf } from '../src/ad4m/dna';
import { configOf } from '../src/ad4m/found';
import { shapeJson } from '../src/ad4m/kinds';
import { standing } from '../src/kinds/hanging';
import { type Drawing, Levels } from '../src/workspace/levels';
import { MemorySpace } from '../src/workspace/memory';
import { node as n, type Tree } from '../src/engine/tree';
import { tree } from './text';

/** `needs [<b>, <c>]` is a list of a thing, as a tree has it. */
const lists = (r: string): string => r.replace(/(\w+) \[([^\]]*)\]/g, (_, name: string, all: string) => `GROUP ( NAME ${name}, ${all.split(', ').map((x) => `REF ${x}`).join(', ')} )`);
/** A garden as a space on the one map. */
export function mapOf(kinds: string, groups: Record<string, string[]>): { m: Drawing; name: (i: number) => string; under: () => Record<string, string>; also: () => string[] } {
  const space = new MemorySpace(tree(`NEIGHBOURHOOD s\n  NAME "Beds"\n  ADDRESS "neighbourhood://s"\n  DNA\n    MAY ( VALUE create, VALUE edit )\n${kinds}${Object.entries(groups).map(([k, rows]) => `  GROUP\n    OF ${k}\n${rows.map((r, i) => `    RECORD ${lists(r).replace(/ \)$/, `, AT 2026-01-01T10:${String(i).padStart(2, '0')} )`)}`).join('\n')}\n`).join('')}`));
  const levels = new Levels({ open: (source, address, ask) => (source === 's' ? space.open(address, ask) : null), send: () => n('RECEIPT', 'new'), answerTo: () => Promise.resolve(undefined), watch: () => () => {} }, { start: [{ id: 's|', name: 'Beds', note: 'test' }], sources: ['s'], copies: 0, forSpaces: [], fits: () => undefined, asks: () => [], one: true });
  levels.arrived(['home', 's|']);
  const m = levels.map('s|')!;
  const name = (i: number) => m.things[i]!.id.split('|')[1]!;
  return { m, name, under: () => Object.fromEntries([...m.by].map((p, i) => [name(i), p < 0 ? '' : name(p)])), also: () => m.named.filter((x) => x.also).map((x) => `${name(x.a)} ${name(x.b)}`) };
}
const kind = (name: string, ...more: string[]) => `    SHAPE\n      NAME ${name}\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n${more.map((m) => `      RELATION ( ${m} )\n`).join('')}`;

test('a thing that names all it needs has these below it', () => {
  const { m, under } = mapOf(kind('Plot', 'NAME needs, SHAPE Plot, MANY'), { Plot: ['a ( title "All of it", needs [<b>, <c>] )', 'b ( title "One part", needs [<d>] )', 'c ( title "Another" )', 'd ( title "Deep" )'] });
  assert.deepEqual(under(), { a: '', b: 'a', c: 'a', d: 'b' });
  assert.equal(m.guess, undefined, 'the kind says it itself');
});

test('and one that names what it is part of stands below that', () => {
  assert.deepEqual(mapOf(kind('Plot', 'NAME part_of, SHAPE Plot'), { Plot: ['a ( title "All of it" )', 'b ( title "One part", part_of <a> )', 'd ( title "Deep", part_of <b> )'] }).under(), { a: '', b: 'a', d: 'b' });
});

test('things of another kind hang there by a field of theirs, one or many, and who does it is nothing to hang on', () => {
  const kinds = kind('Plot', 'NAME needs, SHAPE Plot, MANY', 'NAME who, SHAPE Gardener') + kind('Slip', 'NAME about', 'NAME writer, SHAPE Gardener') + kind('Seed', 'NAME fits, SHAPE Plot, MANY') + kind('Gardener');
  const { under } = mapOf(kinds, { Gardener: ['g ( title "Ada" )'], Plot: ['a ( title "All of it", needs [<b>], who <g> )', 'b ( title "One part" )'], Slip: ['s ( title "Wet here", about <b>, writer <g> )', 't ( title "Dry", writer <g> )', 'u ( title "Loose" )'], Seed: ['x ( title "Bean", fits [<a>, <b>] )'] });
  assert.deepEqual(under(), { g: 'heap:', a: '', b: 'a', s: 'b', t: 'g', u: 'heap:', x: 'a', 'heap:': '' });
});

test('with several above it it stands at the first of them, and the others are lines', () => {
  const { under, also } = mapOf(kind('Plot', 'NAME needs, SHAPE Plot, MANY'), { Plot: ['a ( title "A", needs [<c>, <d>] )', 'b ( title "B", needs [<c>] )', 'c ( title "C" )', 'd ( title "D", needs [<c>] )'] });
  assert.deepEqual(under(), { a: '', b: '', c: 'a', d: 'a' });
  assert.deepEqual(also().sort(), ['c b', 'c d']);
});

test('what goes round in a circle is opened, and nothing is lost', () => {
  assert.deepEqual(mapOf(kind('Plot', 'NAME needs, SHAPE Plot, MANY'), { Plot: ['a ( title "A", needs [<b>] )', 'b ( title "B", needs [<c>] )', 'c ( title "C", needs [<a>] )', 'd ( title "D", needs [<d>, <b>] )'] }).under(), { a: 'c', b: 'd', c: 'b', d: '' });
  assert.deepEqual([...standing([[1], [0]])], [-1, 0]);
  assert.deepEqual([...standing([[1], [2], [0, 3], []])], [1, 2, 3, -1]);
  // Two circles that lead to each other.
  const by = standing([[1], [0, 2], [3], [2, 0]]);
  for (let i = 0; i < 4; i++) { let [x, k] = [i, 0]; while (x >= 0 && k < 9) (x = by[x]!), k++; assert.ok(k < 9, `${i} comes to an end`); }
  assert.equal([...by].filter((x) => x < 0).length, 1);
  // Many, and as fast as a picture.
  const t = performance.now();
  standing(Array.from({ length: 5000 }, (_, i) => [(i * 7 + 1) % 5000]));
  assert.ok(performance.now() - t < 200);
});

test('where no kind is linked to itself the map goes by what it went by', () => {
  const kinds = kind('Bed') + kind('Plant', 'NAME bed, SHAPE Bed', 'NAME friends, SHAPE Bed, MANY');
  const { m, under } = mapOf(kinds, { Bed: ['a ( title "A" )', 'b ( title "B" )'], Plant: ['p ( title "P", bed <a>, friends [<a>, <b>] )', 'q ( title "Q", bed <a>, friends [<b>] )', 'r ( title "R", friends [<b>] )'] });
  assert.equal(m.guess, 'bed');
  assert.deepEqual(under(), { a: '', b: '', p: 'a', q: 'a', r: '' });
  assert.equal(mapOf(kind('Bed') + kind('Plant'), { Bed: ['a ( title "A" )'], Plant: ['p ( title "P" )'] }).m.guess, 'kind');
  const held = mapOf(kind('Bed', 'NAME holds, MANY') + kind('Plant'), { Bed: ['a ( title "A", holds [<p>, <q>] )'], Plant: ['p ( title "P" )', 'q ( title "Q" )'] });
  assert.deepEqual(held.under(), { a: '', p: 'a', q: 'a' });
});

test('a kind this page makes says which field is its name', () => {
  const marked = (shapes: object[]) => shapes.flatMap((s) => (s as { properties: { name?: string; identity?: boolean }[] }).properties.filter((p) => p.identity).map((p) => p.name));
  const { shapes } = dnaOf(tree(`PERSPECTIVE s\n  DNA\n    SHAPE\n      NAME Plot\n      PROPERTY ( NAME colour, TYPE string )\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n    SHAPE\n      NAME Slip\n      PROPERTY ( NAME when, TYPE time )\n      PROPERTY ( NAME words, TYPE string, REQUIRED )\n`) as Tree);
  assert.deepEqual(marked(shapes), ['title', 'words']);
  const field = (name: string, more = {}) => ({ name, type: 'string', whatFor: '', required: false, many: false, options: [] as string[], of: '', ...more });
  const change = { name: 'Plot', whatFor: '', add: [field('colour', { options: ['a', 'b'] }), field('sentence', { required: true })] } as unknown as Parameters<typeof shapeJson>[0];
  assert.deepEqual(marked([shapeJson(change, 'x')]), ['sentence']);
});

test('what is said in a call is read three seconds after somebody paused', () => {
  assert.equal((configOf('c', undefined, [], { we: false, call: 'c', line: 'l', type: ['t', 'v'], text: { name: 'text', path: 'p' }, to: { name: 'on', path: 'o', held: false } }) as { debounceMs: number }).debounceMs, 3000);
});
