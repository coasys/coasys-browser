import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe as described } from '../src/kinds/describe';
import { MemorySpace } from '../src/workspace/memory';
import { ByTime, columnsOf, facetsOf, fits, Group, isOn, type Lens, NONE, PAGE, question, relsOf, type Sift } from '../src/panels/things';
import { node as n, part, textOf, type Tree } from '../src/engine/tree';
import { data, tree } from './text';

const hall = () => new MemorySpace(tree(data('hall')));
const lens = (s: { open(a: string, ask?: Tree): Tree | null }): Lens => ({ open: (_, a, ask) => s.open(a, ask), person: (_, d) => d, idOf: (_, a) => `s|${a}` });
const group = (s: MemorySpace, kind: string) => { const g = described((a, ask) => s.open(a, ask), kind)!; const d = g.each ?? g; return new Group(lens(s), 's', kind, d.label, 0, undefined, d); };
const rows = (g: Group) => Array.from({ length: g.lines() }, (_, i) => { const l = g.line(i)!; return `${'  '.repeat(l.deep)}${l.address}`; });
const sift = (s: Partial<Sift>): Sift => ({ ...NONE, ...s });

test('columns come from the description of the kind: state first, then what a glance is for, and never the name twice', () => {
  const s = hall();
  assert.deepEqual(group(s, 'Task').columns.map((c) => c.key), ['state', 'due', 'hours']);
  assert.deepEqual(group(s, 'Person').columns.map((c) => c.key), ['can']);
  const d = described((a, ask) => s.open(a, ask), 'Task')!.each!;
  assert.deepEqual(columnsOf({ ...d, fields: d.fields.map((f) => (f.name === 'who' ? { ...f, column: 1 } : f)) }).map((c) => c.key), ['who', 'state', 'due'], 'what the kind puts in front is in front');
  assert.deepEqual(relsOf(d), [{ kind: 'Task', field: 'part_of' }]);
});

test('what hangs on a thing opens under it, three levels deep, and nothing is in the list twice', () => {
  const s = hall();
  s.act(n('EMIT', null, n('OP', 'act', n('ARG', 'Task'), n('ARG', 'create'), n('ARG', null, n('OBJECT', null, n('ENTRY', null, n('NAME', 'title'), n('VALUE', 'Knots')), n('ENTRY', null, n('NAME', 'part_of'), n('VALUE', 't-hooks')))))));
  const g = group(s, 'Task');
  assert.deepEqual(rows(g), ['t-soup', 't-roof'], 'only what hangs on nothing is at the top');
  assert.deepEqual([g.count(), g.all(), g.line(1)!.kids], [2, 7, 3]);
  for (const a of ['t-roof', 't-sail', 't-hooks']) g.toggle(a), g.lines();
  assert.deepEqual(rows(g), ['t-soup', 't-roof', '  t-ladder', '  t-tiles', '  t-sail', '    t-hooks', '      hall-new-1']);
  assert.equal(g.indexOf('t-hooks'), 5);
  g.toggle('t-sail');
  assert.equal(g.lines(), 5);
});

test('a filter leaves out what does not fit, wherever it hangs, and says how many of how many', () => {
  const g = group(hall(), 'Task');
  g.sift(sift({ text: 'sail' }));
  assert.deepEqual([rows(g), g.count(), g.all()], [['t-sail', 't-hooks'], 2, 6]);
  g.sift(sift({ state: 'finished' }));
  assert.deepEqual(rows(g), ['t-sail', 't-hooks']);
  g.sift(sift({ by: 'did:tl:asha' }));
  assert.deepEqual(rows(g), ['t-soup', 't-ladder']);
  g.sift(sift({ kind: 'Poll' }));
  assert.equal(g.count(), 0);
  g.sift(NONE);
  assert.equal(g.count(), 2);
  assert.equal(isOn(NONE), false);
});

test('sorted by a head, down and up, those without a value last', () => {
  const g = group(hall(), 'Task');
  g.sift(sift({ text: 'o' }));
  g.sortBy({ key: 'hours', down: true });
  const down = rows(g);
  g.sortBy({ key: 'hours', down: false });
  const up = rows(g);
  assert.equal(down[0], 't-roof');
  assert.equal(down.at(-1), 't-soup');
  assert.equal(up.at(-1), 't-soup');
  assert.equal(up.at(-2), 't-roof');
  g.sortBy({ key: 'name', down: false });
  assert.equal(rows(g)[0], 't-ladder');
});

/** A source that answers whole questions itself, page by page, and counts what it is asked. */
function many(of: number, how: { left?: string[]; partial?: number } = {}) {
  const asked: Tree[] = [];
  const all = Array.from({ length: of }, (_, i): Tree => n('RECORD', `r${i}`, n('OF', 'Job'), n('title', `Job ${i}`), n('open', i % 2 === 0), n('BY', 'did:a'), n('AT', new Date(2e12 - i * 1000).toISOString())));
  const open = (address: string, ask?: Tree): Tree | null => {
    if (ask?.[0] === 'DESCRIBE') return n('DESCRIPTION', address, n('KIND', 'GROUP'), n('NAME', 'Job'), n('EACH', null, n('KIND', 'RECORD'), n('NAME', 'Job'), n('FIELD', null, n('NAME', 'title'), n('TYPE', 'string')), n('FIELD', null, n('NAME', 'open'), n('TYPE', 'boolean'))));
    if (ask) asked.push(ask);
    const [from, limit] = ['FROM', 'LIMIT'].map((w) => Number(part(ask!, w)?.[1] ?? 0));
    if (how.left && ['WHERE', 'TEXT', 'ORDER'].some((w) => part(ask!, w))) return n('GROUP', null, n('COUNT', how.partial ?? of), n('LEFT', null, ...how.left.map((v) => n('VALUE', v))), ...(how.partial ? [n('PARTIAL', how.partial)] : []), ...all);
    const text = textOf(ask!, 'TEXT');
    const list = text ? all.filter((r) => fits(r, sift({ text }))) : all;
    return n('GROUP', null, n('COUNT', list.length), n('FROM', from), ...(limit ? list.slice(from, from + limit) : []));
  };
  return { asked, open };
}
test('thousands of rows: only what is looked at is asked for, a page at a time', () => {
  const src = many(3000);
  const g = new Group(lens(src), 's', 'Job', 'job', 0, undefined, described(src.open, 'Job')!.each);
  assert.equal(g.lines(), 3000);
  g.line(5);
  g.line(1500);
  const pages = src.asked.map((a) => part(a, 'FROM')?.[1]);
  assert.deepEqual(pages, [0, 1500], `each once: ${pages}`);
  assert.ok(src.asked.every((a) => part(a, 'LIMIT')![1] === PAGE));
  g.sift(sift({ text: '99' }));
  assert.equal(g.count(), Array.from({ length: 3000 }, (_, i) => `${i}`).filter((x) => x.includes('99')).length);
  assert.equal(part(src.asked.at(-1)!, 'TEXT')![1], '99', 'the source is asked, not the page');
  assert.equal(g.within(), undefined);
});
test('what a source can not answer is worked out over what came, and it is said over how many', () => {
  const src = many(200, { left: ['text'], partial: 5000 });
  const g = new Group(lens(src), 's', 'Job', 'job', 0, undefined, described(src.open, 'Job')!.each);
  g.sift(sift({ text: 'job 19' }));
  assert.deepEqual([g.count(), g.within()], [11, 200]);
});
test('a question is written in the words of the port', () => {
  const d = described(many(1).open, 'Job')!.each!;
  const [where, order, text] = question(sift({ by: 'did:a', text: ' rope ', fields: { open: 'true' } }), { key: 'name', down: true }, d);
  assert.deepEqual(where[3][0][3].map((e) => [textOf(e, 'NAME'), part(e, 'VALUE')![1]]), [['author', 'did:a'], ['open', true]]);
  assert.deepEqual([textOf(order[3][0][3][0], 'NAME'), textOf(order[3][0][3][0], 'VALUE')], ['title', 'desc']);
  assert.equal(text[1], 'rope');
});
test('one list by time over all kinds, and what one can filter by', () => {
  const s = hall();
  const groups = ['Task', 'Poll', 'Word'].map((k) => group(s, k));
  const t = new ByTime(lens(s), 's', groups);
  assert.equal(t.count(), 9);
  assert.equal(t.line(0)!.address, 'w-2');
  t.sift(sift({ kind: 'Word' }));
  assert.equal(t.count(), 2);
  const people = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
  assert.deepEqual(facetsOf(groups, NONE, people).map((f) => f.key), ['kind', 'by', 'state']);
  assert.deepEqual(facetsOf([group(new MemorySpace(tree(data('notes'))), 'Subject')], NONE, []).map((f) => f.key), ['.done']);
});
