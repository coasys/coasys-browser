import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readDescription } from '../src/kinds/describe';
import { MemorySpace } from '../src/workspace/memory';
import { titleOf } from '../src/kinds/names';
import { SPOTS } from '../src/map/spots';
import { part, textOf, type Tree } from '../src/engine/tree';
import { held, plain, Undo } from '../src/panels/undo';
import { tree } from './text';

const PLACE = `NEIGHBOURHOOD plot
  NAME "Plot"
  ME did:me
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place, VALUE delete )
    SHAPE ( NAME Aim, PROPERTY ( NAME title, TYPE string, REQUIRED ), PROPERTY ( NAME how, TYPE string, ONE_OF ( VALUE red, VALUE green ) ), RELATION ( NAME needs, SHAPE Aim, MANY ) )
    SHAPE ( NAME Slip, PROPERTY ( NAME text, TYPE string, REQUIRED ), RELATION ( NAME on, SHAPE Aim ) )
    FLOW ( NAME Going, FOR Slip, STATE ( NAME open ), STATE ( NAME shut ), TRANSITION ( NAME close, FROM open, TO shut ), TRANSITION ( NAME reopen, FROM shut, TO open ) )
  GROUP ( OF Aim, RECORD goal ( title "The roof is dry", GROUP ( NAME needs, REF <one> ), BY did:me, AT "2026-01-01" ), RECORD one ( title "The ladder is mended", how red, BY did:you, AT "2026-01-02" ) )
`;
function place() {
  const space = new MemorySpace(tree(PLACE.replace('REF <one>', 'COUNT 0').replace(', COUNT 0', '')));
  const said: string[] = [];
  const act = (address: string, name: string, values: Record<string, unknown>): Tree => {
    const leaf = (s: string, v: unknown): Tree => [s, v as Tree[1], false, []];
    return space.act(['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', address), leaf('ARG', name), ['ARG', null, false, [['OBJECT', null, false, Object.entries(values).map(([k, v]): Tree => ['ENTRY', null, false, [leaf('NAME', k), Array.isArray(v) ? ['LIST', null, false, v.map((x) => leaf('VALUE', x))] : leaf('VALUE', v)]])]]]]]]]);
  };
  const open = (address: string) => space.open(address);
  const undo: Undo = new Undo({
    open: (_, a) => open(a), send: (_, a, name, values) => act(a, name, values),
    answerTo: async (_, r) => (r[0] === 'RECEIPT' ? { label: '', state: 'done', text: 'done' } : { label: '', state: 'refused', text: textOf(r, 'WHAT') ?? '' }),
    name: (_, a) => { const t = open(a); return t?.[0] === 'RECORD' ? titleOf(t) : ''; },
    fields: (_, a) => readDescription(space.open(a, ['DESCRIBE', null, false, []]))?.fields.map((f) => f.name) ?? [],
    field: (_, __, f) => ({ label: f, ...(f === 'title' ? { is: 'name' as const } : f === 'how' ? { is: 'choice' as const } : {}), word: (v) => v }),
    hangs: (_, a) => (space.open('Slip')?.[3] ?? []).filter((r) => r[0] === 'RECORD' && textOf(r, 'on') === a).length,
    changed: () => {}, deleted: (_, s) => said.push(s.title),
  });
  const has = (id: string, field: string) => { const t = open(id); return t && held(t, field); };
  return { space, act, open, undo, said, has };
}
const S = 'plot';
const settled = () => new Promise((ok) => setTimeout(ok, 5));

test('step by step: words, a colour, one that was made, and all of it again', async () => {
  const { undo, has, open } = place();
  undo.send(S, 'one', 'edit', { title: 'The ladder stands' });
  undo.send(S, 'one', 'edit', { how: 'green' });
  const made = String(undo.send(S, 'Aim', 'create', { title: 'It has a rope' })[1]);
  await settled();
  assert.equal(undo.top(S)?.title, 'It has a rope made');
  await undo.undo(S);
  assert.equal(open(made), null);
  assert.equal(undo.top(S)?.title, 'The ladder stands set to green');
  await undo.undo(S);
  assert.equal(has('one', 'how'), 'red');
  assert.equal(undo.top(S)?.title, 'The ladder stands renamed');
  await undo.undo(S);
  assert.equal(has('one', 'title'), 'The ladder is mended');
  assert.equal(undo.top(S), undefined);
  assert.equal(await undo.undo(S), undefined);
  for (let i = 0; i < 3; i++) assert.equal((await undo.redo(S))?.no, undefined);
  assert.equal(has('one', 'title'), 'The ladder stands');
  assert.equal(has(made, 'title'), 'It has a rope', 'under the same address, so what names it still does');
  assert.equal(undo.next(S), undefined);
});
test('pressed three times at once, three steps go, one after the other', async () => {
  const { undo, has } = place();
  for (const title of ['a', 'b', 'c']) undo.send(S, 'one', 'edit', { title });
  await Promise.all([undo.undo(S), undo.undo(S), undo.undo(S)]);
  assert.equal(has('one', 'title'), 'The ladder is mended');
});
test('what somebody else changed since stays, and it is said; the step before it can still go', async () => {
  const { undo, act, has } = place();
  undo.send(S, 'one', 'edit', { how: 'green' });
  undo.send(S, 'one', 'edit', { title: 'Mine' });
  act('one', 'edit', { title: 'Theirs' });
  const how = await undo.undo(S);
  assert.match(how!.no!, /changed by somebody else/);
  assert.equal(has('one', 'title'), 'Theirs');
  assert.equal((await undo.undo(S))?.no, undefined);
  assert.equal(has('one', 'how'), 'red');
});
test('one I made stays when somebody changed it, or hung something on it', async () => {
  const { undo, act, open } = place();
  const [a, b] = ['x', 'y'].map((title) => String(undo.send(S, 'Aim', 'create', { title })[1]));
  await settled();
  act(b!, 'edit', { how: 'red' });
  act('Slip', 'create', { text: 'look', on: a });
  assert.match((await undo.undo(S))!.no!, /changed by somebody else/);
  assert.match((await undo.undo(S))!.no!, /Something hangs on/);
  assert.ok(open(a!) && open(b!));
}, );
test('a delete is said, and can be taken back for ten seconds only', async (t) => {
  const { undo, said, has, open } = place();
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  undo.send(S, 'one', 'delete', {});
  await settled();
  assert.deepEqual(said, ['The ladder is mended deleted']);
  assert.equal(open('one'), null);
  await undo.undo(S);
  assert.equal(has('one', 'title'), 'The ladder is mended');
  assert.equal(textOf(open('one')!, 'BY'), 'did:you', 'it is still from who made it');
  undo.send(S, 'one', 'delete', {});
  await settled();
  t.mock.timers.tick(10_001);
  assert.equal(undo.top(S), undefined);
});
test('several sendings are one step, taken back whole; one that fails leaves nothing behind', async () => {
  const { undo, has } = place();
  assert.equal(await undo.together('moved below', S, async () => (await undo.does(S, 'goal', 'needs.put', { needs: 'one' })) || undo.does(S, 'one', 'edit', { how: 'green' })), '');
  assert.deepEqual(has('goal', 'needs'), ['one']);
  assert.equal(undo.top(S)?.title, 'moved below');
  await undo.undo(S);
  assert.deepEqual([plain(has('goal', 'needs')), has('one', 'how')], ['[]', 'red']);
  assert.match(await undo.together('no', S, async () => (await undo.does(S, 'goal', 'needs.put', { needs: 'one' })) || undo.does(S, 'one', 'edit', { how: 'blue' })), /one of/);
  assert.equal(plain(has('goal', 'needs')), '[]');
  assert.equal(undo.top(S), undefined);
});
test('a spot goes back to where it was, or nowhere; and not when somebody else put it elsewhere', async () => {
  const { undo, act, open } = place();
  const at = () => { const s = open(SPOTS)![3].find((x) => x[0] === 'SPOT'); return s && [part(s, 'X')![1], part(s, 'Y')![1]]; };
  undo.called('The roof is dry moved', () => undo.send(S, SPOTS, 'spots', { in: 'round', node: ['goal'], x: [0.1], y: [0.2] }));
  undo.send(S, SPOTS, 'spots', { in: 'round', node: ['goal'], x: [0.3], y: [0.2] });
  await undo.undo(S);
  assert.deepEqual(at(), [0.1, 0.2]);
  assert.equal(undo.top(S)?.title, 'The roof is dry moved');
  await undo.undo(S);
  assert.equal(at(), undefined);
  await undo.redo(S);
  assert.deepEqual(at(), [0.1, 0.2]);
  act(SPOTS, 'spots', { in: 'round', node: ['goal'], x: [-0.4], y: [0] });
  assert.match((await undo.undo(S))!.no!, /changed by somebody else/);
  assert.deepEqual(at(), [-0.4, 0]);
});
test('a step of a flow goes back where a step leads back', async () => {
  const { undo, open } = place();
  const id = String(undo.send(S, 'Slip', 'create', { text: 'x' })[1]);
  undo.send(S, id, 'Going.close', {});
  assert.equal(textOf(part(open(id)!, 'RUN')!, 'STATE'), 'shut');
  assert.equal((await undo.undo(S))?.title, 'x: close');
  assert.equal(textOf(part(open(id)!, 'RUN')!, 'STATE'), 'open');
});
test('something new ends what could be done again', async () => {
  const { undo } = place();
  undo.send(S, 'one', 'edit', { title: 'a' });
  await undo.undo(S);
  assert.ok(undo.next(S));
  undo.send(S, 'one', 'edit', { title: 'b' });
  assert.equal(undo.next(S), undefined);
});
