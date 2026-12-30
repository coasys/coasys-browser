import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REST } from '../src/ad4m/space';
import { Log } from '../src/engine/log';
import { node as n, page, textOf, type Tree } from '../src/engine/tree';
import { Executor, has, ids, LOOK, settle } from './executor';

const sort = (field: string, way = 'asc') => n('ORDER', null, n('OBJECT', null, n('ENTRY', null, n('NAME', field), n('VALUE', way))));
const where = (field: string, v: string) => n('WHERE', null, n('OBJECT', null, n('ENTRY', null, n('NAME', field), n('VALUE', v))));

/** A space of so many topics, somebody who looks at the answer to a question, and looks again when told. */
async function watched(count: number, question?: Tree, address = 'Topic') {
  const x = new Executor();
  for (let i = 0; i < count; i++) x.put('Topic', `t${i}`, { title: `Topic ${String(i).padStart(4, '0')}`, state: 'open' }, true);
  x.space.open('');
  await settle();
  x.space.open(address, question);
  await settle();
  const look = () => x.space.open(address, question)!;
  look();
  const change = async (work: () => void) => {
    const [asked, sent] = [x.asked.length, x.sent];
    work();
    await settle(LOOK);
    const t = look();
    await settle();
    return { ids: ids(t), count: textOf(t, 'COUNT'), asked: x.asked.slice(asked).map((a) => a.query), sent: x.sent - sent, tree: t };
  };
  return { x, look, change };
}

test('one record of a thousand changes: one is read', async () => {
  const { x, change } = await watched(1000);
  const { sent, tree } = await change(() => x.put('Topic', 't500', { title: 'Other' }));
  assert.equal(sent, 1);
  assert.equal(textOf(tree[3].find((r) => r[1] === 't500')!, 'title'), 'Other');
});

test('one comes and one goes: only they are read, and the count is right', async () => {
  const { x, change } = await watched(500);
  const came = await change(() => x.put('Topic', 'new', { title: 'New', state: 'open' }));
  assert.deepEqual([came.ids[0], came.count, came.sent], ['new', '501', 1]);
  const gone = await change(() => x.drop('t7'));
  assert.deepEqual([gone.ids.includes('t7'), gone.count, gone.sent], [false, '500', 0]);
});

test('a change moves a record in the order asked for, and in and out of what fits', async () => {
  const { x, change } = await watched(30, page(0, 50, where('state', 'open'), sort('title')));
  assert.equal((await change(() => x.put('Topic', 't20', { title: 'A first one' }))).ids[0], 't20');
  assert.equal((await change(() => x.put('Topic', 't20', { state: 'done' }))).ids.length, 29);
  const back = await change(() => x.put('Topic', 't20', { state: 'open', title: 'Topic 0004b' }));
  assert.deepEqual([back.ids.indexOf('t20'), back.count], [5, '30']);
});

test('the first ten of many: who takes the place at the end is asked for', async () => {
  const { x, change } = await watched(200, page(0, 10, sort('title')));
  const out = await change(() => x.put('Topic', 't3', { title: 'Z' }));
  assert.deepEqual([out.ids.length, out.ids.at(-1), out.count], [10, 't10', '200']);
  // One beyond the end that changes is of no interest but for itself.
  const far = await change(() => x.put('Topic', 't150', { title: 'Y' }));
  assert.deepEqual([far.ids.at(-1), far.asked.every((q) => q.where)], ['t10', true]);
  const none = await change(() => x.put('Topic', 't160', { weight: 5 }));
  assert.equal(none.asked.length, 0, 'nobody looks at it, and it decides nothing');
});

test('a list of a node is followed from the node', async () => {
  const x = new Executor();
  for (const p of ['mira', 'lev']) x.put('Person', p, { name: p }, true);
  x.put('Topic', 'roof', { title: 'Roof', people: ['mira'] }, true);
  x.space.open('');
  await settle();
  const ask = n('ASK', null, n('TIE', null, ['NODE', 'roof', true, []], n('LIST', 'people')));
  x.space.open('Person', ask);
  await settle();
  x.space.open('Person', ask);
  x.rows.get('roof')!.people = ['mira', 'lev'];
  x.tell('roof', 'people', 'lev');
  await settle(LOOK);
  assert.deepEqual(ids(x.space.open('Person', ask)).sort(), ['lev', 'mira']);
});

test('after a gap all is asked for again', async () => {
  const { x, look } = await watched(20);
  x.put('Topic', 't5', { title: 'While away' }, true);
  x.put('Topic', 'new', { title: 'New' }, true);
  const [since] = x.space.changes(0);
  x.gap();
  await settle(LOOK);
  assert.ok(x.space.changes(since)[1].some(([address]) => address === ''));
  look();
  await settle();
  const t = look();
  assert.equal(ids(t).length, 21);
  assert.equal(textOf(t[3].find((r) => r[1] === 't5')!, 'title'), 'While away');
});

test('what nobody looks at is asked for once more at most, and shown as it was until it is there', async () => {
  const { x, look } = await watched(20);
  for (let i = 0; i < 4; i++) {
    x.put('Topic', 't5', { title: `Turn ${i}` });
    await settle(LOOK);
  }
  const asked = x.asked.length;
  x.put('Topic', 't5', { title: 'Last' });
  await settle(LOOK);
  assert.equal(x.asked.length, asked);
  assert.equal(has(look(), 'PENDING'), false);
  await settle();
  assert.equal(textOf(look()[3].find((r) => r[1] === 't5')!, 'title'), 'Last');
});

test('who comes back after a while finds it as it was, and only what changed meanwhile is read', async () => {
  const { x, look } = await watched(300);
  for (let i = 0; i < 3; i++) (x.put('Topic', `t${i}`, { title: `Meanwhile ${i}` }), await settle(LOOK));
  x.drop('t9');
  x.put('Topic', 'new', { title: 'New' });
  await settle(LOOK);
  const [asked, sent] = [x.asked.length, x.sent];
  assert.equal(has(look(), 'PENDING'), false, 'it is there at once');
  await settle();
  const t = look();
  assert.deepEqual([ids(t).includes('t9'), ids(t)[0], textOf(t, 'COUNT'), textOf(t[3].find((r) => r[1] === 't2')!, 'title')], [false, 'new', '300', 'Meanwhile 2']);
  assert.ok(x.sent - sent <= 8 && x.asked.length - asked <= 4, `${x.sent - sent} rows in ${x.asked.length - asked} questions`);
});

test('records nobody looks at are let go; and with too much in all the spaces, one nobody is in is not watched any more', async () => {
  const { x } = await watched(100);
  for (let i = 0; i < 60; i++) x.space.open('Topic', page(i, 2));
  await settle();
  const { after: was, most } = REST;
  REST.after = 0;
  x.put('Topic', 't1', { title: 'x' });
  await settle(LOOK);
  assert.ok(x.space.held.answers <= 40, String(x.space.held.answers));
  await settle(1100);
  assert.equal(x.watched(), 1, 'there is room for it');
  REST.most = 0;
  // The page looks for that only when something changes: without a change nothing grows.
  (x.space as unknown as { swept: number }).swept = 0;
  x.put('Topic', 't1', { title: 'y' });
  await settle(LOOK + 1100);
  assert.deepEqual(x.space.held, { records: 0, answers: 0, log: 0, watched: false });
  assert.equal(x.watched(), 0);
  Object.assign(REST, { after: was, most });
  // The next one finds it as at the start.
  assert.deepEqual(x.space.changes(0)[1].map(([a]) => a), ['']);
  x.space.open('Topic', page(0, 3));
  await settle();
  x.space.open('Topic', page(0, 3));
  await settle();
  assert.equal(ids(x.space.open('Topic', page(0, 3))).length, 3);
  assert.equal(x.watched(), 1);
});

test('a log keeps the latest, and the answers to tickets for longer', () => {
  const log = new Log(10);
  const now = (a: string) => n('RECORD', a);
  log.push({ address: 'a', last: n('LAST', null, n('TICKET', 1)) });
  for (let i = 0; i < 100; i++) log.push({ address: `r${i}` });
  assert.ok(log.length <= 20);
  const [next, list] = log.since(0, now);
  assert.equal(next, 101);
  assert.deepEqual(list.map(([a, t]) => `${a} ${t?.[0]}`), ['a LAST', ' SPACE']);
  log.push({ address: 'b' }, { address: 'b' }, { address: 'c', gone: 'Topic' });
  assert.deepEqual(log.since(next, now)[1], [['b', n('RECORD', 'b')], ['c', null, 'Topic']]);
  assert.deepEqual(log.since(Infinity, now)[1], []);
});
