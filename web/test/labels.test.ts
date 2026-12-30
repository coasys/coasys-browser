import assert from 'node:assert/strict';
import { test } from 'node:test';
import { insideOf, kindLabel, kindOf, labelOf, Offers, type Shape } from '../src/kinds/shapes';
import { textOf } from '../src/engine/tree';

const shape = (name: string, label?: string): Shape => ({ name, cls: `we://${name}`, label, parents: [], abstract: false, properties: [{ path: 'we://title', name: 'title', datatype: 'xsd#string', writable: true, max_count: 1 }] });
const all = (...s: Shape[]) => new Map(s.map((x) => [x.name, x]));

test('a kind has one name for people, in the tray, on the canvas and in its description', () => {
  const shapes = all(shape('TaskBlock'), shape('Topic'), shape('Note', 'thought'));
  assert.deepEqual([...shapes.keys()].map((k) => labelOf(k, shapes)), ['task', 'topic', 'thought']);
  assert.deepEqual(insideOf(shapes).map((i) => textOf(i, 'LABEL')), ['task', 'topic', 'thought']);
  assert.equal(kindOf('TaskBlock', shapes, []).find((c) => c[0] === 'LABEL')![1], 'task');
  assert.match(JSON.stringify(new Offers(shapes).group('TaskBlock')), /"New task"/);
});
test('a call names a kind as the tool bar does', () => {
  const shapes = all(shape('EventBlock'), shape('TaskBlock'));
  assert.deepEqual(['EventBlock', 'TaskBlock'].map((k) => kindLabel(k, shapes)), ['Event', 'Task']);
});
test('two that would have the same name keep the longer one', () => {
  const shapes = all(shape('TaskBlock'), shape('Task'));
  assert.deepEqual([...shapes.keys()].map((k) => labelOf(k, shapes)), ['task block', 'task']);
});
