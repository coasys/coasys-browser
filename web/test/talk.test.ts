import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beginsAt, talkAt } from '../src/kinds/talk';
import { known } from '../src/ad4m/we';
import { Offers, type Shape } from '../src/kinds/shapes';
import { node as n, type Tree } from '../src/engine/tree';
import { act, Executor, has, LOOK, settle } from './executor';

const MESSAGE = 'https://coasys.org/sdna/talk#MessageShape';
const text = (name: string) => ({ path: `w://${name}`, name, datatype: 'xsd#string', writable: true, max_count: 1 });
const on = (target?: string) => ({ path: 'w://on', name: 'on', relation_kind: 'hasOne', max_count: 1, adder: [{}], ...(target ? { target_class_name: target } : {}) });
const kind = (name: string, properties: Shape['properties'], more: Partial<Shape> = {}): Shape => ({ name, cls: `w://${name}`, parents: [], abstract: false, properties, ...more });
const many = (name: string, path: string) => ({ path, name, relation_kind: 'hasMany', collection: true, adder: [{}] });
const LINE = known(kind('TextBlock', [{ path: 'flag', name: 'flag', has_value: 'we://TextBlock' }, text('text'), text('source'), many('responses', 'we://response')], { cls: 'we://TextBlock' }));
const LIST = known(kind('CollectionBlock', [{ path: 'flag', name: 'flag', has_value: 'we://CollectionBlock' }, text('kind'), text('mode'), text('textContent'), many('children', 'ad4m://has_child'), many('responses', 'we://response')], { cls: 'we://CollectionBlock' }));
const names = (t: Tree) => talkAt(t, [MESSAGE]).lines.map((l) => `${l.action.name}${l.may ? '' : ' (read)'}`);
const root = (...shapes: Shape[]) => ({ can: new Offers(new Map(shapes.map((s) => [s.name, s]))) });

test('a kind that comes later takes no talk away: what was a line by its form stays one', () => {
  const own = [kind('Topic', [text('title')]), kind('Message', [text('text'), on()]), kind('Step', [text('text'), on('Topic')])];
  const at = (shapes: Shape[]) => names(n('NEIGHBOURHOOD', 'x', root(...shapes).can.space()));
  const thing = (shapes: Shape[]) => names(n('RECORD', 'x', root(...shapes).can.record('Topic', 'x', '')));
  assert.deepEqual(at(own), ['Message.on']);
  assert.deepEqual(at([...own, LINE, LIST]), ['Message.on']);
  assert.deepEqual(thing([...own, LINE, LIST]), thing(own));
  // Where the space itself says which are messages, the others are none.
  const said = [own[0], { ...own[1], parents: [MESSAGE] }, own[2]];
  assert.deepEqual(thing(said), ['Message.on']);
});

test('who may only read sees the lines of others, and has none to write', () => {
  const [can] = [root(kind('Message', [text('text'), on()])).can.space()];
  assert.deepEqual(names(n('NEIGHBOURHOOD', 'x', n('SHOWS', null, ...can[3]))), ['Message.on (read)']);
});

const shared = async (shapes: Shape[], blind = false) => {
  const x = new Executor({ shared: true, blind });
  x.shapes = shapes;
  (x.space.handle as { state?: string }).state = 'SYNCED';
  x.space.open('');
  await settle(60);
  return x;
};
test('a space of We has a talk in its own collection, and one of its own only when it has none', async () => {
  const x = await shared([LINE, LIST]);
  const it = x.space.open('')!;
  assert.deepEqual(names(it), ['talk']);
  assert.equal(beginsAt(it, [MESSAGE]), undefined);
  const got = x.space.act(act('', 'talk', { text: 'Hello' }));
  await settle();
  assert.equal(got[0], 'RECEIPT');
  assert.deepEqual(x.writes.map((w) => [w.class, w.id === got[1] ? 'mine' : w.id, (w.parent as { id: string } | undefined)?.id]), [['we://CollectionBlock', 'coasys://talk', undefined], ['we://TextBlock', 'mine', 'coasys://talk']]);
  assert.equal((x.writes[1].values as { source: string }).source, 'typed');
  x.space.act(act('', 'talk', { text: 'Again' }));
  await settle();
  assert.equal(x.writes.length, 3, 'the collection is made once');
  assert.equal(x.space.act(act('', 'talk', {}))[0], 'REFUSAL', 'a line needs a text');
});

test('only a space that has all of its kinds here, and none for a talk, can be given them, and no view may ask for it', async () => {
  const x = await shared([]);
  const begin = beginsAt(x.space.open(''), [MESSAGE])!;
  assert.deepEqual([begin.kind, begin.guard], ['rules', 'rules']);
  x.space.act(act('', begin.name, {}));
  await settle(LOOK);
  assert.deepEqual(x.shapes.map((s) => s.cls).sort(), ['we://CollectionBlock', 'we://TextBlock']);
  const late = await shared([]);
  (late.space.handle as { state?: string }).state = 'LINK_LANGUAGE_INSTALLED_BUT_NOT_SYNCED';
  const it = late.space.open('')!;
  assert.equal(beginsAt(it, [MESSAGE]), undefined, 'what is in it may be on its way');
  assert.ok(has(it[3].find((c) => c[0] === 'SHOWS')!, 'PENDING'));
});

test('one can read a call from its record alone: that it is one is said, also to who may not write', async () => {
  const x = await shared([LINE, LIST], true);
  x.put('we://CollectionBlock', 'c://1', { kind: 'call', mode: 'feed' }, true);
  x.put('we://CollectionBlock', 'c://2', { kind: 'post', mode: 'document' }, true);
  x.space.open('c://1'), x.space.open('c://2');
  await settle(60);
  const [call, post] = ['c://1', 'c://2'].map((id) => x.space.open(id)!);
  assert.ok(has(call, 'TRANSCRIPT') && !has(post, 'TRANSCRIPT'));
  assert.deepEqual(names(call), ['CollectionBlock.children (read)']);
  assert.deepEqual(names(post), ['comment (read)'], 'nobody writes a line into a text of somebody else');
});

test('comments are not counted among the collections of a place, and the calls that are over are still said of the kind as a whole', async () => {
  const x = await shared([LINE, LIST]);
  (x.space as unknown as { found: object }).found = { mark: () => undefined, said: () => undefined, suggested: async () => new Map(), stop: () => {}, heard: () => {}, marks: new Map() };
  x.put('we://CollectionBlock', 'c://call', { kind: 'call', mode: 'feed' });
  x.put('we://CollectionBlock', 'c://comment', { kind: 'reply', textContent: 'Hm' });
  x.put('we://CollectionBlock', 'c://list', { kind: '', title: 'A list' });
  await settle(LOOK);
  x.space.open('CollectionBlock');
  await settle(60);
  const all = x.space.open('CollectionBlock')!;
  const value = (w: string) => all[3].find((c) => c[0] === w)?.[1];
  assert.deepEqual([value('COUNT'), value('HANGS'), value('CALLS')], [2, 1, 1]);
});

test('where only a chat was begun its kinds are talk: they are offered as no thing, and with a kind of We beside them they are things again', async () => {
  const inside = (x: Executor) => x.space.open('', n('DESCRIBE'))![3].filter((c) => c[0] === 'INSIDE').map((c) => [String(c[3][0][1]), c[3].filter((i) => i[0] === 'IS').map((i) => i[3].length)]);
  const makes = (x: Executor, name: string) => Boolean(x.space.open(name)?.[3].find((c) => c[0] === 'CAN')?.[3].some((a) => a[0] === 'ACTION'));
  const said = await shared([LINE, LIST, kind('Goal', [text('title')], { cls: 'we://bundle/plans/Goal' })]);
  await settle();
  assert.deepEqual(inside(said), [['TextBlock', [0]], ['CollectionBlock', [0]], ['Goal', []]]);
  assert.deepEqual(['TextBlock', 'CollectionBlock', 'Goal'].map((k) => makes(said, k)), [false, false, true]);
  said.put('we://bundle/plans/Goal', 'g', { title: 'All is well' });
  const offers = async (x: Executor, id: string) => { x.space.open(id); await settle(); return x.space.open(id)![3].find((c) => c[0] === 'CAN')?.[3].filter((c) => c[3].some((i) => i[0] === 'KIND' && i[1] === 'add')).map((c) => String(c[3].find((i) => i[0] === 'OF')?.[1])) ?? []; };
  assert.deepEqual(await offers(said, 'g'), [], 'and none of them is offered at a thing');
  const we = await shared([LINE, LIST, kind('TaskBlock', [text('title')], { cls: 'we://TaskBlock' })]);
  await settle();
  assert.deepEqual(['TextBlock', 'CollectionBlock', 'TaskBlock'].map((k) => makes(we, k)), [true, true, true]);
});

test('whatever kinds a shared place has taken, a chat and a call can be begun in it', async () => {
  const x = await shared([kind('Goal', [text('title')], { cls: 'we://bundle/plans/Goal' })]);
  const begin = beginsAt(x.space.open(''), [MESSAGE]);
  assert.ok(begin, 'a chat');
  assert.equal(beginsAt(x.space.open(''), ['https://coasys.org/sdna/talk#CallShape'])?.name, begin.name, 'and a call, by the same action');
  x.space.act(act('', begin.name, {}));
  await settle(LOOK);
  assert.deepEqual(x.shapes.map((s) => s.cls).sort(), ['we://CollectionBlock', 'we://TextBlock', 'we://bundle/plans/Goal']);
});
