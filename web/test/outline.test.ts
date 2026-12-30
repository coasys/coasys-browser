import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MESSAGE } from '../src/ad4m/we';
import { type Drawing, Levels } from '../src/workspace/levels';
import { MemorySpace } from '../src/workspace/memory';
import { leftOut, Outline, type Spot, rowsOf, type TreeRow, windowOf } from '../src/panels/outline';
import { node as n, type Tree } from '../src/engine/tree';
import { tree } from './text';

/** `needs [<b>, <c>]` is a list of a thing, as a tree has it. */
const lists = (r: string): string => r.replace(/(\w+) \[([^\]]*)\]/g, (_, name: string, all: string) => `GROUP ( NAME ${name}, ${all.split(', ').map((x) => `REF ${x}`).join(', ')} )`);

/** A garden on the one map. The parent of a thing is `m.by`, the one the map uses. */
function mapOf(kinds: string, groups: Record<string, string[]>): { m: Drawing; levels: Levels } {
  const space = new MemorySpace(tree(`NEIGHBOURHOOD s\n  NAME "Beds"\n  ADDRESS "neighbourhood://s"\n  DNA\n    MAY ( VALUE create, VALUE edit )\n${kinds}${Object.entries(groups).map(([k, rows]) => `  GROUP\n    OF ${k}\n${rows.map((r, i) => `    RECORD ${lists(r).replace(/ \)$/, `, AT 2026-01-01T10:${String(i).padStart(2, '0')} )`)}`).join('\n')}\n`).join('')}`));
  const levels = new Levels({ open: (source, address, ask) => (source === 's' ? space.open(address, ask) : null), send: () => n('RECEIPT', 'new'), answerTo: () => Promise.resolve(undefined), watch: () => () => {} }, { start: [{ id: 's|', name: 'Beds', note: 'test' }], sources: ['s'], copies: 0, forSpaces: [], fits: () => undefined, asks: () => [], one: true });
  levels.arrived(['home', 's|']);
  return { m: levels.map('s|')!, levels };
}

const kind = (name: string, ...more: string[]) => `    SHAPE\n      NAME ${name}\n${more.map((m) => `      ${m}\n`).join('')}      PROPERTY ( NAME title, TYPE string, REQUIRED )\n`;

const grove = () => mapOf(
  kind('Plot', 'LABEL "plot"', 'RELATION ( NAME part_of, SHAPE Plot )', 'RELATION ( NAME also, SHAPE Plot )', 'ARRANGE ( MODE tree, FOLLOW ( REL Plot.part_of ), FOLLOW ( REL Plot.also ) )')
    + kind('Person', 'LABEL "person"')
    + kind('Word', 'LABEL "message"', `IS "${MESSAGE}"`)
    + kind('Gathering', 'LABEL "call"', 'IS "https://coasys.org/sdna/talk#CallShape"'),
  {
    Plot: [
      'oak ( title "Oak" )',
      'branch ( title "Branch", part_of <oak> )',
      'twig ( title "Twig", part_of <branch> )',
      'leaf ( title "Leaf", part_of <twig> )',
      'vein ( title "Vein", part_of <leaf> )',
      'stem ( title "Stem", part_of <vein> )',
      'shared ( title "Shared", part_of <oak>, also <branch> )',
    ],
    Person: ['ada ( title "Ada" )'],
    Word: ['hi ( title "Hello" )'],
    Gathering: ['tue ( title "Tuesday" )'],
  },
);

const spotsOf = (m: Drawing, levels: Levels): Spot[] => {
  const insides = levels.about('s', '')?.inside ?? [];
  return m.things.map((t) => {
    const about = insides.find((i) => i.label.toLowerCase() === t.kind.toLowerCase() || i.name.toLowerCase() === t.kind.toLowerCase());
    return { id: t.id, name: t.name, skip: leftOut(t, about?.name ?? '', about) };
  });
};

const parent = (spots: Spot[], row: TreeRow): string => (row.up < 0 ? '' : spots[row.up]!.name);

/** The parent the map wrote, walking past what the outline leaves out. This reads `by`. It does not choose again. */
const mapParent = (m: Drawing, spots: Spot[], i: number): string => {
  const seen = new Set<number>();
  let x = m.by[i] ?? -1;
  while (x >= 0 && !seen.has(x)) {
    if (!spots[x]?.skip) return spots[x]!.name;
    seen.add(x);
    x = m.by[x] ?? -1;
  }
  return '';
};

test('a kind, a person and a built-in message are left out, and a task and a call are not', () => {
  assert.equal(leftOut({ id: 's|p', kind: 'person' }, 'Person'), true);
  assert.equal(leftOut({ id: 's|p', kind: 'Person' }, 'person'), true);
  assert.equal(leftOut({ id: 's|Task', kind: '' }, 'Task'), true);
  assert.equal(leftOut({ id: 's|heap:', kind: '' }, ''), true);
  assert.equal(leftOut({ id: 's|w', kind: 'message' }, 'Word', { is: [{ what: MESSAGE }] }), true);
  assert.equal(leftOut({ id: 's|w', kind: 'line' }, 'Word', { at: 'we://TextBlock', is: [{ what: MESSAGE }] }), true);
  assert.equal(leftOut({ id: 's|c', kind: 'call' }, 'Gathering', { is: [{ what: 'https://coasys.org/sdna/talk#CallShape' }] }), false);
  assert.equal(leftOut({ id: 's|t', kind: 'task' }, 'Task'), false);
});

test('the outline is the map\'s tree, folded below the second level, and a thing with two parents stands at one of them', () => {
  const { m, levels } = grove();
  const spots = spotsOf(m, levels);
  assert.ok(m.things.some((t) => t.name === 'Ada'), 'the person is on the map');
  assert.ok(m.things.some((t) => t.name === 'Hello'), 'the message is on the map');
  const rows = rowsOf(spots, m.by);
  const at = (name: string) => rows.find((r) => r.name === name);
  // A flat list has every one of these at depth 0. The map does not.
  assert.equal(at('Oak')?.deep, 0);
  assert.equal(at('Branch')?.deep, 1);
  assert.equal(at('Twig')?.deep, 2);
  assert.equal(at('Leaf')?.deep, 3);
  assert.equal(at('Leaf')?.open, false);
  assert.equal(at('Leaf')?.under, 2);
  assert.equal(at('Vein'), undefined);
  assert.equal(at('Stem'), undefined);
  assert.equal(rows.filter((r) => r.name === 'Shared').length, 1);
  for (const r of rows) assert.equal(parent(spots, r), mapParent(m, spots, r.i), `${r.name} stands where the map put it`);
  assert.equal(rows.some((r) => r.name === 'Ada' || r.name === 'Hello'), false);
  assert.ok(at('Tuesday'), 'a call is a thing somebody made');
  const leaf = spots.findIndex((s) => s.name === 'Leaf');
  const opened = rowsOf(spots, m.by, { opened: new Set([leaf]) });
  assert.equal(opened.find((r) => r.name === 'Vein')?.deep, 4);
  assert.equal(opened.find((r) => r.name === 'Vein')?.open, false);
  assert.equal(opened.find((r) => r.name === 'Vein')?.under, 1);
  assert.equal(opened.some((r) => r.name === 'Stem'), false);
  const oak = spots.findIndex((s) => s.name === 'Oak');
  assert.equal(rowsOf(spots, m.by, { shut: new Set([oak]) }).some((r) => r.name === 'Branch'), false);
});

test('what hung on a person or a kind stands where that one stood', () => {
  const things: Spot[] = [
    { id: 's|kind', name: 'Task', skip: true },
    { id: 's|ada', name: 'Ada', skip: true },
    { id: 's|oak', name: 'Oak' },
    { id: 's|note', name: 'Note' },
  ];
  const rows = rowsOf(things, Int32Array.from([-1, 0, 0, 1]));
  assert.deepEqual(rows.map((r) => `${r.name}@${r.deep}:${r.up}`), ['Oak@0:-1', 'Note@0:-1']);
});

test('the chosen thing opens what it stands under', () => {
  const { m, levels } = grove();
  const spots = spotsOf(m, levels);
  const stem = m.things.find((t) => t.name === 'Stem')!;
  const rows = rowsOf(spots, m.by, { show: stem.id });
  assert.ok(rows.some((r) => r.name === 'Stem'));
  for (const name of ['Oak', 'Branch', 'Twig', 'Leaf', 'Vein']) assert.equal(rows.find((r) => r.name === name)?.open, true, name);
});

test('a search keeps the thing that fits, and what is open under it', () => {
  const { m, levels } = grove();
  const spots = spotsOf(m, levels);
  const leaf = rowsOf(spots, m.by, { fits: (i) => spots[i]!.name === 'Leaf' });
  assert.deepEqual(leaf.map((r) => r.name), ['Leaf']);
  const oak = rowsOf(spots, m.by, { fits: (i) => spots[i]!.name === 'Oak' });
  assert.equal(oak.find((r) => r.name === 'Oak')?.apart, false);
  assert.equal(oak.find((r) => r.name === 'Branch')?.apart, true);
  assert.equal(oak.some((r) => r.name === 'Ada'), false);
});

test('a thousand things stay a short list, and a window draws only what is in sight', () => {
  const n = 1000;
  const chain = Array.from({ length: n }, (_, i) => ({ id: `s|${i}`, name: `n${i}` }));
  const by = Int32Array.from({ length: n }, (_, i) => (i === 0 ? -1 : i - 1));
  const t0 = performance.now();
  const folded = rowsOf(chain, by);
  const chainMs = performance.now() - t0;
  console.log(`outline chain of 1000: ${folded.length} open rows in ${chainMs.toFixed(2)} ms`);
  assert.equal(folded.length, 4);
  assert.deepEqual(folded.map((r) => r.deep), [0, 1, 2, 3]);
  assert.equal(folded[3]!.open, false);
  assert.equal(folded[3]!.under, 996);
  assert.ok(chainMs < 100, `chain took ${chainMs.toFixed(2)} ms`);

  const roots = Array.from({ length: n }, (_, i) => ({ id: `s|r${i}`, name: `r${i}` }));
  const flat = new Int32Array(n);
  flat.fill(-1);
  const t1 = performance.now();
  const all = rowsOf(roots, flat);
  const rootMs = performance.now() - t1;
  const win = windowOf(all.length, 0, 320);
  const drawn = win.last - win.first + 1;
  console.log(`outline 1000 roots: ${all.length} rows, window draws ${drawn}, in ${rootMs.toFixed(2)} ms`);
  assert.equal(all.length, 1000);
  assert.ok(drawn < 30 && drawn < all.length, `window drew ${drawn}`);
  assert.ok(rootMs < 100, `roots took ${rootMs.toFixed(2)} ms`);
  const mid = windowOf(all.length, 400 * 32, 320);
  assert.ok(mid.first > 100 && mid.last < 900 && mid.last - mid.first < 30);
});

test('a chosen thing with no row does not have the outline drawn again in every frame', () => {
  const frames: (() => void)[] = [];
  const was = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = ((f: () => void) => frames.push(f)) as typeof requestAnimationFrame;
  try {
    let draws = 0;
    // Chosen on the map, but a filter leaves it out, so `seen` is never set to it.
    const o = Object.assign(Object.create(Outline.prototype), { on: true, watch: 0, plane: { chosen: 'gone' }, draw(this: { drawnFor?: string }) { draws++; this.drawnFor = 'gone'; } });
    o.arm();
    for (let i = 0; i < 5; i++) frames.shift()!();
    assert.equal(draws, 1);
  } finally {
    globalThis.requestAnimationFrame = was;
  }
});
