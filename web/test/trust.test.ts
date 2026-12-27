import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemorySpace } from '../src/memory';
import { node as n, type Tree } from '../src/tree';
import { type Choice, type Question, say, Trust } from '../src/trust';
import { data, tree } from './text';

const hall = () => { const s = new MemorySpace(tree(data('hall'))); return (a: string) => s.open(a); };
const act = (address: string, name: string, values: Record<string, Tree[1]> = {}): Tree => n('EMIT', null, n('OP', 'act', n('ARG', address), n('ARG', name), n('ARG', null, n('OBJECT', null, ...Object.entries(values).map(([k, v]) => n('ENTRY', null, n('NAME', k), n('VALUE', v)))))));

test('an action in one sentence: what, where, and with what', () => {
  const open = hall();
  assert.equal(say(act('Task', 'create', { title: 'Paint', who: 'h-lev' }), open).sentence, 'This adds a new task to “Hall roof group”, with title “Paint”, who “Lev”.');
  assert.equal(say(act('t-soup', 'edit', { title: 'Tea' }), open).sentence, 'This changes “Soup for Saturday” in “Hall roof group”: title becomes “Tea”.');
  assert.equal(say(act('t-tiles', 'Work.say it is done'), open).sentence, 'This says for you that “Fetch forty tiles” in “Hall roof group” may go on to “finished”. 2 people have to say so, 1 did.');
  assert.equal(say(act('t-ladder', 'Work.begin'), open).sentence, 'This takes “Borrow the long ladder” in “Hall roof group” on to “under way”.');
  const gone = say(n('EMIT', null, n('DELETE', 't-soup')), open);
  assert.deepEqual([gone.sentence, gone.each !== ''], ['This deletes “Soup for Saturday” from “Hall roof group”.', true]);
  assert.match(say(act('t-soup', 'pay', { to: 'x' }), open).sentence, /is not offered there and will be refused/);
});

test('what is asked each time: a delete, a secret, a confirmation, anything at the node', () => {
  const home = n('NODE', 'n', n('NAME', 'My node'));
  const rec = n('RECORD', 'a', n('OF', 'Agent'), n('CAN', null, n('ACTION', null, n('NAME', 'lock'), n('KIND', 'start'), n('LABEL', 'Lock'), n('PARAMS', null, n('PARAM', null, n('NAME', 'pass'), n('TYPE', 'string'), n('LABEL', 'passphrase'), n('SECRET'))))));
  const at = say(act('a', 'lock', { pass: 'hunter2' }), (a) => (a ? rec : home));
  assert.ok(at.each && !at.sentence.includes('hunter2') && /a secret/.test(at.sentence), at.sentence);
  const space = n('NEIGHBOURHOOD', 's', n('NAME', 'S'));
  assert.equal(say(act('a', 'lock', { pass: 'x' }), (a) => (a ? rec : space)).each, 'it takes a secret');
});

test('"always" is for this text of the view, this action and this space, and can be taken back', async () => {
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  const open = hall();
  const asked: Question[] = [];
  let answer: Choice = 'always';
  const ask = async (q: Question) => (asked.push(q), answer);
  const t = new Trust(store);
  t.view('v', 'VIEW one', false);
  const may = (v: string, a: Tree, o = open) => t.may(v, 'Harmless', a, o, ask);
  assert.equal(await may('v', act('Task', 'create', { title: 'a' })), true);
  assert.equal(await may('v', act('Task', 'create', { title: 'b' })), true);
  assert.equal(asked.length, 1, 'the second is not asked');
  answer = 'no';
  assert.equal(await may('v', act('Poll', 'create', { question: 'b' })), false, 'another kind of thing is');
  const other = new MemorySpace(tree(data('hall').replace('NEIGHBOURHOOD hall', 'NEIGHBOURHOOD other')));
  assert.equal(await may('v', act('Task', 'create', { title: 'b' }), (a) => other.open(a)), false, 'another space is');
  t.view('v', 'VIEW two', false);
  assert.equal(await may('v', act('Task', 'create', { title: 'b' })), false, 'a changed view is');
  answer = 'always';
  t.view('v', 'VIEW one', false);
  await may('v', n('EMIT', null, n('DELETE', 't-soup')));
  const before = asked.length;
  await may('v', n('EMIT', null, n('DELETE', 't-soup')));
  assert.equal(asked.length, before + 1, 'a delete is asked about each time, whatever was said');
  assert.deepEqual(t.list().map((a) => [a.view, a.short]), [['v', 'add a task']]);
  t.revoke(t.list()[0]);
  await may('v', act('Task', 'create', { title: 'c' }));
  assert.equal(asked.length, before + 2);
});
