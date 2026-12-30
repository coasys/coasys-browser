import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Description, Field } from '../src/kinds/describe';
import { NONE } from '../src/map/map';
import { agreed, choiceOf, FLOWS, marksOf, ringOf, sumUp } from '../src/kinds/stand';

const field = (name: string, options: string[], more: Partial<Field> = {}): Field => ({ name, label: name, type: 'string', whatFor: '', of: '', required: false, many: false, secret: false, restart: false, fixed: false, section: '', options: options.map((o) => ({ value: o.split(' ')[0]!, label: o })), ...more });
const kind = (fields: Field[], flows: Description['flows'] = []): Description => ({ fields, flows }) as unknown as Description;

test('the field that says how a thing stands is one with a few words, and first the one whose words are colours', () => {
  const [size, light] = [field('size', ['small', 'large']), field('light', ['green fine', 'red bad', 'yellow so-so', 'purple goes on'])];
  assert.equal(choiceOf(kind([size, light]))?.name, 'light');
  assert.equal(choiceOf(kind([size]))?.name, 'size');
  assert.equal(choiceOf(kind([field('all', Array.from({ length: 9 }, (_, i) => `w${i}`)), field('tags', ['a', 'b'], { many: true }), field('one', ['a'])])), undefined);
  assert.equal(choiceOf(kind([light], [{ name: 'F', whatFor: '', states: [], steps: [] }])), undefined, 'a flow says it');
});

test('a choice with no colour word is not red, yellow or green by where it stands', () => {
  const urgent = marksOf(field('How urgent', ['low', 'medium', 'high']));
  assert.deepEqual(urgent.slice(0, 3).map((m) => m.tint), ['', '', '']);
});

test('a colour a word names is that colour, and one that is not on a light is not counted', () => {
  const marks = marksOf(field('light', ['green fine', 'yellow so-so', 'red bad', 'purple goes on']));
  assert.deepEqual(marks.map((m) => [m.tint, m.counts]), [['moss', true], ['gold', true], ['rose', true], ['lilac', false], ['', true]]);
  // Words that name no colour stay neutral, and all are counted.
  const plain = marksOf(field('size', ['small', 'middle', 'large']));
  assert.deepEqual(plain.slice(0, 3).map((m) => m.tint), ['', '', '']);
  assert.ok(plain.every((m) => m.counts));
});

test('how a goal stands comes from the ends below it, and it is never one of them by itself', () => {
  const marks = [...FLOWS, ...marksOf(field('light', ['green', 'yellow', 'red', 'purple']))];
  const [green, yellow, red, purple] = [6, 7, 8, 9];
  // 0 is above 1 and 2, 1 above 3, 4 and 5; at 2 hangs a note that says nothing.
  const by = [-1, 0, 0, 1, 1, 1, 2];
  const { sums, worked } = sumUp([red, green, yellow, green, green, purple, NONE], by, [0, 1, 2, 3, 4, 5, 6], marks.length);
  const at = (i: number) => sums.subarray(i * marks.length, (i + 1) * marks.length);
  assert.deepEqual([...worked], [1, 1, 0, 0, 0, 0, 0], 'what has only a note is asked itself');
  assert.deepEqual([at(0)[green], at(0)[yellow], at(0)[red], at(0)[purple], at(0)[NONE]], [2, 1, 0, 1, 1]);
  assert.deepEqual(ringOf(at(0), marks).flatMap((n, b) => (n ? [[b, n]] : [])), [[green, 2], [yellow, 1]]);
  assert.equal(agreed(at(1), marks), green, 'all below it agree: then a person is asked');
  assert.equal(agreed(at(0), marks), undefined);
  // Only what is not counted: the ring says nothing.
  const none = sumUp([red, purple], [-1, 0], [0, 1], marks.length).sums;
  assert.deepEqual([ringOf(none.subarray(0, marks.length), marks).reduce((a, b) => a + b), agreed(none.subarray(0, marks.length), marks)], [0, undefined]);
});
