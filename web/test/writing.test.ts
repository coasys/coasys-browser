import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asAct, confirmFor, outcome } from '../src/engine/can';
import { node as n, textOf, type Tree } from '../src/engine/tree';
import { act, Executor, LOOK, settle, SHAPES } from './executor';

const answers = (x: Executor, since: number): Tree[] => x.space.changes(since)[1].map((c) => c[1]).filter((t): t is Tree => t?.[0] === 'LAST');

async function ready(): Promise<Executor> {
  const x = new Executor();
  x.space.open('');
  await settle();
  return x;
}

test('the answer to a write is told with its ticket, once per ticket', async () => {
  const x = await ready();
  const [since] = x.space.changes(0);
  const receipts = ['A', 'B'].map((title) => x.space.act(act('Topic', 'create', { title })));
  x.fails = { code: 409, message: 'op 0: no' };
  receipts.push(x.space.act(act('Topic', 'create', { title: 'C' })));
  await settle();
  const last = answers(x, since).map((t) => [textOf(t, 'TICKET'), outcome(t).state]).filter(([, s]) => s !== 'sending');
  assert.deepEqual(last.map((l) => l[0]).sort(), receipts.map((r) => textOf(r, 'TICKET')).sort());
  assert.equal(last.filter(([, s]) => s === 'done').length, 2);
  assert.equal(last.filter(([, s]) => s === 'refused').length, 1);
});

test('a deleted record still answers', async () => {
  const x = await ready();
  x.put('Topic', 'a', { title: 'A' });
  x.space.open('a');
  await settle();
  const [since] = x.space.changes(0);
  x.space.act(act('a', 'delete', {}));
  await settle();
  assert.equal(outcome(answers(x, since).at(-1)!).state, 'done');
});

test('a lost line: not known, and the same create again has the same id and makes one record', async () => {
  const x = await ready();
  const [since] = x.space.changes(0);
  x.fails = { code: 0, message: 'gone', lost: true, after: true };
  const first = x.space.act(act('Topic', 'create', { title: 'A' }));
  await settle();
  const how = outcome(answers(x, since).at(-1)!);
  assert.equal(how.state, 'unknown');
  assert.match(how.text, /not known if this was saved/);
  // The line is not back yet: not sent, and nothing is forgotten.
  x.fails = { code: 0, message: 'closed at the moment' };
  x.space.act(act('Topic', 'create', { title: 'A' }));
  await settle();
  assert.equal(outcome(answers(x, since).at(-1)!).state, 'refused');
  const again = x.space.act(act('Topic', 'create', { title: 'A' }));
  await settle();
  assert.equal(again[1], first[1]);
  assert.equal(outcome(answers(x, since).at(-1)!).state, 'done');
  assert.equal(x.rows.size, 1);
  // The same words later are a new thing.
  assert.notEqual(x.space.act(act('Topic', 'create', { title: 'A' }))[1], first[1]);
  await settle();
  assert.equal(x.rows.size, 2);
});

test('a view that writes CREATE, UPDATE or DELETE sends an action like any other, and is asked about like any other', async () => {
  const x = await ready();
  const emit = (t: Tree) => asAct(n('EMIT', null, t));
  x.space.act(emit(n('CREATE', 'Topic', n('title', 'A'), n('people', null, n('VALUE', 'mira'), n('VALUE', 'lev')))));
  await settle();
  const made = x.writes[0] as { op: string; id: string; values: object };
  assert.deepEqual([made.op, made.values], ['create', { title: 'A', people: ['mira', 'lev'] }]);
  x.space.open(made.id);
  await settle();
  x.space.open(made.id);
  x.space.act(emit(n('UPDATE', made.id, n('title', 'B'))));
  await settle(LOOK);
  assert.deepEqual((x.writes[1] as unknown as { set: object }).set, { title: 'B' });
  const gone = emit(n('DELETE', made.id));
  assert.match(confirmFor(gone, (a) => x.space.open(a)), /^Delete “B”\?/);
  assert.equal(confirmFor(emit(n('UPDATE', made.id, n('title', 'C'))), (a) => x.space.open(a)), '');
  assert.equal(x.space.act(n('EMIT', null, n('DELETE', made.id)))[0], 'REFUSAL', 'the source takes the one form only');
  x.space.act(gone);
  await settle();
  assert.equal(x.rows.size, 0);
  assert.deepEqual(emit(n('OP', 'other.thing')), n('EMIT', null, n('OP', 'other.thing')));
});

test('two write into one list at the same moment: one entry is sent again, a whole field is not', async () => {
  const x = await ready();
  x.put('Topic', 'a', { title: 'A' });
  x.space.open('a');
  await settle();
  x.space.open('a');
  const [since] = x.space.changes(0);
  x.fails = { code: 409, message: 'op 0: Another write changed the links this call replaced while it ran' };
  x.space.act(act('a', 'people.take', { people: 'mira' }));
  await settle(250);
  assert.equal(x.writes.length, 2);
  assert.equal(outcome(answers(x, since).at(-1)!).state, 'done');
  x.fails = { code: 409, message: 'op 0: Another write changed the links this call replaced while it ran' };
  x.space.act(act('a', 'edit', { title: 'B' }));
  await settle(250);
  assert.equal(x.writes.length, 3, 'who wrote it decides');
  assert.equal(outcome(answers(x, since).at(-1)!).state, 'refused');
});

test('while the shapes may be others nothing is sent; it goes once they are read, or is refused by the new ones', async () => {
  const x = await ready();
  const [since] = x.space.changes(0);
  const create = (title: string) => x.space.act(act('Topic', 'create', { title }));
  const heard = (t: Tree) => answers(x, since).filter((l) => textOf(l, 'TICKET') === textOf(t, 'TICKET')).map((l) => outcome(l).state).at(-1);
  let come = () => {};
  const wait = () => (x.shapesWait = new Promise((ok) => (come = ok)));
  wait();
  x.shape();
  const first = create('link came, nobody has looked at it');
  await settle(LOOK);
  const second = create('looked at');
  await settle();
  x.shape();
  await settle(LOOK);
  come();
  wait();
  await settle();
  assert.deepEqual([first, second].map((t) => [t[0], heard(t)]), [['RECEIPT', 'sending'], ['RECEIPT', 'sending']]);
  assert.equal(x.writes.length, 0, 'another change came while they were read');
  x.shapesWait = undefined;
  come();
  await settle();
  assert.deepEqual([first, second].map(heard), ['done', 'done']);
  assert.deepEqual(x.writes.map((w) => w.id), [first[1], second[1]], 'each once, in turn, as what it was promised to be');
  x.shape();
  x.shapes = SHAPES.filter((s) => s.name !== 'Topic');
  const third = create('B');
  await settle(LOOK);
  await settle();
  assert.equal(heard(third), 'refused', 'the new shapes have no such action');
  assert.equal(x.writes.length, 2);
});

test('when the shapes can not be read, what waits for them is refused and never sent', async () => {
  const x = await ready();
  const [since] = x.space.changes(0);
  x.shapesWait = Promise.reject(new Error('timeout'));
  x.shapesWait.catch(() => {});
  x.shape();
  const t = x.space.act(act('Topic', 'create', { title: 'A' }));
  await settle(LOOK);
  await settle();
  assert.equal(outcome(answers(x, since).at(-1)!).state, 'refused');
  assert.equal(textOf(t, 'TICKET'), textOf(answers(x, since).at(-1)!, 'TICKET'));
  // It stands until it is asked for again: then at once.
  assert.equal(x.space.act(act('Topic', 'create', { title: 'A' }))[0], 'REFUSAL');
  assert.equal(x.writes.length, 0);
});

test('right after sharing the node tells every link of the shapes again: what is written then is saved, once', async () => {
  const x = new Executor({ shared: true });
  x.space.open('');
  await settle();
  const [since] = x.space.changes(0);
  for (let i = 0; i < 30; i++) x.shape();
  const twice = ['', ''].map(() => x.space.act(act('Topic', 'create', { title: 'First' })));
  assert.equal(twice[0][1], twice[1][1], 'pressed twice is the same one');
  await settle(LOOK);
  await settle();
  assert.equal(x.rows.size, 1);
  assert.equal(answers(x, since).filter((t) => outcome(t).state === 'done').length, 2);
});

test('pressed twice before an answer came: one record, sent once, and both presses are answered', async () => {
  const x = await ready();
  const [since] = x.space.changes(0);
  const twice = () => ['', ''].map(() => x.space.act(act('Topic', 'create', { title: 'A' })));
  const states = () => answers(x, since).map((t) => outcome(t).state).filter((s) => s !== 'sending');
  const [a, b] = twice();
  assert.equal(a[1], b[1]);
  assert.notEqual(textOf(a, 'TICKET'), textOf(b, 'TICKET'));
  await settle();
  assert.deepEqual([x.rows.size, x.writes.length, states()], [1, 1, ['done', 'done']]);
  // Refused: both are told, and the next try is a new one.
  x.fails = { code: 422, message: 'op 0: no' };
  const [c] = twice();
  await settle();
  assert.deepEqual([x.rows.size, x.writes.length, states().slice(2)], [1, 2, ['refused', 'refused']]);
  // Lost: both do not know, and a third press after it is the same record.
  x.fails = { code: 0, message: 'gone', lost: true, after: true };
  const [d] = twice();
  assert.notEqual(c[1], d[1]);
  await settle();
  const [e] = twice();
  assert.equal(d[1], e[1]);
  await settle();
  assert.deepEqual([x.rows.size, states().slice(4)], [2, ['unknown', 'unknown', 'done', 'done']]);
  assert.notEqual(x.space.act(act('Topic', 'create', { title: 'B' }))[1], x.space.act(act('Topic', 'create', { title: 'C' }))[1]);
});
