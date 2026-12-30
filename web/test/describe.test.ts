import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe, page, type Open } from '../src/kinds/describe';
import { MemorySpace } from '../src/workspace/memory';
import { node as n, part, textOf, type Tree } from '../src/engine/tree';
import { Executor } from './executor';
import { data, engine, tree } from './text';

const space = (name: string, change = (s: string) => s) => new MemorySpace(tree(change(data(name))));
const opens = (s: MemorySpace): Open => (a, ask) => s.open(a, ask);
const act = (address: string, name: string, values: Record<string, Tree[1]> = {}): Tree =>
  n('EMIT', null, n('OP', 'act', n('ARG', address), n('ARG', name), n('ARG', null, n('OBJECT', null, ...Object.entries(values).map(([k, v]) => n('ENTRY', null, n('NAME', k), n('VALUE', v)))))));
const names = (t: Tree | null) => (t && part(t, 'CAN'))?.[3].filter((a) => a[0] === 'ACTION').map((a) => textOf(a, 'NAME')) ?? [];
const text = (p: ReturnType<typeof page>) => p!.sentences.map((s) => s.pieces.map((x) => x.text).join('')).join('\n');

test('a space, a group, a record and a field all say what they are, in one form', () => {
  const open = opens(space('hall'));
  const d = describe(open, '')!;
  assert.deepEqual([d.kind, d.whatFor.slice(0, 14), d.kept, d.guessed], ['NEIGHBOURHOOD', 'We get the roo', { by: 'group', what: 'A change of the rules needs three of us' }, false]);
  assert.deepEqual(d.inside.map((i) => i.label), ['task', 'poll', 'person', 'message', 'call', 'connection']);
  const g = describe(open, 'Task')!;
  assert.deepEqual([g.kind, g.each!.kind, g.each!.fields.map((f) => `${f.name}:${f.type}`).join()], ['GROUP', 'RECORD', 'title:string,due:time,hours:number,who:ref,part_of:ref']);
  assert.deepEqual(describe(open, 't-roof')!.flows, g.each!.flows);
  assert.deepEqual(g.each!.flows[0].steps.map((s) => s.needs), [1, 1, 2]);
});

test('every word of a page opens, down to text and number', () => {
  for (const name of ['hall', 'notes', 'shelf']) {
    const open = opens(space(name));
    const seen = new Set<string>();
    const walk = (path: string): void => {
      if (seen.has(path)) return;
      seen.add(path);
      const p = page(open, '', path);
      assert.ok(p && p.sentences.length, `${name}: ${path} has a page`);
      for (const s of p.sentences) for (const w of s.pieces) if (w.to !== undefined) walk(w.to);
    };
    walk('');
    assert.ok(seen.has('=string') && seen.has('=RECORD') === false && seen.size > 12, [...seen].join());
  }
});

test('the page of a kind is sentences made of the description', () => {
  const open = opens(space('hall'));
  assert.equal(text(page(open, '', 'Task', () => ({ make: [], write: true, remove: false, any: true }))), [
    'Something one of us does for all of us.', 'A task always has title.', 'It can have due, hours, who and part of.', 'It goes through Work: from waiting to under way to finished.', 'You may change it. You may not delete it.'].join('\n'));
  assert.match(text(page(open, '', 'Task>who')), /^Who does it\.\nIt is a link to a person\./);
  assert.match(text(page(open, '', 'Task>Work')), /“Say it is done” takes it from “under way” to “finished”\. 2 people have to say so\./);
});

test('a field that is new in the tree is there, with its type and its sentence', () => {
  const open = opens(space('hall', (s) => s.replace('      PROPERTY ( NAME due,', '      PROPERTY ( NAME cost, TYPE number, WHAT_FOR "what we pay for it" )\n      PROPERTY ( NAME due,')));
  const f = describe(open, 'Task')!.each!.fields.find((x) => x.name === 'cost')!;
  assert.deepEqual([f.type, f.whatFor], ['number', 'what we pay for it']);
  assert.ok(part(part(open('Task')!, 'CAN')![3][0], 'PARAMS')![3].some((p) => textOf(p, 'NAME') === 'cost'));
});

test('a place that says nothing is read from what is in it, and that is said', () => {
  engine.addSource('old', data('circle'));
  const open: Open = (a, ask) => JSON.parse(engine.openJson('old', a, ask && JSON.stringify(ask)) ?? 'null') as Tree | null;
  const d = describe(open, '')!;
  assert.deepEqual([d.guessed, d.kind, d.inside.map((i) => i.name), d.kept], [true, 'NEIGHBOURHOOD', ['Poll', 'Vote', 'Habit'], undefined]);
  assert.deepEqual(describe(open, 'Habit')!.each!.fields.map((f) => [f.type, f.many]), [['string', false], ['number', false], ['string', true]]);
  assert.match(text(page(open, '', '')), /says nothing about itself/);
  assert.doesNotMatch(text(page(open, '', '', () => ({ make: [], write: false, remove: false, any: false }))), /You can only read/, 'nor is it said that one can only read');
});

test('what may be done follows from the tree alone', () => {
  const hall = space('hall');
  assert.deepEqual(names(hall.open('t-ladder')).filter((x) => !/\./.test(x!) || /^Work/.test(x!)), ['Work.begin', 'edit', 'place', 'arrange']);
  assert.equal(names(hall.open('t-ladder')).includes('delete'), false);
  assert.equal(hall.act(act('t-ladder', 'delete'))[0], 'REFUSAL');
  const shelf = space('shelf');
  assert.deepEqual([names(shelf.open('')), names(shelf.open('Book')), names(shelf.open('b-knots'))], [[], [], []]);
  assert.equal(shelf.act(act('Book', 'create', { title: 'x' }))[0], 'REFUSAL');
});

test('a step is taken, one that needs two is a vote', () => {
  const hall = space('hall');
  const run = (id: string) => part(hall.open(id)!, 'RUN')!;
  hall.act(act('t-ladder', 'Work.begin'));
  assert.equal(textOf(run('t-ladder'), 'STATE'), 'under way');
  hall.act(act('t-ladder', 'Work.say it is done'));
  assert.deepEqual([textOf(run('t-ladder'), 'STATE'), run('t-ladder')[3].filter((v) => v[0] === 'VOTE').length], ['under way', 1]);
  hall.act(act('t-tiles', 'Work.say it is done'));
  assert.equal(textOf(run('t-tiles'), 'STATE'), 'finished', 'Tomas had said so before');
});

test('something new, tied to a place, and where things stand', () => {
  const hall = space('hall');
  const id = String(hall.act(act('', 'Word.on', { text: 'Hello' }))[1]);
  assert.equal(textOf(hall.open(id)!, 'on'), 'ad4m://self');
  assert.equal(part(hall.open('in:Word.on=ad4m://self')!, 'COUNT')![1], 2);
  hall.act(act('', 'place', { node: id, x: 0.1, y: 0.2 }));
  assert.deepEqual(part(hall.open('')!, 'PLACES')![3].at(-1)![3].slice(0, 4).map((c) => c[1]), [id, 0.1, 0.2, 'did:tl:me']);
  hall.act(act('', 'edit', { NAME: 'The dry hall' }));
  assert.equal(textOf(hall.open('')!, 'NAME'), 'The dry hall');
  assert.equal(space('shelf').act(act('', 'place', { node: 'b-knots', x: 0, y: 0 }))[0], 'REFUSAL');
});

test('an AD4M space says what its shapes and flows say, and what it does not know', async () => {
  const x = new Executor();
  x.flows = [{ uri: 't://DeliveryFlow', name: 'Delivery', of: ['t://Topic'], states: [{ name: 'open' }, { name: 'done' }], steps: [{ name: 'finish', from: 'open', to: 'done', needs: 1 }] }];
  const open: Open = (a, ask) => x.space.open(a, ask);
  open('');
  for (let i = 0; i < 20 && !describe(open, ''); i++) await new Promise((r) => setTimeout(r, 10));
  const d = describe(open, '')!;
  assert.deepEqual([d.inside.map((i) => i.name), d.missing, d.kept!.by], [['Topic', 'Comment', 'Person'], ['what this space is for'], d.kind === 'PERSPECTIVE' ? 'me' : 'group']);
  const t = describe(open, 'Topic')!.each!;
  assert.deepEqual([t.flows[0].states.length, t.fields.map((f) => f.type)], [2, ['string', 'string', 'number', 'ref']]);
  x.space.dispose();
});
