/** Levels over spaces that are nothing but trees: where things stand, what is beside and what is inside, and whose word counts. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Levels, split } from '../src/workspace/levels';
import { fieldOf, WIDE } from '../src/map/arrange';
import { MemorySpace } from '../src/workspace/memory';
import { node as n, part, type Tree } from '../src/engine/tree';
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
/** Where something stands, as parts of the level's width and height: that is how a place is kept. */
const at = (l: Levels, level: string, id: string, f = WIDE) => { const x = l.links(level).find((k) => k.child === id); return x && [x.x / f.w, x.y / f.h].map((v) => Math.round(v * 1e4) / 1e4); };
const put = (l: Levels, level: string, id: string, x: number, y: number) => l.move(level, id, [x * WIDE.w, y * WIDE.h]);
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
  all.arrived(['home', 's|', 's|Job']);
  assert.deepEqual([jobs(all), all.kids('s|Job', 's|j0')], [3, { n: 1, beside: false, more: 0 }]);
  const was = at(all, 's|Job', 's|j4');
  all.toggle('s|Job', 's|j0');
  assert.deepEqual([jobs(all), all.kids('s|Job', 's|j0'), all.lines('s|Job')], [4, { n: 1, beside: true, more: 0 }, [['s|j0', 's|j1']]]);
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
  put(all, 's|Job', 's|j0', 0.2, 0.1);
  assert.deepEqual(at(all, 's|Job', 's|j0'), [0.2, 0.1]);
  assert.equal([...store.values()].join().includes('j0'), false, 'the space keeps it, not this device');
  act('Job', 'place', { node: 'j0', x: -0.2, y: 0.1 });
  assert.deepEqual(at(all, 's|Job', 's|j0'), [-0.2, 0.1], 'somebody else moved it');
  all.setOnly('s|Job', true);
  put(all, 's|Job', 's|j0', 0.1, 0.1);
  // Beside who stood there: nobody makes room.
  const mine = at(all, 's|Job', 's|j0')!;
  assert.ok(Math.hypot(mine[0] - 0.1, mine[1] - 0.1) < 0.1);
  act('Job', 'place', { node: 'j0', x: 0.3, y: -0.1 });
  assert.deepEqual(at(all, 's|Job', 's|j0'), mine, 'mine counts for me');
  all.setOnly('s|Job', false);
  assert.deepEqual(at(all, 's|Job', 's|j0'), [0.3, -0.1]);
});

test('nothing arranges itself again: tidy up does, shows it first, moves few, and can be taken back', () => {
  const { all, act } = levels(crowd(12));
  all.arrived(['home', 's|', 's|Job']);
  const was = all.links('s|Job').map((l) => [l.child, l.x, l.y]);
  // Something in the middle goes, and three more come.
  for (let i = 0; i < 3; i++) act('Job', 'create', { title: `New ${i}` });
  const now = new Map(all.links('s|Job').map((l) => [l.child, [l.x, l.y]]));
  for (const [id, x, y] of was) assert.deepEqual(now.get(id as string), [x, y]);
  all.move('s|Job', 's|j4', [0.1, 0.15]);
  const plan = all.plan('s|Job');
  assert.ok(plan.pinned === 1 && !plan.moves.some((m) => m.child === 's|j4'), 'what was put somewhere stays');
  const before = new Map(all.links('s|Job').map((l) => [l.child, [l.x, l.y]]));
  all.tidy('s|Job');
  const after = new Map(all.links('s|Job').map((l) => [l.child, [l.x, l.y]]));
  assert.deepEqual([...after].filter(([id, p]) => JSON.stringify(p) !== JSON.stringify(before.get(id))).map(([id]) => id).sort(), plan.moves.map((m) => m.child).sort(), 'it does what it said, and no more');
  all.untidy('s|Job');
  assert.deepEqual(new Map(all.links('s|Job').map((l) => [l.child, [l.x, l.y]])), before);
});

test('the level says how it is arranged over what its kind says, and I over that', () => {
  const { all } = levels(crowd(12));
  assert.deepEqual([all.arrangement('s|Job')!.mode, all.arrangement('s|Job')!.depth], ['tree', 1]);
  all.setArrange('s|Job', { MODE: 'grow', DEPTH: 3 });
  assert.deepEqual([all.arrangement('s|Job')!.mode, jobs(all)], ['grow', 12]);
  all.setOnly('s|Job', true);
  all.setArrange('s|Job', { MODE: 'free' });
  assert.deepEqual([all.arrangement('s|Job')!.mode, all.arrangement('s|Job')!.only], ['free', true]);
  all.setOnly('s|Job', false);
  assert.equal(all.arrangement('s|Job')!.mode, 'grow');
});

test('where the place can not keep it, it is only for me', () => {
  const { all, store } = levels(data('shelf'));
  assert.equal(all.arrangement('s|Book')!.can, false);
  all.links('s|Book');
  put(all, 's|Book', 's|b-knots', 0.2, 0.2);
  const there = at(all, 's|Book', 's|b-knots')!;
  assert.ok(Math.hypot(there[0] - 0.2, there[1] - 0.2) < 0.1, 'there, or right beside who stood there');
  assert.match([...store.values()].join(), /b-knots/);
  const again = levels(data('shelf'), store).all;
  assert.deepEqual(at(again, 's|Book', 's|b-knots'), there, 'and it is there the next time');
});

// ---- what the reviews asked for ----

/** A group of cards by who made them and when, as one session has it: `order` is how they came over the line. */
const garden = (records: string[]) => `NEIGHBOURHOOD garden
  NAME "Garden"
  ME did:me
  MEMBER did:mira ( NAME "Mira" )
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place, VALUE delete )
    SHAPE
      NAME Job
      ARRANGE ( MODE grow, FOLLOW ( REL Job.of, DEPTH 1 ), SIZE ( BY count ) )
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME of, SHAPE Job )
  GROUP
    OF Job
${records.map((r) => `    ${r}`).join('\n')}
`;
const job = (n: number, more = '', by = 'did:mira', day = '2026-12-01') => `RECORD g${n} ( title "Job ${n}"${more}, BY ${by}, AT ${day}T10:${String(n).padStart(2, '0')}:00Z )`;
const picture = (l: Levels, f = WIDE) => Object.fromEntries(l.links('s|Job').map((x) => [x.child, [x.x / f.w, x.y / f.h].map((v) => v.toFixed(4)).join()]).sort());

test('two sessions, the same things in another order: the same picture for who comes in', () => {
  const list = Array.from({ length: 14 }, (_, i) => job(i, i % 5 ? `, of <g${i - (i % 5)}>` : ''));
  const [a, b] = [levels(garden(list)).all, levels(garden([...list].reverse())).all];
  for (const l of [a, b]) l.arrived(['home', 's|', 's|Job']);
  assert.deepEqual(picture(a), picture(b));
  // One of them saw half of it come while they looked.
  const { all, space } = levels(garden(list.slice(6)));
  all.arrived(['home', 's|', 's|Job']);
  picture(all);
  const late = new MemorySpace(tree(garden(list)));
  space.open = (address, ask) => late.open(address, ask);
  all.connect();
  picture(all);
  all.arrived(['home', 's|']);
  all.arrived(['home', 's|', 's|Job']);
  const [mine, theirs] = [picture(all), picture(a)];
  // Nico, 27 Dec: what somebody saw stays where it was, also after they left and came back. Whoever comes in for the first
  // time has the same picture as all the others who do, and Tidy up gives it to who was here before.
  const { all: seen } = levels(garden(list.slice(6)));
  seen.arrived(['home', 's|', 's|Job']);
  const at0 = picture(seen);
  for (const id of Object.keys(at0)) assert.equal(mine[id], at0[id], `${id} is where it was seen first`);
  all.tidy('s|Job');
  assert.deepEqual(picture(all), theirs, 'and after Tidy up it is the same for all');
});

test('a shared place is the same part of the level on a phone, and beside the same thing', () => {
  const text = garden(Array.from({ length: 8 }, (_, i) => job(i, i === 1 ? ', of <g0>' : '')));
  const wide = levels(text);
  wide.all.arrived(['home', 's|', 's|Job']);
  put(wide.all, 's|Job', 's|g5', 0.38, -0.36);
  const [parent] = wide.all.links('s|Job').filter((l) => l.child === 's|g0');
  wide.all.move('s|Job', 's|g1', [parent.x, parent.y + parent.d]);
  assert.match(JSON.stringify(wide.space.open('Job')), /"BESIDE","g0"/);
  const phone = levels(text).all;
  const f = fieldOf(390 - 30, 844 - 190);
  phone.setField(f);
  const like = wide.space.open.bind(wide.space);
  (phone as unknown as { port: { open: unknown } }).port.open = (_: string, a: string, ask?: Tree) => like(a, ask);
  // Inside at first on a phone: it was brought out by hand. (Brought out while one looks it takes a free place, for nobody moves.)
  phone.toggle('s|Job', 's|g0');
  phone.arrived(['home', 's|', 's|Job']);
  const by = (l: Levels, id: string) => l.links('s|Job').find((x) => x.child === id)!;
  assert.ok(by(phone, 's|g5').x > 0 && by(phone, 's|g5').y < -f.h * 0.25, 'upper right');
  const [p, k] = [by(phone, 's|g0'), by(phone, 's|g1')];
  assert.ok(k.y > p.y && Math.abs(k.x - p.x) < p.d, `below what it belongs to: ${JSON.stringify([phone.links('s|Job'), wide.space.open('Job')![3].find((c) => c[0] === 'PLACES')])}`);
  for (const l of phone.links('s|Job')) assert.ok(Math.abs(l.x) + l.d / 2 <= f.w / 2 + 1e-6, 'and all of it on the screen');
});

test('new is what was made since I was here; what is older and comes late says nothing; many are one line', () => {
  const store = new Map<string, string>();
  const day = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
  const old = [0, 1, 2].map((i) => job(i, '', 'did:mira', day(-9)));
  const go = (records: string[]) => { const l = levels(garden(records), store).all; l.arrived(['home', 's|', 's|Job']); l.links('s|Job'); return l; };
  const fresh = (l: Levels) => l.links('s|Job').filter((x) => l.label(x.child).fresh).map((x) => x.child);
  const first = go(old);
  assert.deepEqual([fresh(first), first.news('s|Job')], [[], 0], 'to who was never here nothing is new');
  first.arrived(['home']);
  const second = go([...old, job(3, '', 'did:mira', day(-8)), job(4, '', 'did:mira', day(1)), job(5, '', 'did:me', day(1))]);
  assert.deepEqual([fresh(second), second.news('s|Job')], [['s|g4'], 0], 'not the late one, and not my own');
  second.touch('s|g4');
  assert.deepEqual(fresh(second), []);
  const many = go([...old, ...Array.from({ length: 9 }, (_, i) => job(i + 10, '', 'did:mira', day(2)))]);
  assert.deepEqual([fresh(many), many.news('s|Job')], [[], 9]);
  many.showNews('s|Job', true);
  assert.deepEqual([fresh(many).length, many.news('s|Job')], [9, 0]);
});

test('what belongs to something nobody has yet waits, and is not lost', () => {
  const { all, act } = levels(garden([job(0), job(1, ', of <g77>'), job(2, ', of <g0>')]));
  all.arrived(['home', 's|', 's|Job']);
  assert.deepEqual([all.links('s|Job').map((l) => l.child).sort(), all.left('s|Job').waits], [['s|g0', 's|g2'], 1]);
  act('g1', 'edit', { of: 'g0' });
  assert.deepEqual([all.links('s|Job').length, all.left('s|Job').waits], [3, 0]);
});

test('somebody moves a thing: the latest word counts, the other one sees who it was', async () => {
  const { all, space } = levels(garden([0, 1, 2].map((i) => job(i))));
  all.arrived(['home', 's|', 's|Job']);
  all.links('s|Job');
  put(all, 's|Job', 's|g0', 0.2, 0.2);
  all.links('s|Job');
  assert.equal(all.label('s|g0').said, undefined, 'my own I know');
  await new Promise((r) => setTimeout(r, 5));
  const mira = new MemorySpace(tree(garden([0, 1, 2].map((i) => job(i))).replace('ME did:me', 'ME did:mira')));
  mira.act(n('EMIT', null, n('OP', 'act', n('ARG', 'Job'), n('ARG', 'place'), n('ARG', null, n('OBJECT', null, ...Object.entries({ node: 'g0', x: -0.3, y: -0.3 }).map(([k, v]) => n('ENTRY', null, n('NAME', k), n('VALUE', v))))))));
  // Both words are there: hers was said later.
  const [mine, hers] = [space.open('Job')!, mira.open('Job')!].map((t) => t[3].find((c) => c[0] === 'PLACES')![3][0]);
  const both = { ...space.open('Job')! } as unknown as Tree;
  const open = space.open.bind(space);
  space.open = (a, ask) => { const t = open(a, ask); return a === 'Job' && t && !(ask && ask[0] === 'DESCRIBE') ? [t[0], t[1], t[2], t[3].map((c) => (c[0] === 'PLACES' ? n('PLACES', null, hers, mine) : c))] : t; };
  assert.ok(both);
  all.gliding = false;
  all.connect();
  assert.deepEqual(at(all, 's|Job', 's|g0'), [-0.3, -0.3], 'whichever stands first in the list');
  assert.equal(all.label('s|g0').said, 'Mira moved this');
  assert.ok(all.gliding, 'and it is one movement');
});

test('beside or inside is only mine', () => {
  const { all, space, store } = levels(garden([job(0), job(1, ', of <g0>')]));
  all.arrived(['home', 's|', 's|Job']);
  all.toggle('s|Job', 's|g0');
  assert.ok(!space.open('Job')![3].some((c) => c[0] === 'PLACES') && [...store.values()].join().includes('"beside"'));
});

test('how many belong to one is what the count says, not how many came', () => {
  const list = [job(0), ...Array.from({ length: 30 }, (_, i) => job(i + 1, ', of <g0>'))];
  const { all, space } = levels(garden(list));
  all.arrived(['home', 's|', 's|Job']);
  // 18 at once are asked for: the newest, so the first one is not among them. A longer list has it.
  const { all: whole } = levels(garden(list).replace('SIZE ( BY count )', 'SIZE ( BY count ), ROOM 25'));
  assert.ok(space);
  whole.setArrange('s|Job', { ROOM: 40 });
  whole.arrived(['home', 's|', 's|Job']);
  whole.links('s|Job');
  const seen = Object.fromEntries(whole.links('s|Job').map((l) => [l.child, whole.kids('s|Job', l.child)]));
  const k = seen['s|g0'];
  if (k) assert.equal(k.n, 30);
  // One page of the group: the answer is short and says so.
  const open = space.open.bind(space);
  space.open = (a, ask) => { const t = open(a, ask); if (a !== 'Job' || !t || ask?.[0] === 'DESCRIBE') return t; const rows = t[3].filter((r) => r[0] === 'RECORD'); return [t[0], t[1], t[2], [...t[3].filter((r) => r[0] !== 'RECORD'), n('RECORD', 'g0', ...open('g0')![3]), ...rows.slice(0, 4)]]; };
  all.connect();
  assert.equal(all.kids('s|Job', 's|g0')!.n, 30, 'five came, thirty belong to it');
  assert.match(all.label('s|g0').kind!, /30 inside/);
  assert.equal(all.kids('s|Job', 's|g0')!.more, 26, 'and the rest is said on it');
});

test('a node that is not mine can be looked at, and nothing of it is offered', () => {
  const other = new MemorySpace(tree(data('node')));
  const make = (node?: string) => new Levels({ open: (_, a, ask) => other.open(a, ask), send: () => n('RECEIPT'), answerTo: async () => undefined, watch: () => () => {} }, { start: [], sources: ['n'], copies: 0, forSpaces: [], fits: () => undefined, asks: () => [], ...(node ? { node } : {}) });
  const kinds = (l: Levels) => part(other.open('')!, 'SHAPES')![3].flatMap((s) => l.deeds(`n|${String(s[1])}`)).length + (l.panel('n|')?.fields.filter((f) => f.write).length ?? 0);
  const some = (l: Levels) => other.open('')![3].filter((g) => g[0] === 'GROUP').flatMap((g) => l.links(`n|${String(g[3][0][1])}`)).filter((x) => l.panel(x.child)?.fields.some((f) => f.write)).length + kinds(l);
  assert.ok(some(make('n')) > 0, 'mine has settings to write');
  assert.equal(some(make()), 0);
  assert.ok(make().foreign('n') && !make('n').foreign('n'));
});

test('what the things of a page belong to comes along from the page it is on', () => {
  // Three old ones that hold the others, and more new ones than there is room for.
  const list = [0, 1, 2].map((i) => job(i, '', 'did:mira', '2026-11-01')).concat(Array.from({ length: 30 }, (_, i) => job(i + 3, `, of <g${i % 3}>`)));
  const { all } = levels(garden(list));
  all.arrived(['home', 's|', 's|Job']);
  const ids = all.links('s|Job').map((l) => l.child);
  for (const g of ['s|g0', 's|g1', 's|g2']) {
    assert.ok(ids.includes(g), g);
    assert.equal(all.kids('s|Job', g)!.n, 10, 'and it says how many it has in all');
    const beside = all.lines('s|Job').filter(([a]) => a === g).length;
    assert.equal(all.kids('s|Job', g)!.more, 10 - beside, 'and how many of them are not here');
  }
});

test('who moves one thing moves that thing and what hangs on it, and nothing else, now or later', () => {
  for (const [name, source, group] of [['hall', 'Task', 't-'], ['notes', 'Note', 'n-'], ['hall', '', ''], ['notes', '', '']] as const) {
    const count = levels(data(name)).all;
    count.arrived(['home', 's|', ...(source ? [`s|${source}`] : [])]);
    const level = `s|${source}`;
    for (const one of count.links(level).map((l) => l.child)) for (const [dx, dy] of [[0.24, 0.05], [-0.2, 0.1], [0.02, -0.15]]) {
      const store = new Map<string, string>();
      const { all, act } = levels(data(name), store);
      const way = ['home', 's|', ...(source ? [level] : [])];
      all.arrived(way);
      const stands = () => new Map(all.links(level).map((l) => [l.child, [l.x, l.y, l.d].map((v) => v.toFixed(4)).join()]));
      const before = stands();
      const own = all.hangs(level, one);
      const it = all.links(level).find((l) => l.child === one)!;
      const same = (when: string) => { const now = stands(); for (const [id, p] of before) if (id !== one && !own.has(id)) assert.equal(now.get(id), p, `${id} when ${one} is moved: ${when}`); };
      all.move(level, one, [it.x + dx, it.y + dy]);
      same('let go');
      const put = stands().get(one);
      if (source) act(source, 'create', source === 'Task' ? { title: 'One more' } : { text: 'One more' }), same('one more came');
      all.arrived(['home']);
      all.arrived(way);
      same('came back');
      assert.equal(stands().get(one), put, 'and it is where it was put');
      // Nobody lies on anybody.
      const list = all.links(level);
      for (const a of list) for (const b of list) if (a.child < b.child) assert.ok(Math.abs(a.x - b.x) >= (a.d + b.d) / 2 - 1e-3 || Math.abs(a.y - b.y) >= (a.d * (a.r ?? 1) + b.d * (b.r ?? 1)) / 2 - 1e-3, `${a.child} lies on ${b.child} (${one})`);
    }
    assert.ok(!group || count.links(level).some((l) => l.child.includes(group)));
  }
});

test('another window has its own places, and the first one finds its own again', () => {
  const { all } = levels(data('hall'));
  all.arrived(['home', 's|', 's|Task']);
  const stands = () => JSON.stringify(all.links('s|Task'));
  const before = stands();
  all.setField(fieldOf(1020, 700));
  assert.notEqual(stands(), before);
  all.setField(WIDE);
  assert.equal(stands(), before);
});

test('another way to arrange a level can be taken back, with the places it had', () => {
  const { all } = levels(data('hall'));
  all.arrived(['home', 's|', 's|Task']);
  const before = JSON.stringify(all.links('s|Task'));
  for (const mode of ['grow', 'free']) {
    all.setArrange('s|Task', { MODE: mode });
    assert.notEqual(JSON.stringify(all.links('s|Task')), before, mode);
    all.untidy('s|Task');
    assert.equal(all.arrangement('s|Task')!.mode, 'tree');
    assert.equal(JSON.stringify(all.links('s|Task')), before, `back from ${mode}`);
  }
});

// ---- opening in place ----

/** One big thing with six in it, two of which hold three each, and a few that hold nothing. Nothing is open by itself. */
const nested = `NEIGHBOURHOOD nested
  NAME "Nested"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place )
    SHAPE
      NAME Job
      ARRANGE ( MODE grow, FOLLOW ( REL Job.of, DEPTH 0 ) )
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME of, SHAPE Job )
  GROUP
    OF Job
${[['a', ''], ['b', ''], ['c', ''], ...[1, 2, 3, 4, 5, 6].map((i) => [`a${i}`, 'a']), ...[1, 2, 3].flatMap((i) => [[`a1${i}`, 'a1'], [`a2${i}`, 'a2']])].map(([id, of], i) => `    RECORD ${id} ( title "Job ${id}"${of ? `, of <${of}>` : ''}, AT 2026-01-01T${String(1000 + i)} )`).join('\n')}
`;
const open = () => { const store = new Map<string, string>(); const l = levels(nested, store); l.all.arrived(['home', 's|', 's|Job']); return { ...l, store, stands: () => new Map(l.all.links('s|Job').map((x) => [x.child, x])) }; };
const covers = (list: { child: string; x: number; y: number; d: number; r?: number }[]) => list.flatMap((a, i) => list.slice(i + 1).filter((b) => Math.abs(a.x - b.x) < (a.d + b.d) / 2 - 1e-6 && Math.abs(a.y - b.y) < (a.d * (a.r ?? 1) + b.d * (b.r ?? 1)) / 2 - 1e-6).map((b) => `${a.child} ${b.child}`));

test('opened, what is in a thing stands under it, a bit smaller, and nobody makes room', () => {
  const { all, stands } = open();
  const before = stands();
  assert.deepEqual([...before.keys()].sort(), ['s|a', 's|b', 's|c']);
  all.toggle('s|Job', 's|a');
  const now = stands();
  assert.equal(now.size, 9);
  for (const [id, l] of before) assert.deepEqual(now.get(id), l, `${id} stays`);
  const a = now.get('s|a')!;
  for (const i of [1, 2, 3, 4, 5, 6]) {
    const k = now.get(`s|a${i}`)!;
    assert.ok(k.y > a.y + (a.d * a.r!) / 2, 'under it');
    assert.ok(Math.abs(k.scale! - 0.85) < 1e-9 || k.scale! < 0.85, `smaller: ${k.scale}`);
  }
  assert.deepEqual(covers([...now.values()]), []);
});

test('closed, it takes the whole branch in, and remembers what was open there', () => {
  const { all, stands } = open();
  all.openTo('s|Job', 's|a', 1);
  all.toggle('s|Job', 's|a1');
  const both = [...stands().keys()].sort();
  assert.equal(both.length, 12);
  const look = () => [...stands()].map(([id, l]) => [id, l.x, l.y, l.d, l.scale ?? 1].map((v) => (typeof v === 'number' ? v.toFixed(6) : v)).join()).sort().join(' ');
  const at = look();
  all.toggle('s|Job', 's|a');
  assert.equal(stands().size, 3);
  all.toggle('s|Job', 's|a');
  assert.deepEqual([...stands().keys()].sort(), both);
  assert.equal(look(), at, 'at the same places');
  all.arrived(['home']);
  all.arrived(['home', 's|', 's|Job']);
  assert.equal(look(), at, 'and so when one comes back');
  all.openTo('s|Job', 's|a', 0);
  all.toggle('s|Job', 's|a');
  assert.equal(stands().size, 9, 'Close all closed what was inside too');
});

test('so many levels at once; the branch goes with what holds it; a hidden one is counted', () => {
  const { all, stands } = open();
  assert.deepEqual(all.branch('s|Job', 's|a'), [6, 12]);
  all.openTo('s|Job', 's|a', 2);
  const now = stands();
  assert.deepEqual(covers([...now.values()]), []);
  const shown = now.size + (all.kids('s|Job', 's|a1')?.more ?? 0) + (all.kids('s|Job', 's|a2')?.more ?? 0);
  assert.ok(shown >= 15, `${now.size} stand, all are counted: ${shown}`);
  const b = now.get('s|b')!;
  const a = now.get('s|a')!;
  all.move('s|Job', 's|a', [a.x, a.y - 0.03]);
  const then = stands();
  assert.deepEqual([then.get('s|b')!.x, then.get('s|b')!.y], [b.x, b.y]);
  assert.ok(Math.abs(then.get('s|a1')!.y - now.get('s|a1')!.y - (then.get('s|a')!.y - a.y)) < 1e-4, `${then.get('s|a1')!.y - now.get('s|a1')!.y} ${then.get('s|a')!.y - a.y}`);
  assert.equal(then.size, now.size);
});

test('where there is no room it stays closed and says so; asked for, the others make way, but not what somebody placed', () => {
  const { all, stands } = open();
  let said: [string, number] | undefined;
  let room: (() => void) | undefined;
  all.onFull = (id, n, r) => ((said = [id, n]), (room = r));
  // In the middle of the lower half, so that nothing has room under it.
  const c = stands().get('s|c')!;
  all.move('s|Job', 's|c', [0, WIDE.h / 2 - 0.05]);
  void c;
  all.move('s|Job', 's|a', [0, 0.08]);
  const before = stands();
  all.openTo('s|Job', 's|a', 2);
  if (!said) assert.fail(`it had room: ${stands().size}`);
  assert.deepEqual([...stands()].filter(([id]) => before.has(id)), [...before], 'nobody moved for it');
  assert.ok(room);
  room!();
  const now = stands();
  assert.deepEqual([now.size, covers([...now.values()])], [15, []]);
  for (const id of ['s|a', 's|c']) assert.ok(Math.hypot(now.get(id)!.x - before.get(id)!.x, now.get(id)!.y - before.get(id)!.y) < 0.12, `${id} was placed by a person`);
  all.untidy('s|Job');
  for (const [id, l] of before) assert.ok(Math.hypot(stands().get(id)!.x - l.x, stands().get(id)!.y - l.y) < 1e-4, `${id} is back`);
});

/** Gardens in gardens, beds in gardens, plants in beds: three kinds, and each says itself what it belongs to. */
const gardens = (tops: number, more = '') => {
  const kind = (name: string, field: string, of: string) => `    SHAPE\n      NAME ${name}\n      ARRANGE ( MODE tree, FOLLOW ( REL ${name}.${field}, DEPTH 1 )${name === 'Garden' ? more : ''} )\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n      RELATION ( NAME ${field}, SHAPE ${of} )\n`;
  const rec = (id: string, up?: string, i = 0) => `    RECORD ${id} ( title "${id}"${up ? `, ${up}` : ''}, AT 2026-01-${String(1 + (i % 28)).padStart(2, '0')}T10:00 )`;
  const row = (n: number) => Array.from({ length: n }, (_, i) => i);
  return `NEIGHBOURHOOD plots\n  NAME "Plots"\n  DNA\n    MAY ( VALUE create, VALUE edit, VALUE place )\n${kind('Garden', 'lies_in', 'Garden')}${kind('Bed', 'plot', 'Garden')}${kind('Plant', 'grows_in', 'Bed')}  GROUP\n    OF Garden\n${row(tops).map((i) => rec(`g${i}`, undefined, i)).join('\n')}\n${rec('inner', 'lies_in <g1>')}\n  GROUP\n    OF Bed\n${row(30).map((i) => rec(`b${i}`, 'plot <g1>', i)).join('\n')}\n  GROUP\n    OF Plant\n${row(3).map((i) => rec(`p${i}`, 'grows_in <b29>', i)).join('\n')}\n`;
};
test('a level with more than fits is one tree: things of other kinds hang under what they belong to, and all of it can be reached', () => {
  const { all } = levels(gardens(8));
  const L = 's|Garden';
  all.arrived(['home', 's|', L]);
  const has = () => all.links(L).map((l) => l.child.slice(2));
  assert.deepEqual(has().sort(), ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'], 'it begins with those that hang on nothing');
  assert.deepEqual(all.kids(L, 's|g1'), { n: 31, beside: false, more: 0 }, 'one of its own kind, and thirty beds');
  assert.equal(all.kids(L, 's|g0'), undefined);
  all.toggle(L, 's|g1');
  assert.deepEqual([has().length, all.kids(L, 's|g1')!.more], [8 + 12, 19]);
  assert.ok(has().includes('inner'), 'its own kind comes first');
  const first = has();
  assert.ok(all.next(L, 's|g1') && all.next(L, 's|g1'));
  assert.deepEqual([has().length, all.kids(L, 's|g1')!.more], [8 + 31, 0]);
  assert.ok(first.every((x) => has().includes(x)), 'who was there stays');
  all.toggle(L, 's|b29');
  assert.deepEqual(['p0', 'p1', 'p2'].filter((x) => has().includes(x)).length, 3);
  assert.equal(all.above(L, 's|p0'), 's|b29');
  assert.equal(all.above(L, 's|b3'), 's|g1');
  assert.ok(all.ways(L)!.get('s|p0')!.length >= 3);
  assert.equal(all.offersList(L), undefined, 'nothing is left out that a list would have to show');
  all.openTo(L, 's|g1', 0);
  assert.equal(has().length, 8);
});
test('in it a place somebody chose stays, whatever is opened; and who says how many there may be is taken at their word', () => {
  const { all, act } = levels(gardens(8));
  const L = 's|Garden';
  all.arrived(['home', 's|', L]);
  all.links(L);
  act('Garden', 'place', { node: 'g3', x: 0.3, y: 0.2 });
  assert.deepEqual(at(all, L, 's|g3'), [0.3, 0.2]);
  all.toggle(L, 's|g1');
  assert.deepEqual(at(all, L, 's|g3'), [0.3, 0.2]);
  assert.deepEqual(all.plan(L).moves, [], 'and there is nothing to tidy');
  const said = levels(gardens(8, ', ROOM 40')).all;
  said.arrived(['home', 's|', L]);
  assert.equal(said.ways(L), undefined);
});
test('as a map: all of it at once, what hangs on a thing is a map of its own, and what comes is on it', () => {
  const { all, act, space } = levels(gardens(3));
  const L = 's|Garden';
  all.arrived(['home', 's|', L]);
  assert.equal(all.map(L), undefined);
  act('Garden', 'arrange', { MODE: 'map' });
  const m = all.map(L)!;
  assert.deepEqual([m.things.length, m.tops.length, m.below[m.at.get('s|g1')!]], [3 + 1 + 30 + 3, 3, 34]);
  assert.equal(all.map(L), m, 'it is not read twice');
  // Into a garden: all that hangs on it, with the garden in the middle. A plant has nothing on it: that is no map.
  all.arrived(['home', 's|', L, 's|g1']);
  const g = all.map('s|g1')!;
  assert.deepEqual([g.things.length, g.things[0]!.id, g.inside!.of, g.x[0], g.y[0]], [35, 's|g1', L, 0, 0]);
  assert.equal(all.map('s|g0'), undefined);
  // Somebody makes one more.
  const made = act('Garden', 'create', { title: 'New', lies_in: 'g1' });
  assert.notEqual(made[0], 'REFUSAL', JSON.stringify(made));
  assert.equal(all.map('s|g1')!.things.length, 36, 'it is there at once');
  assert.equal(all.map(L)!.things.length, 38);
  assert.ok(space);
});
