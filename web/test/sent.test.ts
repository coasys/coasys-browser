import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fits, LATE, SENDING } from '../src/ad4m/sent';
import { outcome } from '../src/engine/can';
import { node as n, page, part, textOf, type Tree } from '../src/engine/tree';
import { Executor, ids, LOOK, settle } from './executor';

const act = (address: string, name: string, values: Record<string, unknown> = {}): Tree => n('EMIT', null, n('OP', 'act', n('ARG', address), n('ARG', name), n('ARG', null, n('OBJECT', null, ...Object.entries(values).map(([k, v]) => n('ENTRY', null, n('NAME', k), Array.isArray(v) ? n('LIST', null, ...v.map((x) => n('VALUE', x as string))) : n('VALUE', v as string)))))));
const where = (field: string, v: string) => n('WHERE', null, n('OBJECT', null, n('ENTRY', null, n('NAME', field), n('VALUE', v))));
/** A space of three topics that somebody looks at, and a node that answers a write when it is told to. */
async function slow(more?: Tree) {
  const x = new Executor();
  for (const [id, title, state] of [['a', 'A', 'open'], ['b', 'B', 'open'], ['c', 'C', 'done']]) x.put('Topic', id!, { title, state, author: 'did:me' }, true);
  x.space.open('');
  await settle();
  x.space.open('Topic', more);
  await settle();
  let answer = (): void => {};
  const writer = (x.space as unknown as { writer: { write: (...a: unknown[]) => Promise<unknown> } }).writer;
  const write = writer.write.bind(writer);
  let gate: Promise<void> | undefined;
  writer.write = async (...a) => { await gate; return write(...a); };
  const hold = () => { gate = new Promise((ok) => (answer = () => (ok(), (gate = undefined)))); };
  hold();
  const look = () => x.space.open('Topic', more)!;
  const row = (id: string) => look()[3].find((r) => r[1] === id);
  return { x, look, row, hold, answer: async (ms = LOOK) => { answer(); await settle(ms); } };
}

test('a change is seen at once and marked, and stays through every reading until the node has it', async () => {
  const { x, row, answer } = await slow();
  x.space.act(act('a', 'edit', { title: 'New' }));
  assert.deepEqual([textOf(row('a')!, 'title'), Boolean(part(row('a')!, SENDING))], ['New', true]);
  // Somebody else changes another field meanwhile: theirs comes, and mine is on it.
  x.put('Topic', 'a', { state: 'done' });
  await settle(LOOK);
  assert.deepEqual([textOf(row('a')!, 'title'), textOf(row('a')!, 'state'), Boolean(part(row('a')!, SENDING))], ['New', 'done', true]);
  await answer(0);
  assert.deepEqual([textOf(row('a')!, 'title'), part(row('a')!, SENDING)], ['New', undefined], 'the node said yes, and it was not read again yet');
  await settle(LOOK);
  assert.equal(textOf(row('a')!, 'title'), 'New');
  // From then on it is the node that says how it is, also when somebody changes the same.
  x.put('Topic', 'a', { title: 'Theirs' });
  await settle(LOOK);
  assert.equal(textOf(row('a')!, 'title'), 'Theirs');
});

test('one that is made is there at once, in its place, once, and counted once; also while its news and its yes come in any order', async () => {
  const { x, look, answer } = await slow();
  const id = String(x.space.act(act('Topic', 'create', { title: 'D' }))[1]);
  const seen: [number, string | undefined][] = [];
  const now = () => { const t = look(); seen.push([ids(t).filter((i) => i === id).length, textOf(t, 'COUNT')]); };
  now();
  assert.equal(ids(look())[0], id, 'the newest first, as it was asked');
  assert.equal(x.space.open(id)?.[0], 'RECORD');
  assert.ok(part(x.space.open(id)!, 'CAN')![3].some((a) => textOf(a, 'NAME') === 'edit'), 'and it can be written at');
  void answer();
  for (let i = 0; i < 40; i++) { await settle(12); now(); }
  assert.deepEqual([...new Set(seen.map(String))], ['1,4']);
  assert.equal(part(x.space.open(id)!, SENDING), undefined);
});

test('refused: it is as it was, at once, and the answer says why', async () => {
  const { x, look, row, answer } = await slow();
  const [since] = x.space.changes(0);
  x.fails = { code: 422, message: 'op 0: it has to be a word' };
  x.space.act(act('a', 'edit', { title: 'New' }));
  await answer(20);
  assert.equal(textOf(row('a')!, 'title'), 'A');
  const last = x.space.changes(since)[1].map(([, t]) => t).filter((t): t is Tree => t?.[0] === 'LAST').at(-1)!;
  assert.deepEqual([outcome(last).state, /a word/.test(outcome(last).text)], ['refused', true]);
  x.fails = { code: 403, message: 'no' };
  x.space.act(act('Topic', 'create', { title: 'D' }));
  assert.equal(ids(look()).length, 4);
  await settle(20);
  assert.deepEqual([ids(look()).length, textOf(look(), 'COUNT')], [3, '3']);
});

test('what is mine goes away at once when I delete it; what is somebody else’s when the node has done it', async () => {
  const { x, look, row, answer, hold } = await slow();
  x.put('Topic', 'b', { author: 'did:other' });
  await settle(LOOK);
  look(); x.space.open('a'); x.space.open('b');
  x.space.act(act('a', 'delete'));
  assert.deepEqual([ids(look()).includes('a'), x.space.open('a'), textOf(look(), 'COUNT')], [false, null, '2']);
  await answer();
  assert.deepEqual([ids(look()).includes('a'), textOf(look(), 'COUNT')], [false, '2']);
  hold();
  x.space.act(act('b', 'delete'));
  assert.ok(row('b') && part(row('b')!, SENDING), 'on its way');
  await answer();
  assert.equal(row('b'), undefined);
});

test('the answers to questions follow: what fits a condition, and the order', async () => {
  const { x, look, answer } = await slow(page(0, 50, where('state', 'open'), n('ORDER', null, n('OBJECT', null, n('ENTRY', null, n('NAME', 'title'), n('VALUE', 'asc'))))));
  assert.deepEqual(ids(look()), ['a', 'b']);
  x.space.open('c');
  await settle();
  x.space.act(act('c', 'edit', { state: 'open', title: 'AB' }));
  assert.deepEqual([ids(look()), textOf(look(), 'COUNT')], [['a', 'c', 'b'], '3']);
  x.space.act(act('a', 'edit', { title: 'Z' }));
  assert.deepEqual(ids(look()), ['c', 'b', 'a']);
  x.space.act(act('b', 'edit', { state: 'done' }));
  assert.deepEqual([ids(look()), textOf(look(), 'COUNT')], [['c', 'a'], '2']);
  await answer();
  assert.deepEqual([ids(look()), textOf(look(), 'COUNT')], [['c', 'a'], '2']);
});

test('what hangs in a list of a thing: seen at both ends', async () => {
  const { x, row, answer } = await slow();
  for (const p of ['mira', 'lev']) x.put('Person', p, { name: p }, true);
  const ask = n('ASK', null, n('TIE', null, ['NODE', 'a', true, []], n('LIST', 'people')));
  x.space.open('Person', ask);
  await settle();
  x.space.act(act('a', 'people.put', { people: 'mira' }));
  // Nobody had looked at that one before: it is read first.
  x.space.open('Person', ask);
  await settle();
  const of = () => (row('a')![3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === 'people')?.[3] ?? []).filter((r) => r[0] === 'REF').map((r) => r[1]);
  assert.deepEqual([of(), ids(x.space.open('Person', ask)!)], [['mira'], ['mira']]);
  await answer(0);
  assert.deepEqual([of(), ids(x.space.open('Person', ask)!)], [['mira'], ['mira']]);
});

test('when it takes long that is said, and not before', async () => {
  const { x, row, answer } = await slow();
  const told = x.told;
  x.space.act(act('a', 'edit', { title: 'New' }));
  assert.equal(part(row('a')!, SENDING)?.[1], null);
  await settle(LATE + 60);
  assert.equal(part(row('a')!, SENDING)?.[1], 'late');
  assert.ok(x.told > told + 1, 'and who shows it is told so');
  await answer(20);
  assert.equal(part(row('a')!, SENDING), undefined);
});

test('a line that breaks: it stays and says that nobody knows, and then the node is asked by its name', async () => {
  const { x, look, row, answer, hold } = await slow();
  x.fails = { code: 0, message: 'gone', lost: true, after: true };
  const saved = String(x.space.act(act('Topic', 'create', { title: 'Saved' }))[1]);
  await answer(20);
  assert.equal(part(row(saved)!, SENDING)?.[1], 'unsure');
  await settle(1500 + LOOK);
  assert.deepEqual([part(row(saved)!, SENDING), ids(look()).filter((i) => i === saved).length], [undefined, 1]);
  hold();
  x.fails = { code: 0, message: 'gone', lost: true };
  const never = String(x.space.act(act('Topic', 'create', { title: 'Never' }))[1]);
  await answer(20);
  assert.ok(row(never), 'nobody knows yet');
  x.gap();
  await settle(1500 + LOOK);
  look();
  await settle();
  assert.equal(row(never), undefined, 'the node has none');
});

test('what is written at a thing that is still being saved goes after it', async () => {
  const { x, answer } = await slow();
  const id = String(x.space.act(act('Topic', 'create', { title: 'D' }))[1]);
  x.space.act(act(id, 'edit', { title: 'E' }));
  x.space.act(act(id, 'edit', { title: 'F' }));
  assert.equal(textOf(x.space.open(id)!, 'title'), 'F');
  await answer();
  assert.deepEqual(x.writes.map((w) => (w.values as { title?: string } | undefined)?.title ?? (w.set as { title: string }).title), ['D', 'E', 'F']);
  assert.equal(x.rows.get(id)!.title, 'F');
});

test('what is to be sent later is seen at once; it goes when that is so, and is gone as if it never was when it is not', async () => {
  const { x, look, answer } = await slow();
  await answer(0);
  const begin = (title: string) => { let say = (_: boolean): void => {}; const until = new Promise<boolean>((ok) => (say = ok)); return { id: String(x.space.act(act('Topic', 'create', { title }), { until })[1]), say }; };
  const [yes, no] = [begin('Yes'), begin('No')];
  await settle(LOOK);
  assert.deepEqual([[yes.id, no.id].every((id) => ids(look()).includes(id)), x.writes.length], [true, 0], 'nobody was told');
  yes.say(true);
  no.say(false);
  await settle(LOOK);
  assert.deepEqual([ids(look()).includes(yes.id), ids(look()).includes(no.id), x.writes.map((w) => w.id)], [true, false, [yes.id]]);
});

test('whether a record fits is said as the node says it', () => {
  const t = n('RECORD', 'x', n('OF', 'T'), n('title', 'The Shed'), n('weight', 3), n('BY', 'did:me'), n('AT', '2026-12-01T10:00:00Z'), n('GROUP', null, n('NAME', 'needs'), ['REF', 'y', true, []]));
  for (const [w, yes] of [[{ title: { contains: 'shed' } }, true], [{ title: { contains: '' } }, true], [{ other: { contains: '' } }, false], [{ NOT: { other: { contains: '' } } }, true], [{ title: ['a', 'The Shed'] }, true], [{ weight: { gte: 3, lt: 4 } }, true], [{ weight: { gt: 3 } }, false], [{ OR: [{ title: 'x' }, { author: 'did:me' }] }, true], [{ createdAt: { gt: Date.parse('2026-11-01') } }, true], [{ AND: [{ title: 'The Shed' }, { weight: 4 }] }, false], [{ needs: 'y' }, true]] as const) assert.equal(fits(t, w as never), yes, JSON.stringify(w));
});
