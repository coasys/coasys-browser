import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemorySpace } from '../src/workspace/memory';
import { node as n, type Tree } from '../src/engine/tree';
import { type Asker, Answers } from '../src/engine/answers';
import { Presses } from '../src/engine/presses';
import { type Choice, type Question, say, Trust, together, viewName, type Wish } from '../src/engine/trust';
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

const MAP: Wish = { name: 'we:location-picker', sentence: 'This view wants to show a map. It is asked for elsewhere.', short: 'show a map' };
const soon = () => new Promise((r) => setTimeout(r, 5));
const shelf = () => { const kept = new Map<string, string>(); return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }; };
const places = (source: string) => n('NEIGHBOURHOOD', source, n('ADDRESS', `neighbourhood://${source}`));

test('“always” for a part: this text of the view, this place, this device, until it is taken back', async () => {
  const store = shelf();
  const t = new Trust(store, places);
  t.view('v', 'VIEW one', false);
  assert.equal(await t.mayShow('v', 'hall', MAP.name), false);
  await t.show('v', 'hall', MAP);
  await t.show('v', 'hall', MAP);
  assert.equal(t.list().length, 1, 'kept once');
  assert.deepEqual([await t.mayShow('v', 'hall', MAP.name), await t.mayShow('v', 'yard', MAP.name), await t.mayShow('v', 'hall', 'we:modal'), await t.mayShow('nobody', 'hall', MAP.name)], [true, false, false, false]);
  t.view('v', 'VIEW two', false);
  assert.equal(await t.mayShow('v', 'hall', MAP.name), false, 'a changed view asks again');
  const later = new Trust(store, places);
  later.view('other name', 'VIEW one', false);
  assert.equal(await later.mayShow('other name', 'hall', MAP.name), true, 'after a reload, by its text');
  let told = 0;
  const stop = later.onRevoke(() => told++);
  later.revoke(later.list()[0]!);
  stop();
  assert.deepEqual([told, later.list().length, await later.mayShow('other name', 'hall', MAP.name)], [1, 0, false]);
});
test('a word for a part is none for an action, and the other way round', async () => {
  const store = shelf();
  const undoable = new MemorySpace(tree(data('hall').replace('VALUE edit, VALUE place )', 'VALUE edit, VALUE place, VALUE delete )')));
  const open = (a: string) => undoable.open(a);
  const t = new Trust(store, () => undoable.open(''));
  t.view('v', 'VIEW one', false);
  await t.show('v', 'hall', { ...MAP, name: 'Task.create' });
  let asked = 0;
  await t.may('v', '', act('Task', 'create', { title: 'a' }), open, async () => (asked++, 'always'));
  assert.equal(asked, 1);
  t.revoke(t.list().find((a) => a.part)!);
  assert.deepEqual([t.list().length, await t.mayShow('v', 'hall', 'Task.create')], [1, false]);
});
test('one answer for all of the same part, and a no that can be pressed again', async () => {
  const t = new Trust(shelf(), places);
  t.view('v', 'VIEW one', false);
  const asker: Asker = { mayShow: (name) => t.mayShow('v', 'hall', name), show: (w) => t.show('v', 'hall', w), refused: (name, now) => t.refused('v', 'hall', name, now), ask: async () => 'no', onRevoke: (f) => t.onRevoke(f) };
  let gone = 0;
  const all = new Answers(asker, () => gone++);
  const [one, two] = [all.use(), all.use()];
  const map = all.of(MAP.name);
  assert.equal(map.state(), 'look', 'nothing is said before it is known');
  await soon();
  assert.equal(map.state(), 'ask');
  assert.equal(all.of(MAP.name), map);
  const [a, b] = [Symbol('a'), Symbol('b')];
  const [leave, stay] = [map.join(a), map.join(b)];
  assert.equal(map.first(), a);
  leave();
  assert.equal(map.first(), b, 'the next one shows it when the first goes');
  map.answer(MAP, 'no');
  await soon();
  const back = new Answers(asker).of(MAP.name);
  await soon();
  assert.equal(back.state(), 'no', 'on the way back too');
  map.lead(b);
  assert.equal(map.state(), 'ask');
  map.answer(MAP, 'do');
  await soon();
  assert.deepEqual([map.state(), t.list().length], ['once', 0], 'once is kept nowhere');
  const next = new Answers(asker).of(MAP.name);
  await soon();
  assert.equal(next.state(), 'ask');
  map.answer(MAP, 'always');
  await soon();
  t.revoke(t.list()[0]!);
  await soon();
  assert.equal(map.state(), 'ask', 'taken back, it is asked at once');
  stay();
  one();
  assert.equal(gone, 0);
  two();
  assert.equal(gone, 1);
});
test('a press opens one thing, and only right after it', () => {
  let now = 0;
  const p = new Presses(() => now, 1000);
  assert.equal(p.take(), false, 'nothing comes by itself');
  p.heard();
  assert.deepEqual([p.take(), p.take()], [true, false]);
  p.heard();
  now = 1500;
  assert.equal(p.take(), false);
});
test('a view is called by the name it has, whatever stands in it', () => {
  assert.equal(viewName('“Beds” 3 (hall ad4m://x 1abc)'), 'Beds');
  assert.equal(viewName('“Beds” (mine 1abc)'), 'Beds');
  assert.equal(viewName('“A” 2 (b)” 3 (hall x 1abc)'), 'A” 2 (b)');
  assert.equal(viewName('preview 2'), 'preview 2');
});
