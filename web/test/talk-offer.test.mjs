import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

register(new URL('./ts-resolve.mjs', import.meta.url), { parentURL: import.meta.url });

const { EMPTY, NO_DNA, START, firstMessage, offersTalk, talkAt, talkFor } = await import('../src/talk.ts');

const n = (symbol, value = null, ...children) => [symbol, value, false, children];
/** A place whose CAN can add one text. That is a message kind. */
const withKind = n('GROUP', 'topic', n('CAN', '', n('ACTION', null, n('NAME', 'note'), n('KIND', 'add'), n('LABEL', 'New note'), n('PARAMS', null, n('PARAM', null, n('NAME', 'text'), n('TYPE', 'string'), n('LABEL', 'text'))))));
const bare = n('NEIGHBOURHOOD', 'space');

test('a talk is offered where a message can be written, and always in a shared place', () => {
  assert.equal(offersTalk(bare, [], false), false);
  assert.equal(talkAt(bare, []).lines.length, 0);
  assert.equal(offersTalk(bare, [], true), true);
  assert.equal(offersTalk(withKind, [], false), true);
  assert.equal(talkAt(withKind, []).lines.length, 1);
});

test('a shared place with no message kind still has the field, and keeps a kind it already has', () => {
  const started = talkFor(bare, [], true);
  assert.equal(started.lines.length, 1);
  assert.equal(started.lines[0].action.name, START);
  assert.equal(started.lines[0].action.into, 'TextBlock');
  assert.equal(talkFor(bare, [], false).lines.length, 0);
  assert.equal(talkFor(withKind, [], true).lines[0].action.name, 'note');
  assert.equal(EMPTY, 'Nobody has written here yet');
});

test('the first message adds the kind, then writes; without the right to change the DNA it says so', async () => {
  const shape = { target_class: 'we://TextBlock' };
  const order = [];
  const port = {
    hasKind: () => order.includes('kind'),
    mayChange: () => true,
    addKind: async (got) => { assert.equal(got, shape); order.push('kind'); },
    write: async (text) => { order.push(`write:${text}`); },
  };
  assert.equal(await firstMessage(port, '  hello  ', shape), undefined);
  assert.deepEqual(order, ['kind', 'write:hello']);

  const again = [];
  assert.equal(await firstMessage({
    hasKind: () => true,
    mayChange: () => true,
    addKind: async () => { again.push('kind'); },
    write: async (text) => { again.push(text); },
  }, 'next', shape), undefined);
  assert.deepEqual(again, ['next']);

  let wrote = false;
  const why = await firstMessage({
    hasKind: () => false,
    mayChange: () => false,
    addKind: async () => { wrote = true; },
    write: async () => { wrote = true; },
  }, 'nope', shape);
  assert.equal(why, NO_DNA);
  assert.equal(wrote, false);
  assert.match(NO_DNA, /can not be changed/);
});
