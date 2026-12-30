import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bringing, flowChange, meansOf, shapeChange, type ShapeChange, notABundle, ofBundle } from '../src/dna/dna';
import { bundleDna, readyDna } from '../src/ad4m/dna';
import { shapeJson } from '../src/ad4m/kinds';
import { labelsOf, questionsOf, setOf } from '../src/dna/dna-map';
import { offered, outcome } from '../src/engine/can';
import { atHand } from '../src/dna/empty';
import { atOnce, shownOf, type BarKind } from '../src/kinds/hang';
import { MemorySpace } from '../src/workspace/memory';
import { say } from '../src/engine/trust';
import { talkAt } from '../src/kinds/talk';
import { node as n, part, textOf, type Tree } from '../src/engine/tree';
import { act, Executor, LOOK, settle } from './executor';
import { tree } from './text';

const dir = `${process.cwd()}/trees/bundles`;
const bundles = new Map(readdirSync(dir).map((f) => [f.replace('.tree', ''), tree(readFileSync(`${dir}/${f}`, 'utf8'))] as const));
const NONE = { kinds: [], flows: [], means: [] };
const names = (list: Tree[]) => list.map((t) => textOf(t, 'NAME'));
const deed = (action: string, t: Tree) => n('EMIT', null, n('OP', 'act', n('ARG', ''), n('ARG', action), n('ARG', null, t)));
const why = (t: Tree) => textOf(t, 'WHAT') ?? '';
const place = (...more: Tree[]) => new MemorySpace(n('PERSPECTIVE', 'p', n('NAME', 'P'), n('DNA', null, n('MAY', null, ...['create', 'edit', 'delete', 'dna'].map((m) => n('VALUE', m))), ...more)));
const kinds = (s: { open(a: string): Tree | null }) => (part(s.open('')!, 'SHAPES')?.[3] ?? []).map((v) => String(v[1]));

test('every bundle is whole: addresses of its own, words for people, links that lead somewhere, and flows one can go through', () => {
  assert.ok(bundles.size >= 8);
  const all = new Set<string>();
  for (const [key, b] of bundles) {
    assert.equal(notABundle(b), '', key);
    assert.equal(b[1], key);
    for (const w of ['NAME', 'WHAT_FOR', 'ICON']) assert.ok(textOf(b, w), `${key}: ${w}`);
    const own = names(ofBundle(b, 'SHAPE'));
    for (const k of ofBundle(b, 'SHAPE')) {
      assert.ok(textOf(k, 'WHAT_FOR') && textOf(k, 'LABEL') && textOf(k, 'ICON'), `${key}: ${textOf(k, 'NAME')}`);
      // Two bundles with a kind of the same name would stand in each other's way. The one that does: the Coasys app's
      // “Question” is what We calls it, and our set of topics has one of its own.
      assert.ok(!all.has(textOf(k, 'NAME')!) || textOf(k, 'NAME') === 'Question', textOf(k, 'NAME'));
      all.add(textOf(k, 'NAME')!);
      for (const r of k[3].filter((c) => c[0] === 'RELATION' && part(c, 'SHAPE'))) assert.ok(own.includes(textOf(r, 'SHAPE')), `${key}: ${textOf(r, 'NAME')}`);
    }
    const shapes = new Map(own.map((k) => [k!, { name: k!, cls: '', parents: [], abstract: false, properties: [] }]));
    for (const f of ofBundle(b, 'FLOW')) assert.equal(typeof flowChange(f, [], shapes), 'object', `${key}: ${JSON.stringify(flowChange(f, [], shapes))}`);
  }
});

test('a bundle taken twice gives one of each kind, and what somebody added to a kind stays', () => {
  const s = place();
  assert.equal(s.act(deed('bring', bundles.get('tasks')!))[0], 'RECEIPT');
  s.act(deed('shape', n('SHAPE', null, n('NAME', 'Task'), n('PROPERTY', null, n('NAME', 'hours'), n('TYPE', 'number')))));
  assert.equal(s.act(deed('bring', bundles.get('tasks')!))[0], 'RECEIPT');
  assert.deepEqual(kinds(s), ['Task']);
  const each = part(s.open('Task', n('DESCRIBE'))!, 'EACH')!;
  assert.ok(each[3].some((f) => textOf(f, 'NAME') === 'hours'));
  assert.equal(each[3].filter((f) => f[0] === 'FLOW').length, 1);
  const id = String(s.act(act('Task', 'create', { title: 'Sweep' }))[1]);
  s.act(act(id, 'Doing.begin', {}));
  assert.equal(textOf(part(s.open(id)!, 'RUN')!, 'STATE'), 'doing');
});

test('another kind of the same name stays, and so does what something else is there for already', () => {
  const it = bringing(bundles.get('topics')!, { ...NONE, kinds: [{ name: 'Topic', cls: 'we://Topic' }] });
  assert.deepEqual([names(it.add), names(it.other.map((o) => o.kind))], [['Question', 'Answer'], ['Topic']]);
  const talk = bringing(bundles.get('talk')!, { ...NONE, means: ['https://coasys.org/sdna/talk#MessageShape', 'https://coasys.org/sdna/talk#CallShape'] });
  assert.equal(talk.tree, undefined);
  assert.equal(talk.other.length, 2);
  // A flow for a kind that is another one here is left out: its things may move in their own way.
  const tasks = bringing(bundles.get('tasks')!, { ...NONE, kinds: [{ name: 'Task', cls: 'x://Task' }] });
  assert.deepEqual([tasks.add.length, tasks.flows.length], [0, 0]);
  assert.ok(notABundle(n('BUNDLE', 'x', n('SHAPE', null, n('NAME', 'Plant')))));
});

test('states and steps are added to a flow, and none is changed or left hanging', () => {
  const s = place();
  s.act(deed('bring', bundles.get('tasks')!));
  const state = (name: string) => n('STATE', null, n('NAME', name));
  const step = (name: string, from: string, to: string, needs = 1) => n('TRANSITION', null, n('NAME', name), n('FROM', from), n('TO', to), n('NEEDS', needs));
  const flow = (...more: Tree[]) => s.act(deed('flow', n('FLOW', null, n('NAME', 'Doing'), n('FOR', 'Task'), ...more)));
  assert.match(why(flow(state('waiting'))), /Nothing leads to “waiting”/);
  assert.match(why(flow(step('jump', 'open', 'nowhere'))), /not there/);
  assert.match(why(flow(step('finish two', 'open', 'done', 2))), /can not be changed/);
  assert.match(why(flow(step('begin', 'open', 'done'))), /Take another name/);
  assert.match(why(flow(state('a/b'), step('x', 'open', 'a/b'))), /can not be the name/);
  assert.equal(flow(state('in review'), step('ask for review', 'doing', 'in review', 2), step('send back', 'in review', 'doing'))[0], 'RECEIPT');
  const f = part(part(s.open('Task', n('DESCRIBE'))!, 'EACH')!, 'FLOW')!;
  assert.deepEqual(names(f[3].filter((c) => c[0] === 'STATE')), ['open', 'doing', 'in review', 'done']);
  assert.equal(String(part(f[3].find((c) => textOf(c, 'NAME') === 'ask for review')!, 'NEEDS')![1]), '2');
  assert.match(why(flow(step('begin', 'open', 'doing'))), /nothing to add/);
  assert.match(why(s.act(deed('flow', n('FLOW', null, n('NAME', 'Other'), n('FOR', 'Task'), state('a'), state('b'), step('go', 'a', 'b'))))), /already/);
});

test('who may not change it is told why, and the question names all that comes', () => {
  const s = new MemorySpace(n('NEIGHBOURHOOD', 'p', n('NAME', 'P'), n('KEPT_BY', 'group', n('WHAT', 'Three of us decide')), n('DNA', null, n('MAY', null, n('VALUE', 'create')))));
  assert.equal(textOf(part(s.open('views:')!, 'REASON')!, 'WHAT'), 'Three of us decide');
  assert.equal(s.act(deed('bring', bundles.get('tasks')!))[0], 'REFUSAL');
  const it = say(deed('bring', bundles.get('decisions')!), (a) => place().open(a));
  assert.match(it.sentence, /2 new kinds of things: “decision”, “option”, and how things move: “Deciding”/);
  assert.ok(it.each && it.args.some((a) => a.label === 'step agree' && /2 people/.test(a.value)));
});

// ---- on AD4M ----

const wait = async (x: Executor) => { await settle(700); x.space.open(''); await settle(LOOK); x.space.open(''); await settle(); };
const ended = (x: Executor) => outcome(part(x.space.open('')!, 'LAST')!);

test('AD4M: a bundle comes with its icons and its flow; twice, and by two at the same moment, it is there once', async () => {
  const x = new Executor({ shared: true });
  x.space.open('');
  await settle();
  const [a, b] = [x.space.act(deed('bring', bundles.get('decisions')!)), x.space.act(deed('bring', bundles.get('decisions')!))];
  assert.deepEqual([a[0], b[0]], ['RECEIPT', 'RECEIPT']);
  await wait(x);
  assert.equal(ended(x).state, 'done', JSON.stringify(ended(x)));
  assert.deepEqual(kinds(x.space).filter((k) => ['Decision', 'Option'].includes(k)).sort(), ['Decision', 'Option']);
  const each = part(x.space.open('Decision', n('DESCRIBE'))!, 'EACH')!;
  assert.deepEqual([textOf(each, 'LABEL'), textOf(each, 'ICON'), textOf(each, 'COLOUR')], ['decision', 'gavel', '285']);
  const shape = x.shapes.find((s) => s.name === 'Decision')!;
  // By its type, and by no flag of its own.
  assert.equal(shape.properties.find((p) => p.has_value)!.path, 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type');
  const flows = each[3].filter((f) => f[0] === 'FLOW');
  assert.equal(flows.length, 1);
  const steps = flows[0][3].filter((c) => c[0] === 'STEP');
  assert.equal(new Set(steps.map((c) => JSON.stringify(c))).size, 3);
  const written = x.stated.length;
  x.space.act(deed('bring', bundles.get('decisions')!));
  await wait(x);
  assert.equal(x.stated.length, written);
});

test('AD4M: a state is added after the ones that are there, and a thing goes on beginning at the first', async () => {
  const x = new Executor();
  x.space.open('');
  await settle();
  x.space.act(deed('bring', bundles.get('tasks')!));
  await wait(x);
  const before = x.stated.length;
  x.space.act(deed('flow', n('FLOW', null, n('NAME', 'Doing'), n('FOR', 'Task'), n('STATE', null, n('NAME', 'in review')), n('TRANSITION', null, n('NAME', 'ask'), n('FROM', 'doing'), n('TO', 'in review'), n('NEEDS', 2)))));
  await wait(x);
  assert.equal(ended(x).state, 'done', JSON.stringify(ended(x)));
  const f = part(part(x.space.open('Task', n('DESCRIBE'))!, 'EACH')!, 'FLOW')!;
  assert.deepEqual(names(f[3].filter((c) => c[0] === 'STATE')), ['open', 'doing', 'in review', 'done']);
  assert.equal(f[3].filter((c) => c[0] === 'STEP').length, 5);
  assert.ok(x.stated.slice(before).every((l) => !['ad4m://flowName', 'ad4m://inputTypes', 'ad4m://has_flow'].includes(l.predicate)));
});

test('AD4M: a field somebody else wrote over is added again, and none of theirs is lost', async () => {
  const x = new Executor();
  x.space.open('');
  await settle();
  x.space.act(deed('shape', n('SHAPE', null, n('NAME', 'Topic'), n('PROPERTY', null, n('NAME', 'mood'), n('TYPE', 'string')))));
  await settle(20);
  // Somebody else had read the kind before mine was in it, and writes it whole.
  const topic = x.shapes.find((s) => s.name === 'Topic')!;
  x.shapes = x.shapes.map((s) => (s === topic ? { ...s, properties: [...s.properties.filter((p) => p.name !== 'mood'), { path: 't://theirs', name: 'theirs', datatype: 'xsd#string' }] } : s));
  await settle(1000);
  const has = x.shapes.find((s) => s.name === 'Topic')!.properties.map((p) => p.name);
  assert.ok(has.includes('mood') && has.includes('theirs'), has.join());
});

test('AD4M: WE’s own kinds get no field that WE would take away, and a long sentence of theirs is not cut', async () => {
  const x = new Executor();
  const long = 'Something the group comes back to. '.repeat(20).trim();
  x.shapes = [...x.shapes, { name: 'TaskBlock', cls: 'we://TaskBlock', uri: 'we://TaskBlockShape', hint: long, parents: [], abstract: false, properties: [{ path: 'we://title', name: 'title', datatype: 'xsd#string', writable: true }] }];
  x.space.open('');
  await settle();
  assert.match(why(x.space.act(deed('shape', n('SHAPE', null, n('NAME', 'TaskBlock'), n('PROPERTY', null, n('NAME', 'cost'), n('TYPE', 'number')))))), /WE’s own kinds/);
  x.space.act(deed('shape', n('SHAPE', null, n('NAME', 'TaskBlock'), n('ICON', 'hammer'))));
  await settle(LOOK);
  assert.equal(x.shapes.find((s) => s.name === 'TaskBlock')!.hint, long);
  assert.match(decodeURIComponent(x.notes.get('we://TaskBlockShape') ?? ''), /hammer/);
});

test('what stands for what in a place is read from what can be done there', () => {
  assert.deepEqual(meansOf(n('CAN', '', n('ACTION', null, n('NAME', 'call'), n('IS', 'x')), n('KNOWS', 'y'))), ['x', 'y']);
});

/** The field of each kind that is its name, as what is written into a space says it. */
const named = (dna: { shapes: object[] }) => dna.shapes.map((s) => {
  const it = s as { target_class: string; properties: { name: string; identity?: boolean }[] };
  return `${it.target_class.replace(/^.*[/#]/, '')}:${it.properties.filter((p) => p.identity).map((p) => p.name).join(' ')}`;
});

test('every kind of every set says which field is its name, but what has none: a line, a loan and what is said', () => {
  // A set that is written from what We makes (`READY`) is asked as it is written, and not as its tree says it.
  const all = [...bundles.values()].flatMap((b) => named(textOf(b, 'READY') ? readyDna(textOf(b, 'READY')!, ofBundle(b, 'SHAPE'), [], () => true) : bundleDna(ofBundle(b, 'SHAPE'), [], () => undefined)));
  assert.deepEqual(all.sort(), ['ActionItem:title', 'AgendaItem:title', 'Answer:text', 'Book:title', 'Call:', 'Connection:', 'Decision:title', 'DiscussionTopic:title', 'Event:title', 'Item:name', 'Loan:', 'Message:', 'Note:text', 'Option:title', 'Position:statement', 'Question:question', 'Question:text', 'Quote:text', 'StateOfAffair:title', 'Task:title', 'Topic:name']);
});

test('a kind made by hand says it too: the field the page calls a thing by, else its first text, and never a choice', () => {
  const made = (...fields: Tree[]) => {
    const change = shapeChange(n('SHAPE', null, n('NAME', 'Plant'), ...fields), new Map());
    assert.equal(typeof change, 'object');
    return named({ shapes: [shapeJson(change as ShapeChange, 'here')] })[0];
  };
  const f = (name: string, type: string, ...more: Tree[]) => n('PROPERTY', null, n('NAME', name), n('TYPE', type), ...more);
  assert.equal(made(f('colour', 'string'), f('name', 'string')), 'Plant:name');
  assert.equal(made(f('height', 'number'), f('sentence', 'string'), f('colour', 'string')), 'Plant:sentence');
  assert.equal(made(f('status', 'string', n('ONE_OF', null, n('VALUE', 'new'))), f('what', 'string')), 'Plant:what');
  assert.equal(made(f('height', 'number')), 'Plant:');
});

test('a note hangs on anything and is nothing that is said: it does not become the chat of a place', () => {
  const s = place();
  s.act(deed('bring', bundles.get('notes')!));
  assert.equal(talkAt(s.open(''), []).lines.length, 0);
});

test('the sets say themselves which of them stand in the empty place', () => {
  assert.deepEqual(atHand([...bundles.values()].map(setOf)).map((s) => s.key), ['coasys', 'affairs', 'tasks', 'notes']);
});

test('a set asks a person for the first field in words of its own, and the sentence for the model is offered to nobody who writes', () => {
  const asks = questionsOf([...bundles.values()].map(setOf));
  for (const key of ['coasys', 'affairs', 'tasks', 'notes', 'decisions']) for (const k of ofBundle(bundles.get(key)!, 'SHAPE')) {
    const q = asks.get(textOf(k, 'ADDRESS')!);
    assert.ok(q && k[3].some((p) => p[0] === 'PROPERTY' && textOf(p, 'NAME') === q.field && part(p, 'REQUIRED')), textOf(k, 'NAME'));
    assert.match(q!.text, /^[A-Z].*\?$/);
  }
  const s = place(...ofBundle(bundles.get('tasks')!, 'SHAPE'), n('GROUP', null, n('OF', 'Task')));
  const make = offered(s.open('Task')!).find((a) => a.kind === 'create')!;
  assert.ok(make.params.length && make.params.every((p) => p.hint === ''), JSON.stringify(make.params));
});

test('a set that says AT_ONCE offers its first kind before it is there, and not where one of that sort is', () => {
  const sets = [...bundles.values()].map(setOf);
  const [note, ...rest] = atOnce(sets, [{ name: 'Goal', at: 'w://Goal' }]);
  assert.deepEqual([note?.set, note?.name, note?.label, note?.field, note?.asks, rest.length], ['notes', 'Note', 'note', 'text', 'What is worth keeping?', 0]);
  for (const here of [{ name: 'Note', at: 'w://other' }, { name: 'Remark', at: 'coasys://dna/notes/Note' }, { name: 'Remark', is: [{ what: 'coasys://dna/notes/NoteShape' }] }]) assert.equal(atOnce(sets, [here])[0]?.here, here.name);
  const bar = ['a', 'b', 'c', 'd', 'e', 'f', 'note'].map((key) => ({ key, stays: key === 'note' }) as BarKind);
  assert.deepEqual(shownOf(bar, 5).map((k) => k.key), ['a', 'b', 'c', 'd', 'e', 'note'], 'it takes no place from another');
  assert.deepEqual(shownOf(bar.slice(4), 5).map((k) => k.key), ['e', 'f', 'note'], 'and stands once');
});

test('a set says in words for people what a field is, where its name is none', () => {
  const words = labelsOf([...bundles.values()].map(setOf));
  const state = words.get('we://bundle/project-management/StateOfAffair')!;
  assert.deepEqual([state.status, state.assignee, state.requires], ['How far it is', 'Who carries it', 'What has to be true first']);
});

test('a note that comes at once brings the word that it is not suggested by itself', () => {
  const notes = bundles.get('notes')!;
  assert.ok(part(notes, 'AT_ONCE'));
  const { links } = bundleDna(ofBundle(notes, 'SHAPE'), [], () => undefined);
  const said = (links as { target: string }[]).map((l) => decodeURIComponent(l.target)).join();
  assert.match(said, /"first":0\b/);
});
