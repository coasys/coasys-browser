import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe } from '../src/kinds/describe';
import { countOf, free, meansOf, moved, none, nowOf, put, treesOf } from '../src/dna/dna-draft';
import { aspectsOf, type Edits, editsIn, editTrees, type Made, reshaped, whyNot } from '../src/dna/dna-edit';
import { MemorySpace } from '../src/workspace/memory';
import type { PropertyShape, Shape } from '../src/kinds/shapes';
import { node as n, part, textOf, type Tree } from '../src/engine/tree';
import { tree } from './text';

const YARD = `PERSPECTIVE yard
  NAME "Yard"
  ME did:x:me
  DNA
    MAY ( VALUE create, VALUE edit, VALUE dna )
    SHAPE ( NAME Job, LABEL job, PROPERTY ( NAME title, TYPE string, REQUIRED ), PROPERTY ( NAME due, TYPE time ), PROPERTY ( NAME size, TYPE string, ONE_OF ( VALUE small, VALUE large ) ), PROPERTY ( NAME cost, TYPE number ), RELATION ( NAME after, SHAPE Job ) )
  GROUP
    OF Job
    RECORD j1 ( title "Rake", size small )
    RECORD j2 ( title "Dig", size large, due 2026-12-30T10:00:00.000Z )
`;
const act = (t: Tree): Tree => ['EMIT', null, false, [['OP', 'act', false, [['ARG', '', false, []], ['ARG', 'shape', false, []], ['ARG', null, false, [t]]]]]];
const yard = () => new MemorySpace(tree(YARD));
const each = (s: MemorySpace, kind = 'Job') => describe((a, ask) => s.open(a, ask), kind)!.each!;
const send = (s: MemorySpace, edits: Edits, ...more: Tree[]): Tree => s.act(act(n('SHAPE', null, n('NAME', 'Job'), ...more, ...editTrees(edits))));
const one = (name: string, to: object, was: object): Edits => ({ fields: [{ name, to, was }], gone: [] });
const why = (t: Tree) => (t[0] === 'REFUSAL' ? textOf(t, 'WHAT') : '');

test('a change goes as a tree and comes out as it went in', () => {
  const e: Edits = { fields: [{ name: 'due', to: { label: 'ready by', needed: true, many: false, hide: false, words: [{ value: 'a', label: 'A', hue: 45 }] }, was: { label: 'due' } }], gone: ['cost'], order: { to: ['b', 'a'], was: ['a', 'b'] } };
  const { edits, rest, only } = editsIn(n('SHAPE', null, n('NAME', 'Job'), ...editTrees(e)));
  assert.deepEqual(edits, e);
  assert.deepEqual([rest[3].map((c) => c[0]), only], [['NAME'], true]);
  assert.equal(editsIn(n('SHAPE', null, n('NAME', 'Job'))).edits, undefined);
});

test('another word for a property: its name in the DNA stays, and so does what things have there', () => {
  const s = yard();
  assert.equal(why(send(s, one('due', { label: 'ready by' }, { label: 'due' }))), '');
  const f = each(s).fields.find((x) => x.name === 'due')!;
  assert.deepEqual([f.label, f.named], ['ready by', true]);
  assert.match(JSON.stringify(s.open('j2')), /2026-12-30/);
  assert.match(why(send(s, one('cost', { label: 'READY BY' }, { label: 'cost' })))!, /There is a “READY BY” already/);
  assert.match(why(send(s, one('cost', { label: '  ' }, { label: 'cost' })))!, /needs a name/);
});

test('hidden it is not shown and nothing is lost; shown again it is as it was', () => {
  const s = yard();
  send(s, one('due', { hide: true }, { hide: false }));
  assert.ok(!each(s).fields.some((x) => x.name === 'due'));
  assert.deepEqual(each(s).hidden!.map((x) => x.name), ['due']);
  const group = part(s.open('Job')!, 'CAN') ?? s.open('Job')!;
  assert.doesNotMatch(JSON.stringify(group[3].filter((c) => c[0] === 'ACTION' || c[0] === 'CAN')), /"NAME","due"/, 'who makes one is not asked for it');
  send(s, one('due', { hide: false }, { hide: true }));
  assert.ok(each(s).fields.some((x) => x.name === 'due') && !each(s).hidden);
  assert.match(why(send(s, one('title', { hide: true }, { hide: false })))!, /is needed|is called by/);
});

test('what would take something away from the things that are there is refused, with how many', () => {
  const s = yard();
  assert.match(why(send(s, { fields: [], gone: ['size'] }))!, /2 of “job” have a value in “size”\. Hide it instead/);
  assert.match(why(send(s, one('due', { needed: true }, { needed: false })))!, /1 of “job” has no “due”, and would not be found any more/);
  assert.match(why(send(s, one('due', { type: 'number' }, { type: 'time' })))!, /stays/);
  assert.match(why(send(s, { fields: [], gone: ['title'] }))!, /is called by/);
  assert.equal(each(s).fields.length, 5, 'nothing of it was changed');
  // What no thing has a value in can go, be needed no more, and be of another kind.
  assert.equal(why(send(s, one('cost', { type: 'string' }, { type: 'number' }))), '');
  assert.equal(why(send(s, { fields: [], gone: ['cost'] })), '');
  assert.ok(!each(s).fields.some((x) => x.name === 'cost'));
  assert.equal(why(send(s, one('size', { needed: true }, { needed: false }))), '', 'every one has a size');
});

test('two who change the same model: other properties do not meet, the same one is refused with what it is now', () => {
  const s = yard();
  assert.equal(why(send(s, one('due', { label: 'ready by' }, { label: 'due' }))), '');
  assert.equal(why(send(s, one('cost', { label: 'price' }, { label: 'cost' }))), '');
  assert.match(why(send(s, one('due', { label: 'until' }, { label: 'due' })))!, /Somebody changed “ready by” meanwhile: it is called “ready by” now/);
  assert.equal(each(s).fields.find((x) => x.name === 'due')!.label, 'ready by');
  // Both said the same: that is no fault.
  assert.equal(why(send(s, one('due', { label: 'ready by' }, { label: 'due' }))), '');
  // Two aspects of one property.
  assert.equal(why(send(s, one('due', { hide: true }, { hide: false }))), '');
  assert.match(why(send(s, one('gone', { label: 'x' }, { label: 'old' })))!, /took “old” away meanwhile/);
  const words = [{ value: 'small', label: 'small' }, { value: 'large', label: 'large' }];
  assert.equal(why(send(s, one('size', { words: [...words, { value: 'huge', label: 'huge' }] }, { words }))), '');
  assert.match(why(send(s, one('size', { words: words.slice(0, 1) }, { words })))!, /its words are small, large, huge now/);
});

test('the words of a choice: another word and colour, the value in things stays', () => {
  const s = yard();
  const was = [{ value: 'small', label: 'small' }, { value: 'large', label: 'large' }];
  assert.equal(why(send(s, one('size', { words: [{ value: 'large', label: 'big', hue: 360 }, { value: 'small', label: 'small' }] }, { words: was }))), '');
  assert.deepEqual(each(s).fields.find((x) => x.name === 'size')!.options, [{ value: 'large', label: 'big', hue: 360 }, { value: 'small', label: 'small' }]);
  assert.match(JSON.stringify(s.open('j2')), /"large"/);
  assert.match(why(send(s, one('size', { words: [{ value: 'a', label: 'x' }, { value: 'b', label: 'X' }] }, {})))!, /is there once/);
});

test('the order stays for everybody, and what comes later stands after it', () => {
  const s = yard();
  send(s, { fields: [], gone: [], order: { to: ['title', 'cost', 'size', 'due', 'after'], was: ['title', 'due', 'size', 'cost', 'after'] } });
  assert.deepEqual(each(s).fields.map((f) => f.name), ['title', 'cost', 'size', 'due', 'after']);
  send(s, { fields: [{ name: 'place', to: { label: 'where it is' }, was: {} }], gone: [] }, n('PROPERTY', null, n('NAME', 'place'), n('TYPE', 'string')));
  assert.deepEqual(each(s).fields.map((f) => f.label).at(-1), 'where it is');
});

test('what the shape itself gets: a link stays a link, and nothing else of it is touched', () => {
  const link = { path: 'x://a', name: 'a', relation_kind: 'hasOne', node_kind: 'IRI', max_count: 1, target_class_name: 'B', adder: [{ x: 1 }], extra: 7 } as PropertyShape;
  assert.deepEqual(reshaped(link, { many: true }), { path: 'x://a', name: 'a', relation_kind: 'hasMany', node_kind: 'IRI', target_class_name: 'B', adder: [{ x: 1 }], extra: 7 });
  const text = { path: 'x://t', name: 't', datatype: 'x#string', max_count: 1, setter: [{}], min_count: 1 } as PropertyShape;
  const now = reshaped(text, { needed: false, words: [{ value: 'a', label: 'A', hue: 3 }] });
  assert.deepEqual([now.min_count, now.in, now.datatype], [undefined, [{ value: 'a', label: 'A' }], 'x#string']);
  assert.equal(aspectsOf(reshaped(text, { type: 'time' })).type, 'time');
});

test('of too many things nobody says what they have: then it is hidden, and never taken away', () => {
  const shape: Shape = { name: 'Job', cls: 'x://Job', parents: [], abstract: false, properties: [{ path: 'a', name: 'title', datatype: '#string', identity: true }, { path: 'b', name: 'cost', datatype: '#decimal' }] };
  const many: Made = { count: 9000, values: () => undefined };
  assert.match(whyNot({ fields: [], gone: ['cost'] }, shape, many), /too many.*Hide it instead/);
  assert.match(whyNot(one('cost', { needed: true }, {}), shape, many), /too many/);
  assert.equal(whyNot(one('cost', { label: 'price' }, {}), shape, many), '');
});

test('the draft: what is as it was again is no change, and what is sent says what it was made from', () => {
  const now = nowOf(each(yard()).fields.find((f) => f.name === 'due')!);
  let d = put(none(), 'due', now, { label: 'ready by' });
  d = put(d, 'due', now, { needed: true });
  assert.deepEqual([d.to, d.was, countOf(d)], [{ due: { label: 'ready by', needed: true } }, { due: { label: 'due', needed: false } }, 1]);
  assert.equal(countOf(put(put(d, 'due', now, { label: 'due' }), 'due', now, { needed: false })), 0);
  const m = moved(d, ['title', 'due', 'size'], 'size', -1);
  assert.deepEqual(m.order, { to: ['title', 'size', 'due'], was: ['title', 'due', 'size'] });
  assert.equal(moved(m, ['title', 'due', 'size'], 'size', 1).order, undefined);
  const add = [{ id: 1, label: 'Due', type: 'string', many: false, needed: false, words: [] }, { id: 2, label: ' ', type: 'string', many: false, needed: false, words: [] }, { id: 3, label: 'tools', type: 'ref', make: 'garden tool', many: true, needed: false, words: [] }];
  const [first, second] = treesOf({ Job: { ...d, add } }, () => ['title', 'due', 'size'], ['Job']);
  assert.deepEqual([first!.kind, second!.kind], ['GardenTool', 'Job']);
  assert.match(JSON.stringify(second!.tree), /"due2"/);
  assert.match(JSON.stringify(second!.tree), /"RELATION".*"tools".*"GardenTool".*"MANY"/);
  assert.equal(countOf({ ...d, add }), 3);
  assert.deepEqual(meansOf({ ...d, add }, 'job', 41), ['“Due”, “tools” are still empty in the 41 of “job” made so far']);
  assert.deepEqual([free('type', []), free('Größe (cm)', []), free('123', [])], ['type2', 'groeCm', 'property']);
});

test('all of a draft goes into a place: a new model, a relation to it, a new property and a changed one', () => {
  const s = yard();
  const d = { ...put(none(), 'due', nowOf(each(s).fields[1]!), { label: 'ready by' }), add: [{ id: 1, label: 'Weather', type: 'string', many: false, needed: false, words: [{ value: 'dry', label: 'dry' }, { value: 'rain', label: 'rain', hue: 228 }] }, { id: 3, label: 'tools', type: 'ref', make: 'garden tool', many: true, needed: false, words: [] }] };
  for (const { tree: t } of treesOf({ Job: d }, () => each(s).fields.map((f) => f.name), ['Job'])) assert.equal(why(s.act(act(t))), '');
  const f = Object.fromEntries(each(s).fields.map((x) => [x.name, x]));
  assert.deepEqual([f.due!.label, f.weather!.label, f.weather!.options, f.tools!.of, f.tools!.many], ['ready by', 'Weather', [{ value: 'dry', label: 'dry' }, { value: 'rain', label: 'rain', hue: 228 }], 'GardenTool', true]);
  assert.equal(each(s, 'GardenTool').label, 'garden tool');
});
