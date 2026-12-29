import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Chart, chartOf, crossings, type Entity, type Leads } from '../src/river/boxes';

const box = (name: string, rows: string[] = ['a']): Entity => ({ name, label: name, hue: 0, more: 0, rows: rows.map((r) => ({ name: r, label: r, holds: 'text' })) });
const line = (from: string, to: string, name = 'a', many = false): Leads => ({ from, to, name, label: name, many });
const sound = (c: Chart, what: string) => {
  for (const b of c.boxes) for (const v of [b.x, b.y, b.w, b.h]) assert.ok(Number.isFinite(v), what);
  for (const l of c.lines) assert.doesNotMatch(l.d, /NaN|undefined|Infinity/, what);
  c.boxes.forEach((a, i) => { assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= c.w && a.y + a.h <= c.h, `${what}: ${a.name} is over the edge`); for (const b of c.boxes.slice(i + 1)) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${what}: ${a.name} on ${b.name}`); });
};
/** The places a line runs through, straight pieces of it: none of them may be in a box. */
const behind = (c: Chart) => c.lines.flatMap((l) => [...l.d.matchAll(/([-\d.]+),([-\d.]+)L([-\d.]+),([-\d.]+)/g)].flatMap((m) => { const [x1, y, x2] = [+m[1]!, +m[2]!, +m[3]!]; return c.boxes.filter((b) => y > b.y && y < b.y + b.h && Math.min(x1, x2) < b.x + b.w - 1 && Math.max(x1, x2) > b.x + 1).map((b) => `${l.from}>${l.to} behind ${b.name}`); }));

test('what others lead to stands at the right of them, and a line that passes a layer goes round its boxes', () => {
  const c = chartOf(['A', 'B', 'C', 'D'].map((n) => box(n, ['a', 'b'])), [line('A', 'B'), line('B', 'C'), line('C', 'D'), line('A', 'D', 'b', true)]);
  sound(c, 'a chain');
  const x = Object.fromEntries(c.boxes.map((b) => [b.name, b.x]));
  assert.ok(x.A! < x.B! && x.B! < x.C! && x.C! < x.D!);
  assert.deepEqual(behind(c), []);
  assert.equal(c.lines.length, 4);
});

test('few lines cross: what can be drawn without a crossing is', () => {
  assert.equal(crossings([[0, 1], [1, 0]]), 1);
  assert.equal(crossings([[0, 0], [0, 1], [1, 1]]), 0);
  const c = chartOf(['A', 'B', 'C', 'X', 'Y', 'Z'].map((n) => box(n)), [line('A', 'Z'), line('B', 'Y'), line('C', 'X')]);
  assert.equal(c.crossings, 0);
});

test('a circle, one that leads to itself, two lines to one, one alone, one that leads to nothing here, and none at all', () => {
  const c = chartOf(['A', 'B', 'C', 'Alone'].map((n) => box(n, ['a', 'b'])), [line('A', 'B'), line('B', 'C'), line('C', 'A'), line('A', 'A', 'b'), line('A', 'B', 'b'), line('A', 'Nowhere')]);
  sound(c, 'a circle');
  assert.equal(c.lines.length, 5);
  sound(chartOf([], []), 'nothing');
  sound(chartOf([box('A')], []), 'one');
});

test('any models get a diagram: 300 that chance made', () => {
  let seed = 11;
  const dice = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let i = 0; i < 300; i++) {
    const names = Array.from({ length: dice(14) }, (_, k) => `Model${k}`);
    const all = names.map((n) => box(n, Array.from({ length: dice(9) }, (_, r) => `p${r}`)));
    const lines = names.length ? Array.from({ length: dice(20) }, () => line(names[dice(names.length)]!, names[dice(names.length)]!, `p${dice(9)}`, !dice(2))) : [];
    const c = chartOf(all, lines);
    sound(c, `number ${i}`);
    assert.deepEqual(behind(c), [], `number ${i}`);
    assert.equal(c.lines.length, lines.length);
  }
});
