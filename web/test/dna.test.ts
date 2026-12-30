import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asAct, outcome } from '../src/engine/can';
import { draftsIn, keptIn, MOST, shapeChange, VIEWS } from '../src/dna/dna';
import { readNote } from '../src/ad4m/kinds';
import { MemorySpace } from '../src/workspace/memory';
import { SELF } from '../src/kinds/shapes';
import { say } from '../src/engine/trust';
import { node as n, part, textOf, type Tree } from '../src/engine/tree';
import { check, type Reads, Views } from '../src/kinds/views';
import { act, Executor, has, LOOK, settle } from './executor';

const place = (...may: string[]) => new MemorySpace(n('PERSPECTIVE', 'p', n('NAME', 'P'), n('DNA', null, n('MAY', null, ...may.map((m) => n('VALUE', m))), n('SHAPE', null, n('NAME', 'Note'), n('PROPERTY', null, n('NAME', 'text'), n('TYPE', 'string')))), n('GROUP', null, n('OF', 'Note'), n('RECORD', 'n1', n('text', 'x')))));
const all = ['create', 'edit', 'delete', 'dna'];
const shape = (name: string, ...more: Tree[]) => n('SHAPE', null, n('NAME', name), ...more);
const prop = (name: string, type = 'string', ...more: Tree[]) => n('PROPERTY', null, n('NAME', name), n('TYPE', type), ...more);
const kind = (t: Tree) => n('EMIT', null, n('OP', 'act', n('ARG', ''), n('ARG', 'shape'), n('ARG', null, t)));
const why = (t: Tree) => textOf(t, 'WHAT') ?? '';
const plant = shape('Plant', n('LABEL', 'plant'), n('ICON', 'plant'), n('COLOUR', 120), n('WHAT_FOR', 'Something that grows'), prop('name', 'string', n('REQUIRED')), prop('photo', 'picture'), prop('waterNext', 'time'));

test('views are versions: a change is one more, the last counts, and an earlier one can be brought back', () => {
  const s = place(...all);
  const put = (values: Record<string, unknown>) => s.act(act(VIEWS, 'install', values));
  const key = String(put({ name: 'Cards', body: 'one' })[1]);
  assert.equal(put({ key, name: 'Cards', body: 'two', after: 1 })[0], 'RECEIPT');
  let [k] = keptIn(s.open(VIEWS));
  assert.deepEqual([k.now.version, k.now.body, k.before.length], [2, 'two', 1]);
  // Made from a version that is not the last any more.
  assert.match(why(put({ key, name: 'Cards', body: 'three', after: 1 })), /meanwhile/);
  put({ key, name: 'Cards', body: k.before[0].body!, after: 2 });
  s.act(act(VIEWS, 'remove', { key, after: 3 }));
  [k] = keptIn(s.open(VIEWS));
  assert.deepEqual([k.now.gone, k.now.version, k.before[0].body], [true, 4, 'one']);
  assert.match(why(put({ name: 'Long', body: 'x'.repeat(MOST.text + 1) })), /letters long/);
});

test('two of the same number: everybody takes the same one, and a number nobody can count to is none', () => {
  const row = (id: string, version: number, at: string, ...more: Tree[]) => n('RECORD', id, n('KEY', 'k'), n('NAME', id), n('VERSION', version), n('BODY', id), n('AT', at), ...more);
  const list = [row('a', 2, '2026-01-02'), row('b', 2, '2026-01-03'), row('c', 1e300, '2026-01-04'), row('d', 9, '2026-01-05', n('DRAFT'))];
  for (const order of [list, [...list].reverse()]) assert.equal(keptIn(n('GROUP', null, ...order))[0].now.id, 'b');
  assert.deepEqual(draftsIn(n('GROUP', null, ...list)).map((d) => d.id), ['d']);
});

test('where the DNA may not be changed nothing of it is offered, and it is refused', () => {
  const s = place('create', 'edit');
  assert.equal(part(s.open(VIEWS)!, 'CAN'), undefined);
  assert.equal(s.act(act(VIEWS, 'install', { name: 'x', body: 'y' }))[0], 'REFUSAL');
  assert.equal(s.act(kind(plant))[0], 'REFUSAL');
});

test('a new kind can be used at once, and more fields can be added to one that has things', () => {
  const s = place(...all);
  assert.equal(s.act(kind(plant))[0], 'RECEIPT');
  assert.equal(s.act(act('Plant', 'create', { name: 'Fern' }))[0], 'RECEIPT');
  const each = part(s.open('Plant', n('DESCRIBE'))!, 'EACH')!;
  assert.deepEqual([textOf(each, 'LABEL'), textOf(each, 'ICON'), textOf(each, 'COLOUR')], ['plant', 'plant', '120']);
  assert.equal(s.act(kind(shape('Note', prop('mood'))))[0], 'RECEIPT');
  assert.equal(textOf(part(s.open('Note')!, 'RECORD')!, 'text'), 'x');
  assert.equal(s.act(act('n1', 'edit', { mood: 'good' }))[0], 'RECEIPT');
});

test('a field that is there is never changed, and it is said what can be done', () => {
  const s = place(...all);
  assert.match(why(s.act(kind(shape('Note', prop('text', 'number'))))), /can not be changed. Add another field/);
  assert.match(why(s.act(kind(shape('Note', prop('due', 'time', n('REQUIRED')))))), /without REQUIRED/);
  const none = new Map();
  for (const [t, saying] of [[shape('plant', prop('a')), /big letter/], [shape('Plant'), /at least one/], [shape('Plant', prop('Name')), /small letter/], [shape('Plant', prop('a', 'image')), /can not be “image”/], [shape('Plant', n('RELATION', null, n('NAME', 'of'), n('SHAPE', 'Bed'))), /Add that kind first/], [shape('Plant', prop('id')), /already/], [shape('Plant', prop('a'), n('HANDLER', 'x')), /not a word of a SHAPE/]] as [Tree, RegExp][]) assert.match(String(shapeChange(t, none)), saying);
});

test('the sentences: what comes in, for whom, and that it is asked each time', () => {
  const s = place(...all);
  const open = (a: string) => s.open(a);
  const view = say(asAct(act(VIEWS, 'install', { name: 'Cards', body: 'VIEW', madeWith: 'a model' })), open);
  assert.match(view.sentence, /puts the view “Cards” into “P”\. A model wrote it: “a model”/);
  assert.match(view.each, /made of/);
  const k = say(kind(plant), open);
  assert.match(k.sentence, /adds a new kind of thing to “P”.*“plant”, with “name” \(text\), “photo” \(picture\), “waterNext” \(time\)/);
  assert.ok(k.each && k.args.some((a) => a.label === 'field photo'));
  assert.match(say(kind(shape('Note', prop('mood'))), open).sentence, /changes what a “Note” is.*“mood” \(text\) too/);
});

// ---- which one is shown ----

const reads: Reads = { tree: (t) => { if (!t.startsWith('[')) throw new Error('line 1: not a tree'); return JSON.parse(t) as Tree; }, add: (_, t) => { if (t.includes('BROKEN')) throw new Error('BODY / unknown word BROKEN'); }, fits: () => [] };
const text = (what: string, name = 'V', ...more: Tree[]) => JSON.stringify(n('VIEW', null, n('NAME', name), n('FOR', what), ...more));

test('mine, then the space’s, then the browser’s; one that does not work is left out and says why', () => {
  const s = place(...all);
  const kept = new Map<string, string>();
  const v = new Views(reads, (_, a) => s.open(a), () => 'space', { view: (w) => `own ${w}`, card: () => undefined }, { getItem: (k) => kept.get(k) ?? null, setItem: (k, x) => void kept.set(k, x) });
  const put = (body: string) => (s.act(act(VIEWS, 'install', { name: 'S', body })), v.forget());
  assert.equal(v.view('Note', 's'), 'own Note');
  put(text('Note', 'V', n('BROKEN')));
  assert.equal(v.view('Note', 's'), 'own Note');
  assert.match(v.problem('Note', 's'), /unknown word BROKEN/);
  put(text('Note'));
  assert.equal(v.which('s', v.view('Note', 's')!)?.from, 'space');
  assert.equal(v.keep('s', text('Note', 'M')), '');
  assert.equal(v.which('s', v.view('Note', 's')!)?.from, 'mine');
  // Drawn, and then it failed.
  v.broke(v.view('Note', 's')!, 'no such thing');
  assert.equal(v.which('s', v.view('Note', 's')!)?.from, 'space');
  v.drop('s', 'M');
  assert.equal(v.mine().length, 0);
});

test('no view from outside stands over a place, a person or the browser', () => {
  for (const what of ['NEIGHBOURHOOD', 'NODE', 'BAR', '*', 'person']) assert.match(check(text(what), reads).errors.join(), /only a kind of thing/);
  assert.match(check('VIEW', reads).errors[0], /line 1/);
  assert.match(check(JSON.stringify(n('EMIT')), reads).errors[0], /begin with VIEW/);
});

// ---- on AD4M ----

const done = async (x: Executor, t: Tree) => { const [since] = x.space.changes(0); void since; await settle(500); const last = part(x.space.open(String(t[0] === 'RECEIPT' ? '' : ''))!, 'LAST') ?? part(x.space.open(VIEWS)!, 'LAST'); return last ? outcome(last).state : 'none'; };

test('AD4M: the shape for views comes with the first one, its text is a file, and somebody else’s is seen without asking again', async () => {
  const x = new Executor({ shared: true });
  x.space.open('');
  await settle();
  assert.equal(keptIn(x.space.open(VIEWS)).length, 0);
  const r = x.space.act(act(VIEWS, 'install', { name: 'Cards', body: 'VIEW “ä”' }));
  assert.equal(await done(x, r), 'done');
  await settle(LOOK);
  x.space.open(VIEWS);
  await settle();
  const [k] = keptIn(x.space.open(VIEWS));
  assert.equal(k.now.version, 1);
  assert.equal(x.writes[0].class, 'coasys://browser/View');
  assert.ok((x.writes[0].values as { file: string; body?: string }).file && !(x.writes[0].values as { body?: string }).body);
  // It is bookkeeping: no group of the space.
  assert.ok(!x.space.open('')![3].some((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === 'View'));
  // Another member puts the next version in, with the text in the record.
  x.put('coasys://browser/View', 'other', { name: 'Cards', key: k.now.key, version: 2, body: 'VIEW 2' });
  await settle(LOOK);
  x.space.open(VIEWS);
  await settle();
  const [now] = keptIn(x.space.open(VIEWS));
  assert.deepEqual([now.now.version, now.now.body, now.now.by], [2, 'VIEW 2', 'did:other']);
  // A program's proposal, with no key and no number, is a proposal and nothing else.
  x.put('coasys://browser/View', 'draft', { name: 'Better', body: 'VIEW 3', draft: true });
  await settle(LOOK);
  x.space.open(VIEWS);
  await settle();
  assert.equal(keptIn(x.space.open(VIEWS))[0].now.version, 2);
  assert.deepEqual(draftsIn(x.space.open(VIEWS)).map((d) => d.body), ['VIEW 3']);
});

test('AD4M: what is asked for while the space is read again waits, and is answered under the ticket it was promised', async () => {
  const x = new Executor();
  x.space.open('');
  await settle();
  const [since] = x.space.changes(0);
  x.shape();
  const all = [x.space.act(kind(plant)), x.space.act(act(VIEWS, 'install', { name: 'Cards', body: 'VIEW' }))];
  assert.ok(all.every((r) => r[0] === 'RECEIPT'));
  await settle(3 * LOOK);
  const told = x.space.changes(since)[1].map((c) => c[1]).filter((t): t is Tree => t?.[0] === 'LAST' && outcome(t).state !== 'sending').map((t) => [textOf(t, 'TICKET'), outcome(t).state]);
  assert.deepEqual(told.sort(), all.map((r) => [textOf(r, 'TICKET'), 'done']).sort());
});

test('AD4M: a node without a language for files keeps the text in the record', async () => {
  const x = new Executor();
  x.takesFiles = false;
  x.space.open('');
  await settle();
  x.space.act(act(VIEWS, 'install', { name: 'Cards', body: 'VIEW' }));
  await settle();
  assert.equal((x.writes[0].values as { body: string }).body, 'VIEW');
});

test('AD4M: a kind, its note beside We’s, more fields later, and a mark at what a model made', async () => {
  const x = new Executor();
  x.space.open('');
  await settle();
  x.notes.set('t://TopicShape', `literal:json:${encodeURIComponent('{"icon":"chat","control":"x"}')}`);
  assert.equal(await done(x, x.space.act(kind(plant))), 'done');
  await settle(LOOK);
  x.space.open('');
  await settle();
  const each = () => part(x.space.open('Plant', n('DESCRIBE'))!, 'EACH')!;
  assert.deepEqual([textOf(each(), 'LABEL'), textOf(each(), 'ICON'), textOf(each(), 'COLOUR')], ['plant', 'plant', '120']);
  x.space.act(kind(shape('Topic', n('COLOUR', 20), prop('mood'))));
  await settle(LOOK + 400);
  x.space.open('');
  await settle();
  const topic = x.shapes.find((s) => s.name === 'Topic')!;
  assert.ok(topic.properties.some((p) => p.name === 'title') && topic.properties.some((p) => p.name === 'mood'));
  assert.match(decodeURIComponent(x.notes.get('t://TopicShape')!), /"control":"x".*"colour":20/);
  x.put('Topic', 'a', { title: 'A' });
  x.space.open('a');
  await settle();
  await x.space.mark!(['a'], 'a model');
  assert.equal(textOf(x.space.open('a')!, 'MADE_WITH'), 'a model');
});

test('a note is somebody’s text: only what can be an icon, a name and a colour is taken from it', () => {
  const t = (o: unknown) => `literal:json:${encodeURIComponent(JSON.stringify(o))}`;
  assert.deepEqual(readNote(t({ icon: 'a" onload', colour: 900, label: 5 })), {});
  assert.deepEqual(readNote('literal:string:hello'), {});
  assert.deepEqual(readNote(t({ author: 'did:x', timestamp: 'now', data: { icon: 'plant' } })), { icon: 'plant' });
  assert.equal(SELF && has(null, 'x'), false);
});
