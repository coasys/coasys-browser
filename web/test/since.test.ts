import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sinceTree } from '../src/ad4m/since';
import { LINE, type TalkForm } from '../src/ad4m/we';
import type { Shape } from '../src/kinds/shapes';
import { arrive, AWAY, BACK, isNew, type Kept, keptOf, readingOf, sinceWhen, tally, type Thing } from '../src/panels/since';
import { node, type Tree } from '../src/engine/tree';

const [ME, OTHER] = ['did:me', 'did:other'];
const at = (min: number): string => new Date(Date.UTC(2026, 11, 28, 18, 0) + min * 60_000).toISOString();
const base: Kept = { at: at(20), by: { [OTHER]: at(10) } };

test('nothing is said the first time, after a moment, or of a text that is no record of a visit', () => {
  const now = Date.parse(at(20));
  assert.equal(arrive(undefined, now).base, undefined);
  assert.equal(arrive(base, now + AWAY - 1000).base, undefined);
  assert.equal(arrive(base, now + AWAY).base, base);
  assert.equal(arrive(base, now + AWAY).from, new Date(Date.parse(at(10)) - BACK).toISOString());
  // A device whose clock is days ahead of everybody still asks from before what it had seen.
  assert.equal(arrive({ at: at(9000), by: base.by }, now + 9000 * 60_000).from, new Date(Date.parse(at(10)) - BACK).toISOString());
  assert.equal(keptOf('x'), undefined);
  assert.equal(keptOf('{"at":"never","by":{}}'), undefined);
});

test('a clock that is behind or ahead does not hide or repeat what somebody did', () => {
  // Their clock says 18:10 where mine says 18:20: what they did after that is new, though before I left by my clock.
  assert.equal(isNew(base, ME, OTHER, at(12)), true);
  assert.equal(isNew(base, ME, OTHER, at(10)), false);
  // One whose clock is ahead: what I had seen of theirs is after I left, by my clock, and is not new.
  assert.equal(isNew({ at: at(20), by: { [OTHER]: at(27) } }, ME, OTHER, at(27)), false);
  // Of somebody of whom nothing was seen: against the latest there was of anybody, with room for their clock.
  assert.equal(isNew(base, ME, 'did:third', at(1)), true);
  assert.equal(isNew(base, ME, 'did:third', at(-6)), false);
  // Also where this device's clock is hours ahead.
  assert.equal(isNew({ at: at(900), by: base.by }, ME, 'did:third', at(12)), true);
  assert.equal(isNew(base, ME, ME, at(30)), false);
});

const things: Thing[] = [
  { address: 'new', by: OTHER, at: at(30) },
  { address: 'mine', by: ME, at: at(30) },
  { address: 'yellow', by: ME, at: at(0), choice: 'status', word: { value: 'yellow', label: 'yellow, about a day of work' } },
  { address: 'green', by: ME, at: at(0), choice: 'status', word: { value: 'green', label: 'green, it is true' } },
  { address: 'taken', by: ME, at: at(0), who: 'assignee' },
  { address: 'child', by: ME, at: at(0) },
  { address: 'spot', by: ME, at: at(0) },
  { address: 'title', by: ME, at: at(0) },
  { address: 'step', by: ME, at: at(0), state: 'done' },
  { address: 'old', by: ME, at: at(0), choice: 'status', word: { value: 'red', label: 'red, not true yet' } },
];
const reading = (): Tree => node('GROUP', null, ...[
  ['CHANGE', 'new', 'title'], ['CHANGE', 'yellow', 'status'], ['CHANGE', 'green', 'status'], ['CHANGE', 'taken', 'assignee'], ['CHANGE', 'title', 'title'],
].map(([, id, name]) => node('CHANGE', id!, node('NAME', name!), node('BY', OTHER), node('AT', at(31)))),
  node('CHANGE', 'title', node('NAME', 'requires'), node('TO', 'child'), node('BY', OTHER), node('AT', at(31))),
  node('CHANGE', 'old', node('NAME', 'status'), node('BY', OTHER), node('AT', at(9))),
  node('CHANGE', 'title', node('NAME', 'status'), node('BY', ME), node('AT', at(31))),
  node('STEP', 'step', node('BY', OTHER), node('AT', at(31))),
  node('MOVE', 'spot', node('BY', OTHER), node('AT', at(31))),
  node('SAID', 'line1', node('BY', OTHER), node('AT', at(31))),
  node('SAID', 'line2', node('BY', ME), node('AT', at(31))),
  node('CALL', 'call', node('BY', OTHER), node('AT', at(31)), node('START', at(31)), node('END', at(65))),
);

test('each thing is counted once, as the line says it', () => {
  const parts = tally(readingOf(reading()), base, ME, things, new Set(['requires']));
  assert.deepEqual(parts.map((p) => p.text), ['1 new', '1 became done', '1 became yellow', '1 is true', '1 taken', '2 moved', '1 changed', '1 message', 'a call of 34 min']);
  assert.deepEqual(parts.find((p) => p.key === 'moved')!.things.sort(), ['child', 'spot']);
  assert.equal(parts.at(-1)!.talk, true);
});

test('what came long before one left is not counted, and one can say what still counts', () => {
  assert.deepEqual(tally(readingOf(reading()), base, ME, things, new Set(), () => false), []);
});

test('it says when in the words of the day', () => {
  const now = new Date(2026, 11, 29, 8, 0).getTime();
  const local = (d: number, h: number, m: number) => new Date(2026, 11, d, h, m).toISOString();
  assert.equal(sinceWhen(local(29, 7, 5), now), 'Since 07:05');
  assert.equal(sinceWhen(local(28, 18, 20), now), 'Since yesterday 18:20');
  assert.equal(sinceWhen(local(25, 9, 0), now), 'Since Friday 09:00');
  assert.equal(sinceWhen(local(14, 9, 0), now), 'Since 14 Dec 09:00');
});

const prop = (name: string, path: string, more: object = {}) => ({ name, path, ...more });
const line: Shape = { name: 'TextBlock', cls: LINE, parents: [], abstract: false, properties: [prop('type', 'rdf:type', { has_value: 'we://TextBlock' }), prop('text', 'we://text'), prop('source', 'we://text_source')] };
const calls: Shape = { name: 'CollectionBlock', cls: 'we://CollectionBlock', parents: [], abstract: false, properties: [prop('type', 'rdf:type', { has_value: 'we://CollectionBlock' }), prop('kind', 'we://kind'), prop('children', 'ad4m://has_child')] };
const form: TalkForm = { we: true, call: calls.cls, line: LINE, type: ['rdf:type', LINE], text: { name: 'text', path: 'we://text' }, to: { name: 'children', path: 'ad4m://has_child', held: true }, source: 'we://text_source' };

test('out of the statements: what somebody typed is a message, a call goes on as long as something is said in it', () => {
  const link = (source: string, predicate: string, target: string, author: string, min: number) => ({ source, predicate, target, author, at: at(min) });
  const read = readingOf(node('GROUP', null, ...sinceTree([
    link('a', 'rdf:type', 'we://TextBlock', OTHER, 1), link('a', 'we://text_source', 'literal:string:typed', OTHER, 1),
    link('b', 'rdf:type', 'we://TextBlock', OTHER, 3), link('b', 'we://text_source', 'literal:string:spoken', OTHER, 3),
    link('mine', 'rdf:type', 'we://TextBlock', ME, 2), link('mine', 'we://text_source', 'literal:string:typed', ME, 2),
    link('c', 'rdf:type', 'we://CollectionBlock', OTHER, 2), link('c', 'we://kind', 'literal:string:call', OTHER, 2), link('c', 'ad4m://has_child', 'b', OTHER, 36),
    link('run', 'ad4m://x', 'y', OTHER, 4), link('spot', 'coasys://browser/spot_at', 'literal:string:1', OTHER, 5),
  ], { me: ME, shapes: [line, calls], form, messages: [], runs: new Map([['run', 'thing']]), spots: new Map([['spot', 'moved']]) })));
  assert.deepEqual(read.said.map((s) => s.id), ['a']);
  assert.deepEqual(read.calls.map((c) => [c.id, c.at, c.end]), [['c', at(2), at(36)]]);
  assert.deepEqual(read.steps.map((s) => s.id), ['thing']);
  assert.deepEqual(read.moves.map((s) => s.id), ['moved']);
  assert.equal(read.marks[ME], at(2));
  assert.ok(read.changes.every((c) => c.by === OTHER));
});
