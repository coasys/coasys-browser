/** Levels over spaces that are nothing but trees: where things stand, what is beside and what is inside, and whose word counts. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Levels, split } from '../src/levels';
import { MemorySpace } from '../src/memory';
import { node as n, type Tree } from '../src/tree';
import { data, tree } from './text';

/** So many tasks: every fourth begins something, and the next three are each part of the one before. */
const crowd = (many: number, more = '') => `NEIGHBOURHOOD crowd
  NAME "Crowd"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place )
    SHAPE
      NAME Job
      LABEL "job"
      ARRANGE ( MODE tree, FOLLOW ( REL Job.of, DEPTH 1 )${more} )
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME of, SHAPE Job )
  GROUP
    OF Job
${Array.from({ length: many }, (_, i) => `    RECORD j${i} ( title "Job ${i}"${i % 4 ? `, of <j${i - 1}>` : ''}, AT 2026-01-01T${String(9999 - i).padStart(4, '0')} )`).join('\n')}
`;
function levels(text: string, store = new Map<string, string>()) {
  const space = new MemorySpace(tree(text));
  const act = (address: string, name: string, values: Record<string, Tree[1]>) => space.act(n('EMIT', null, n('OP', 'act', n('ARG', address), n('ARG', name), n('ARG', null, n('OBJECT', null, ...Object.entries(values).map(([k, v]) => n('ENTRY', null, n('NAME', k), n('VALUE', v))))))));
  const look = new Set<() => void>();
  const all = new Levels({ open: (_, a, ask) => space.open(a, ask), send: (_, a, name, v) => { const r = act(a, name, v as Record<string, Tree[1]>); for (const f of look) f(); return r; }, answerTo: async () => ({ label: '', state: 'done', text: '' }), watch: (_, f) => (look.add(f), () => look.delete(f)) },
    { start: [{ id: 's|' }], sources: ['s'], copies: 0, forSpaces: [], fits: () => undefined, asks: () => [], store: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) } });
  return { all, act: (...a: Parameters<typeof act>) => { const r = act(...a); for (const f of look) f(); return r; }, store, space };
}
const at = (l: Levels, level: string, id: string) => { const x = l.links(level).find((k) => k.child === id); return x && [x.x, x.y]; };
const jobs = (l: Levels) => l.links('s|Job').map((x) => x.child).filter((c) => /\|j\d+$/.test(c)).length;

test('beside so deep, and the rest inside, with 40 of 600 at once', () => {
  const seen: Record<number, number> = {};
  for (const depth of [0, 1, 2, 3]) {
    const { all } = levels(crowd(600, ', ROOM 40').replace('DEPTH 1', `DEPTH ${depth}`));
    const t0 = performance.now();
    seen[depth] = jobs(all);
    assert.ok(performance.now() - t0 < 400);
    assert.ok(all.links('s|Job').some((l) => l.child === 's|Job@40'), 'the others are one circle');
    assert.equal(all.label('s|Job@40').name, '41 to 80');
    assert.equal(all.lines('s|Job').length, seen[depth] - 10);
  }
  assert.deepEqual(seen, { 0: 10, 1: 20, 2: 30, 3: 40 });
});

test('a handle puts what belongs to a thing beside it or into it, for me', () => {
  const { all, store } = levels(crowd(12).replace('DEPTH 1', 'DEPTH 0'));
  assert.deepEqual([jobs(all), all.kids('s|Job', 's|j0')], [3, { n: 1, beside: false }]);
  const was = at(all, 's|Job', 's|j4');
  all.toggle('s|Job', 's|j0');
  assert.deepEqual([jobs(all), all.kids('s|Job', 's|j0'), all.lines('s|Job')], [4, { n: 1, beside: true }, [['s|j0', 's|j1']]]);
  assert.deepEqual(at(all, 's|Job', 's|j4'), was, 'nobody else moved');
  assert.match([...store.values()].join(), /"beside":\{"j0":true\}/);
  all.toggle('s|Job', 's|j0');
  assert.equal(jobs(all), 3);
  all.arrived(['home', 's|', 's|Job', 's|j0']);
  assert.ok(all.links('s|j0').some((l) => split(l.child).address === 'in:Job.of=j0'), 'inside it is a group of its own');
});

test('a place somebody chose is for all; mine is over it; and it can be given back', () => {
  const { all, act, store } = levels(crowd(8));
  all.links('s|Job');
  all.move('s|Job', 's|j0', [0.2, 0.1]);
  assert.deepEqual(at(all, 's|Job', 's|j0'), [0.2, 0.1]);
  assert.equal([...store.values()].join().includes('j0'), false, 'the space keeps it, not this device');
  act('Job', 'place', { node: 'j0', x: -0.2, y: 0.1 });
  assert.deepEqual(at(all, 's|Job', 's|j0'), [-0.2, 0.1], 'somebody else moved it');
  all.setOnly('s|Job', true);
  all.move('s|Job', 's|j0', [0.1, 0.3]);
  act('Job', 'place', { node: 'j0', x: 0.3, y: -0.1 });
  assert.deepEqual(at(all, 's|Job', 's|j0'), [0.1, 0.3], 'mine counts for me');
  all.setOnly('s|Job', false);
  assert.deepEqual(at(all, 's|Job', 's|j0'), [0.3, -0.1]);
});

test('nothing arranges itself again: tidy up does, and can be taken back', () => {
  const { all, act } = levels(crowd(9));
  const was = all.links('s|Job').map((l) => [l.child, l.x, l.y]);
  for (let i = 0; i < 3; i++) act('Job', 'create', { title: `New ${i}` });
  const now = new Map(all.links('s|Job').map((l) => [l.child, [l.x, l.y]]));
  for (const [id, x, y] of was) assert.deepEqual(now.get(id as string), [x, y]);
  all.tidy('s|Job');
  assert.notDeepEqual(all.links('s|Job').filter((l) => now.has(l.child)).map((l) => [l.x, l.y]), [...now.values()]);
  all.untidy('s|Job');
  assert.deepEqual(new Map(all.links('s|Job').map((l) => [l.child, [l.x, l.y]])), now);
});

test('the level says how it is arranged over what its kind says, and I over that', () => {
  const { all } = levels(crowd(12));
  assert.deepEqual([all.arrangement('s|Job')!.mode, all.arrangement('s|Job')!.depth], ['tree', 1]);
  all.setArrange('s|Job', { MODE: 'grow', DEPTH: 3 });
  assert.deepEqual([all.arrangement('s|Job')!.mode, jobs(all)], ['grow', 12]);
  all.setOnly('s|Job', true);
  all.setArrange('s|Job', { MODE: 'circles' });
  assert.deepEqual([all.arrangement('s|Job')!.mode, all.arrangement('s|Job')!.only], ['circles', true]);
  all.setOnly('s|Job', false);
  assert.equal(all.arrangement('s|Job')!.mode, 'grow');
});

test('where the place can not keep it, it is only for me', () => {
  const { all, store } = levels(data('shelf'));
  assert.equal(all.arrangement('s|Book')!.can, false);
  all.links('s|Book');
  all.move('s|Book', 's|b-knots', [0.2, 0.2]);
  assert.match([...store.values()].join(), /b-knots/);
  const again = levels(data('shelf'), store).all;
  assert.deepEqual(at(again, 's|Book', 's|b-knots'), [0.2, 0.2], 'and it is there the next time');
});
