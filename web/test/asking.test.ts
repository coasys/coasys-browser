import assert from 'node:assert/strict';
import { test } from 'node:test';
import { queryOf } from '../src/ad4m/ask';
import { RETRY, WHOLE } from '../src/ad4m/space';
import { node as n, page, part, textOf, type Tree } from '../src/engine/tree';
import { Executor, has, ids, settle, SHAPES } from './executor';

type Plain = string | number | boolean | null | Plain[] | { [k: string]: Plain };
const value = (v: Plain): Tree => (Array.isArray(v) ? n('LIST', null, ...v.map(value)) : v && typeof v === 'object' ? n('OBJECT', null, ...Object.entries(v).map(([k, x]) => n('ENTRY', null, n('NAME', k), value(x)))) : n('VALUE', v));
const where = (w: Plain) => n('WHERE', null, value(w));
const order = (o: Plain) => n('ORDER', null, value(o));
const ask = (...parts: Tree[]) => n('ASK', null, ...parts);
const [TOPIC] = SHAPES;

test('a question as AD4M takes it', () => {
  const q = (...parts: Tree[]) => { const { where, order, left } = queryOf(ask(...parts), TOPIC); return { where, order: order.map((o) => o.join(' ')).join(), left }; };
  const time = 'timestamp DESC';
  assert.deepEqual(q(where({ state: 'open', weight: { gt: 3 } }), order({ title: 'asc' })), { where: { state: 'open', weight: { gt: 3 } }, order: `title ASC,${time}`, left: [] });
  assert.deepEqual(q(order({ createdAt: 'asc' })), { where: undefined, order: 'timestamp ASC', left: [] });
  assert.deepEqual(q(where({ state: { not: 'open' } })).where, { NOT: { state: 'open' } }, 'one without a state is not open either');
  assert.deepEqual(q(where({ state: { exists: false } })).where, { NOT: { state: { contains: '' } } });
  assert.deepEqual(q(where({ createdAt: { gt: '2026-01-01T00:00:00Z' } })).where, { createdAt: { gt: Date.parse('2026-01-01') } });
  assert.deepEqual(q(n('TEXT', 'roof')).where, { OR: [{ title: { contains: 'roof' } }, { state: { contains: 'roof' } }] });
  assert.deepEqual(q(where({ OR: [{ state: 'open' }, { title: { contains: 'x' } }] })).where, { OR: [{ state: 'open' }, { title: { contains: 'x' } }] });
});

test('what AD4M can not answer is left, and never sent as something else', () => {
  const left = (...parts: Tree[]) => { const q = queryOf(ask(...parts), TOPIC); return [q.left.join(), q.where]; };
  for (const w of [{ title: { startsWith: 'a' } }, { nothing: 'x' }, { people: 'x' }, { title: null }, { state: [] }, { weight: 'heavy' }, { title: { gt: 'a' } }, { OR: [{ state: 'open' }, { title: { endsWith: 'x' } }] }]) assert.deepEqual(left(where(w as Plain)), ['where', undefined], JSON.stringify(w));
  assert.deepEqual(left(order({ nothing: 'asc' })), ['order', undefined]);
});

async function many(count: number): Promise<Executor> {
  const x = new Executor();
  for (let i = 0; i < count; i++) x.put('Topic', `t${i}`, { title: `Topic ${String(i).padStart(4, '0')}`, state: i % 2 ? 'open' : 'done' }, true);
  x.space.open('');
  await settle();
  return x;
}
const answer = async (x: Executor, address: string, question?: Tree): Promise<Tree> => {
  if (has(x.space.open(address, question), 'PENDING')) await settle();
  return x.space.open(address, question)!;
};

test('the executor is asked for what is shown, and the count is of what fits', async () => {
  const x = await many(2400);
  const t = await answer(x, 'Topic', page(4, 3, where({ state: 'open' }), order({ title: 'asc' })));
  assert.deepEqual(ids(t), ['t9', 't11', 't13']);
  assert.equal(textOf(t, 'COUNT'), '1200');
  assert.equal(has(t, 'PARTIAL'), false);
  assert.equal(x.asked.at(-1)!.query.limit, 3);
});

test('no silent cut: more than the most is said, with how many there are', async () => {
  const x = await many(2400);
  const t = await answer(x, 'Topic');
  assert.equal(ids(t).length, WHOLE);
  assert.equal(textOf(t, 'PARTIAL'), '2400');
  assert.equal(ids(t)[0], 't2399', 'the newest are those that came');
  // The order can not be asked for: so neither can the first ten of it.
  const l = await answer(x, 'Topic', page(0, 10, order({ nothing: 'asc' })));
  assert.equal(part(l, 'LEFT')![3][0][1], 'order');
  assert.equal(ids(l).length, WHOLE);
  assert.equal(textOf(l, 'PARTIAL'), '2400');
  const few = await answer(await many(20), 'Topic', page(0, 10, order({ nothing: 'asc' })));
  assert.equal(has(few, 'PARTIAL'), false, 'all of them came');
});

test('records tied to one: by its list, or by a field of theirs', async () => {
  const x = new Executor();
  x.put('Person', 'mira', { name: 'Mira' }, true);
  x.put('Person', 'lev', { name: 'Lev' }, true);
  x.put('Topic', 'roof', { title: 'Roof', people: ['mira'] }, true);
  x.put('Comment', 'c', { text: 'yes', topic: 'roof' }, true);
  x.put('Comment', 'd', { text: 'no', topic: 'door' }, true);
  x.space.open('');
  await settle();
  const tie = (how: string, name: string) => ask(n('TIE', null, ['NODE', 'roof', true, []], n(how, name)));
  assert.deepEqual(ids(await answer(x, 'Person', tie('LIST', 'people'))), ['mira']);
  assert.deepEqual(ids(await answer(x, 'Comment', tie('FIELD', 'topic'))), ['c']);
  // The place the CAN names for what is added to it is the same question.
  assert.deepEqual(ids(await answer(x, 'in:Comment.topic=roof', page(0, 5))), ['c']);
  const none = await answer(x, 'Person', tie('LIST', 'nothing'));
  assert.equal(part(none, 'LEFT')![3][0][1], 'tie');
});

test('a question that failed is asked again by itself, after a rest that grows', async () => {
  const x = new Executor();
  x.put('Topic', 'a', { title: 'A' }, true);
  const was = { ...RETRY };
  Object.assign(RETRY, { first: 40, most: 100 });
  try {
    x.silent = true;
    // Somebody looks, and again whenever they are told that something changed, as the page does.
    let told = 0;
    let since = 0;
    const look = () => {
      if (x.told !== told) {
        told = x.told;
        const [next, list] = x.space.changes(since);
        since = next;
        if (!list.length) return;
      }
      for (const address of ['', 'Topic', 'a']) x.space.open(address);
    };
    look();
    const eye = setInterval(look, 2);
    await settle(30);
    assert.ok(has(x.space.open('Topic'), 'REFUSAL'));
    const early = x.asked.length;
    await settle(600);
    const asked = x.asked.length;
    // Four questions, a count of each shape and the answer: after 40, 120, 220, 320, … and not at every look.
    assert.ok(asked > early && asked <= 4 * 9, `asked ${asked} times`);
    x.silent = false;
    await settle(250);
    clearInterval(eye);
    assert.deepEqual(ids(x.space.open('Topic')), ['a']);
    assert.equal(textOf(x.space.open('')![3].find((g) => textOf(g, 'NAME') === 'Topic')!, 'COUNT'), '1');
    assert.equal(textOf(x.space.open('a')!, 'title'), 'A');
    // Nobody looks: nothing is asked for.
    const quiet = x.asked.length;
    await settle(250);
    assert.equal(x.asked.length, quiet);
  } finally {
    Object.assign(RETRY, was);
    x.space.dispose();
  }
});
