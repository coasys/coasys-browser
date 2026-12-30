/** Kinds that carry no mark of their own: what is of one is known by the field it can not be without, as the kinds of We's conversations. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textOf } from '../src/engine/tree';
import { act, Executor, ids, LOOK, NS, settle, SHAPES } from './executor';

const text = (name: string, need = false) => ({ path: NS + name, name, datatype: 'xsd#string', writable: true, max_count: 1, ...(need ? { min_count: 1 } : {}) });
/** A place with one thread in it that somebody looks at. */
async function place() {
  const x = new Executor();
  x.shapes = [...SHAPES, { name: 'Thread', cls: `${NS}Thread`, parents: [], abstract: false, properties: [text('title', true), text('summary')] }];
  x.put('Thread', 'a', { title: 'A' }, true);
  x.space.open('');
  await settle();
  const look = (): [string[], string | undefined] => {
    const count = x.space.open('')![3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === 'Thread');
    return [ids(x.space.open('Thread')).sort(), count && textOf(count, 'COUNT')];
  };
  for (let i = 0; i < 3; i++) look(), await settle();
  assert.deepEqual(look(), [['a'], '1']);
  return { x, look, over: () => (x.space as unknown as { sent: { clear(): void } }).sent.clear() };
}

test('what I made stays when the page lets go of its own word for it, though its record was read before its news', async () => {
  const { x, look, over } = await place();
  const id = String(x.space.act(act('Thread', 'create', { title: 'B' }))[1]);
  await settle(5);
  x.space.open(id);
  await settle(LOOK);
  look();
  await settle(LOOK);
  // Ten seconds later in the page.
  over();
  assert.deepEqual(look(), [['a', id].sort(), '2']);
  x.space.dispose();
});

test('what somebody else made comes in, though its record was read by an earlier part of its news', async () => {
  const { x, look } = await place();
  x.put('Thread', 'b', { title: 'B', summary: 'S' }, true);
  x.tell('b', 'summary', 'S');
  x.space.open('b');
  await settle(LOOK);
  x.tell('b', 'title', 'B');
  await settle(LOOK);
  look();
  await settle(LOOK);
  assert.deepEqual(look(), [['a', 'b'], '2']);
  x.space.dispose();
});

test('what somebody else took away goes, and is not counted', async () => {
  const { x, look } = await place();
  x.rows.delete('a');
  x.link({ source: 'a', predicate: `${NS}title`, target: 'A', gone: true });
  await settle(LOOK);
  look();
  await settle(LOOK);
  assert.deepEqual(look(), [[], '0']);
  x.space.dispose();
});

test('another title of one that is listed is read by its name, and nothing is counted again', async () => {
  const { x, look } = await place();
  const before = x.asked.length;
  x.put('Thread', 'a', { title: 'New' }, true);
  x.link({ source: 'a', predicate: `${NS}title`, target: 'A', gone: true });
  x.link({ source: 'a', predicate: `${NS}title`, target: 'New' });
  await settle(LOOK);
  look();
  await settle(LOOK);
  assert.deepEqual(look(), [['a'], '1']);
  assert.equal(textOf(x.space.open('Thread')![3].find((r) => r[1] === 'a')!, 'title'), 'New');
  assert.ok(x.asked.slice(before).every((q) => JSON.stringify(q.query.where)?.includes('"a"')), JSON.stringify(x.asked.slice(before)));
  x.space.dispose();
});
