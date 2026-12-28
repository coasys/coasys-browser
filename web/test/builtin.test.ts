import assert from 'node:assert/strict';
import { test } from 'node:test';
import { builtIn } from '../src/builtin';

test('the same address is built in wherever it is asked', () => {
  assert.equal(builtIn('we://ModelRun'), builtIn('we://ModelRun'));
  assert.equal(builtIn('we://CollectionBlock'), true);
  assert.equal(builtIn('we://Conversation'), true);
  assert.equal(builtIn('we://TextBlock'), false);
  assert.equal(builtIn('ad4m://'), true);
  assert.equal(builtIn('we://modelrun'), false);
});
