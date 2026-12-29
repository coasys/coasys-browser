import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const tree = readFileSync(`${process.cwd()}/trees/call.tree`, 'utf8');

test('the call window shows what was found, and only then', () => {
  assert.match(tree, /Found in this call: \$\{call\.found\}/);
  assert.match(tree, /call\.found > 0/);
  assert.doesNotMatch(tree, /'Canvas'/);
});
