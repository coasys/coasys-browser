import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installDom } from '../../scripts/mini-dom.mjs';
import { authorOf, botMark, botSign, botWords, countWords } from '../src/kinds/botof';

installDom();

const person = 'did:scid:coasys:1:mira';
const nameOf = (did: string) => (did === person ? 'Mira' : '');

test('a valid link by a person is a person', () => {
  assert.deepEqual(authorOf({ verdict: { kind: 'valid' }, person }, nameOf), { kind: 'person' });
  assert.deepEqual(authorOf({ verdict: { kind: 'valid' }, person, byBot: false }, nameOf), { kind: 'person' });
});

test('a valid link by a bot is a bot of that person, named from their profile', () => {
  assert.deepEqual(authorOf({ verdict: { kind: 'valid' }, person, byBot: true }, nameOf), { kind: 'bot', ofName: 'Mira' });
  assert.deepEqual(authorOf({ verdict: { kind: 'valid' }, person: 'did:scid:other', byBot: true }, () => 'Nico'), { kind: 'bot', ofName: 'Nico' });
  assert.deepEqual(authorOf({ verdict: { kind: 'valid' }, person, byBot: true }, () => '   '), { kind: 'bot', ofName: 'Somebody' });
});

test('a revoked link is not shown as a bot', () => {
  assert.deepEqual(authorOf({ verdict: { kind: 'invalid', reason: 'revoked' }, person, byBot: true }, nameOf), { kind: 'person' });
});

test('a link that was not checked is not shown as a bot', () => {
  assert.deepEqual(authorOf({ verdict: { kind: 'cantCheck' }, person, byBot: true }, nameOf), { kind: 'person' });
  assert.deepEqual(authorOf({ verdict: { kind: 'flagged' }, person, byBot: true }, nameOf), { kind: 'person' });
});

test('a missing verdict is not shown as a bot', () => {
  assert.deepEqual(authorOf(undefined, nameOf), { kind: 'person' });
  assert.deepEqual(authorOf(null, nameOf), { kind: 'person' });
  assert.deepEqual(authorOf({}, nameOf), { kind: 'person' });
  assert.deepEqual(authorOf({ byBot: true, person }, nameOf), { kind: 'person' });
  assert.deepEqual(authorOf({ verdict: { kind: 'valid' }, byBot: true }, nameOf), { kind: 'person' });
  assert.deepEqual(authorOf({ verdict: { kind: 'valid' }, person: '  ', byBot: true }, nameOf), { kind: 'person' });
});

test('the words and the drawn sign say bot of the person', () => {
  assert.equal(botWords('Mira'), 'bot of Mira');
  const sign = botSign('Mira');
  assert.equal(sign.tagName.toLowerCase(), 'svg');
  assert.equal(sign.getAttribute('role'), 'img');
  assert.equal(sign.getAttribute('aria-label'), 'bot of Mira');
  assert.equal(/🤖|bot of/.test(sign.textContent ?? ''), false);
  const mark = botMark('Mira');
  assert.equal(mark.textContent?.includes('bot of Mira'), true);
  assert.equal(mark.querySelector('svg')?.getAttribute('aria-label'), 'bot of Mira');
});

test('people are counted apart from bots', () => {
  assert.equal(countWords(4, 0), '4 people');
  assert.equal(countWords(1, 0), '1 person');
  assert.equal(countWords(0, 1), '1 bot');
  assert.equal(countWords(0, 2), '2 bots');
  assert.equal(countWords(4, 1), '4 people, 1 bot');
  assert.equal(countWords(1, 1), '1 person, 1 bot');
  assert.equal(countWords(2, 3), '2 people, 3 bots');
});
