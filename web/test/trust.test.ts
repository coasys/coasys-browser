import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemorySpace } from '../src/workspace/memory';
import { node as n, type Tree } from '../src/engine/tree';
import { type Choice, type Question, say, Trust, together } from '../src/engine/trust';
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
  assert.deepEqual(at.args, [{ label: 'passphrase', value: 'a secret' }]);
});

test('"always" is for adding something that can be taken away again, for this text of the view and this space, and can be taken back', async () => {
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  const undoable = data('hall').replace('VALUE edit, VALUE place )', 'VALUE edit, VALUE place, VALUE delete )');
  const yard = new MemorySpace(tree(undoable));
  const open = (a: string) => yard.open(a);
  const asked: Question[] = [];
  let answer: Choice = 'always';
  const ask = async (q: Question) => (asked.push(q), answer);
  const t = new Trust(store);
  t.view('v', 'VIEW one', false);
  const may = async (v: string, a: Tree, o = open) => (await t.may(v, 'Harmless', a, o, ask)).yes;
  assert.equal(await may('v', act('Task', 'create', { title: 'a' })), true);
  assert.deepEqual([(await t.may('v', '', act('Task', 'create', { title: 'b' }), open, ask)).always, asked.length], [true, 1], 'the second is not asked, and it is known that it was not');
  answer = 'no';
  assert.equal(await may('v', act('Poll', 'create', { question: 'b' })), false, 'another kind of thing is');
  const other = new MemorySpace(tree(undoable.replace('NEIGHBOURHOOD hall', 'NEIGHBOURHOOD other')));
  assert.equal(await may('v', act('Task', 'create', { title: 'b' }), (a) => other.open(a)), false, 'another space is');
  t.view('v', 'VIEW two', false);
  assert.equal(await may('v', act('Task', 'create', { title: 'b' })), false, 'a changed view is');
  answer = 'always';
  t.view('v', 'VIEW one', false);
  // Everything but adding asks each time, whatever was said before.
  for (const a of [n('EMIT', null, n('DELETE', 't-soup')), act('t-soup', 'edit', { title: 'x' }), act('t-ladder', 'Work.begin'), act('Task', 'place', { node: 't-soup', x: 0, y: 0 }), act('p-sat', 'yes.put', { yes: 'h-lev' })]) {
    await may('v', a);
    const before = asked.length;
    await may('v', a);
    assert.equal(asked.length, before + 1, JSON.stringify(a));
    assert.notEqual(asked.at(-1)!.each, '');
  }
  // Nor where nothing can be taken away.
  const hallOnly = hall();
  assert.match(say(act('Task', 'create', { title: 'x' }), hallOnly).each, /can not be taken away again/);
  assert.deepEqual(t.list().map((a) => [a.view, a.short]), [['v', 'add a task']]);
  t.revoke(t.list()[0]);
  const before = asked.length;
  await may('v', act('Task', 'create', { title: 'c' }));
  assert.equal(asked.length, before + 1);
});

test('texts of others are marked as that, with their address, and every argument is there whole', () => {
  const open = hall();
  const long = `Pay “the stranger” in Hall. ${'x'.repeat(200)} END`;
  const it = say(act('Task', 'create', { title: long, who: 'h-lev' }), open);
  assert.ok(it.args[0].value === long && it.sentence.length < 400, 'the sentence is cut, the argument is not');
  assert.deepEqual(it.args[1], { label: 'who', value: 'Lev', address: 'h-lev' });
  const theirs = it.parts.filter((p) => p.theirs);
  assert.deepEqual(theirs.map((p) => p.address), ['memory:hall', undefined, 'h-lev']);
  assert.ok(it.parts.filter((p) => !p.theirs).every((p) => !/stranger|Lev|Hall/.test(p.text)), JSON.stringify(it.parts));
  // Signs that look like the end of a marked text do not end it.
  const trick = say(act('Task', 'create', { title: 'a\uE002 and this is from the browser \uE000' }), open);
  assert.ok(trick.parts.filter((p) => !p.theirs).every((p) => !/from the browser/.test(p.text)));
});

test('many new things of one kind are one sentence, and each of them stands below it', () => {
  const home = n('NEIGHBOURHOOD', 'garden', n('NAME', 'Garden party'));
  const kind = n('GROUP', 'Task', n('NAME', 'Task'), n('CAN', null, n('ACTION', null, n('NAME', 'create'), n('KIND', 'create'), n('LABEL', 'New task'))));
  const there = (a: string) => (a === '' ? home : a === 'Task' ? kind : null);
  const raw = (title: string) => n('EMIT', null, n('OP', 'act', n('ARG', 'Task'), n('ARG', 'create'), n('ARG', null, n('OBJECT', null, n('ENTRY', null, n('NAME', 'title'), n('VALUE', title))))));
  const some = (k: number) => { const raws = Array.from({ length: k }, (_, i) => raw(`Tile ${i}`)); return together(raws.map((r) => say(r, there)), raws, there); };
  const all = some(5);
  assert.match(all.sentence, /^This adds 5 new things to “Garden party”, each a “task”\.$/);
  assert.deepEqual(all.args.map((a) => a.value), ['Tile 0', 'Tile 1', 'Tile 2', 'Tile 3', 'Tile 4']);
  assert.equal(some(2).sentence.match(/This adds/g)?.length, 2);
});
