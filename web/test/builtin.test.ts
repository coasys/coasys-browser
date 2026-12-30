import assert from 'node:assert/strict';
import { test } from 'node:test';
import { builtIn, ofTheChat } from '../src/kinds/builtin';

test('the same address is built in wherever it is asked', () => {
  assert.equal(builtIn('we://ModelRun'), builtIn('we://ModelRun'));
  assert.equal(builtIn('we://CollectionBlock'), true);
  assert.equal(builtIn('we://Conversation'), true);
  assert.equal(builtIn('we://TextBlock'), true);
  assert.equal(builtIn('ad4m://'), true);
  assert.equal(builtIn('we://modelrun'), false);
});

test('a kind of We that is only one of its kinds is no part of the chat: a task and a topic stand in the List', () => {
  const is = [{ what: 'we://WeNodeShape' }];
  for (const at of ['we://TaskBlock', 'we://Topic', 'we://EventBlock']) assert.equal(ofTheChat({ at, is }), false, at);
  assert.equal(ofTheChat({ at: 'we://CollectionBlock', is }), true);
  assert.equal(ofTheChat({ at: 'we://TextBlock', is: [...is, { what: 'soa://Message' }] }), true);
  assert.equal(ofTheChat({ at: 'we://TextBlock', is: [...is, { what: 'soa://Message', field: 'spoken' }] }), false);
});
