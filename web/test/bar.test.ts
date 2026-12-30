import assert from 'node:assert/strict';
import { test } from 'node:test';
import { barOrder, type Rank } from '../src/kinds/hang';

/** A place with the set of the states brought in first, then five more kinds, and the chat's words from the browser. */
const kinds = (counts: Record<string, number> = {}): Rank[] => [
  ['action', '2026-02-02'], ['agenda', '2026-02-02'], ['topic', '2026-02-02'], ['position', '2026-02-02'], ['question', '2026-02-02'],
  ['state', '2026-02-01'], ['text', '2026-01-01'],
].map(([key, since]) => ({ key: key!, since, own: key === 'text', count: counts[key!] ?? 0 }));
const first = ['state', 'action', 'agenda', 'topic', 'position', 'question', 'text'];

test('with nothing made, what a person brought in first stands first, and what the browser brings itself last', () => {
  assert.deepEqual(barOrder(kinds(), undefined, 5, false), first);
});

test('the kinds of which there are things come first, the most used first', () => {
  assert.deepEqual(barOrder(kinds({ question: 2, text: 7 }), undefined, 5, false).slice(0, 3), ['text', 'question', 'state']);
});

test('one that goes from none to some gets a place, when it had none', () => {
  assert.equal(barOrder(kinds({ question: 3 }), first, 5, false)[0], 'question', 'it had no place');
  assert.deepEqual(barOrder(kinds({ agenda: 3 }), first, 5, false), first, 'it has one already: nothing moves');
});

test('nothing moves while every place has something, however much another is used', () => {
  const full = { state: 1, action: 1, agenda: 1, topic: 1, position: 1, question: 9 };
  assert.deepEqual(barOrder(kinds(full), first, 5, false), first);
});

test('nothing moves while a hand is at the bar, and a new kind comes at the end', () => {
  assert.deepEqual(barOrder(kinds({ question: 3 }), first, 5, true), first);
  assert.deepEqual(barOrder([...kinds({ question: 3 }), { key: 'note', count: 0 }], first, 5, true), [...first, 'note']);
});

test('on a phone two places', () => {
  assert.deepEqual(barOrder(kinds({ topic: 1 }), first, 2, false).slice(0, 2), ['topic', 'state']);
});

test('one that has a place of its own moves nothing', () => {
  const stays = kinds({ text: 4 }).map((k) => ({ ...k, stays: k.key === 'text' }));
  assert.deepEqual(barOrder(stays, first, 5, false), first);
});
