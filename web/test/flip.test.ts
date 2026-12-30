import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asideOf } from '../src/dna/aside';

test('a word of the DNA is on the back of its space, and no level of the map', () => {
  assert.equal(asideOf(['home', 'hall|', 'hall|t-1']), undefined);
  assert.equal(asideOf([]), undefined);
  assert.deepEqual(asideOf(['home', 'hall|', 'hall|/?', 'hall|/?Task']), { path: ['home', 'hall|'], source: 'hall', aim: { word: 'Task' } });
  assert.deepEqual(asideOf(['home', 'hall|', 'hall|t-1', 'hall|t-1/?']), { path: ['home', 'hall|', 'hall|t-1'], source: 'hall', aim: { word: '', of: 't-1' } });
});
