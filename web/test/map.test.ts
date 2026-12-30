import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldOf } from '../src/map/arrange';
import { bandOf, type Chart, chart, DONE, flowSaid, HELD, NONE, NOT, WAY, wayOf, YES } from '../src/map/map';

const f = fieldOf(1168, 700);
/** Some that begin it, each with so many, and each of these with so many. */
const tree = (...many: number[]): number[] => { const by: number[] = Array.from({ length: many[0]! }, () => -1); let from = 0; for (const n of many.slice(1)) { const to = by.length; for (let i = from; i < to; i++) for (let k = 0; k < n + (i % 3); k++) by.push(i); from = to; } return by; };
function apart(m: Chart): void {
  const size = (i: number) => m.r[i]!;
  for (let i = 0; i < m.x.length; i++) {
    assert.ok(Math.abs(m.x[i]!) <= f.w / 2 && Math.abs(m.y[i]!) <= f.h / 2, `${i} is in the level`);
    for (let j = 0; j < i; j++) assert.ok(Math.hypot(m.x[i]! - m.x[j]!, m.y[i]! - m.y[j]!) >= size(i) + size(j) - 1e-9, `${i} lies on ${j}`);
  }
}
test('all of them have a place, and none lies on another', () => {
  for (const t of [[1], [3], [8, 6], [8, 5, 9], [1, 12, 8], [2, 60, 3], [30, 0, 0], [1, 140, 2], [2, 45, 1]]) apart(chart(tree(...t), f));
  for (const t of [[4], [8, 6], [1, 12, 8]]) { const m = chart(tree(...t), fieldOf(366, 640)); const g = fieldOf(366, 640); for (let i = 0; i < m.x.length; i++) assert.ok(Math.abs(m.x[i]!) + m.r[i]! <= g.w / 2 + 1e-9 && Math.abs(m.y[i]!) <= g.h / 2, 'on a phone too'); }
  // One after the other, and one alone with everything on it.
  apart(chart([-1, 0, 1, 2, 3, 4, 5], f));
  const inner = chart(tree(1, 6, 4), f);
  assert.ok(Math.hypot(inner.x[0]!, inner.y[0]!) < 1e-9, 'what one is in is in the middle');
  assert.equal(chart(tree(1, 4), f).middle, undefined, 'one that begins everything is the middle');
  assert.ok(chart(tree(2, 4), f).middle);
});
test('the same things have the same places, and all that hangs on one is in its circle', () => {
  const by = tree(6, 4, 7);
  const [a, b] = [chart(by, f), chart(by, f)];
  assert.deepEqual([...a.x, ...a.y], [...b.x, ...b.y]);
  for (let i = 0; i < by.length; i++) for (let p = by[i]!; p >= 0; p = by[p]!) assert.ok(Math.hypot(a.x[i]! - a.cx[p]!, a.y[i]! - a.cy[p]!) <= a.reach[p]! + 1e-9);
});
test('one more moves the others seldom, and then a little', () => {
  const by = tree(8, 6, 8);
  const was = chart(by, f);
  let still = 0;
  const parents = by.map((_, i) => i).filter((i) => was.below[i] && was.below[i]! < 12);
  for (const p of parents) {
    const now = chart([...by, p], f);
    const far = by.map((_, i) => Math.hypot(now.x[i]! - was.x[i]!, now.y[i]! - was.y[i]!) * f.px);
    if (Math.max(...far) < 1) still++;
    assert.ok(far.sort((a, b) => a - b)[far.length >> 1]! < 14, `most of them stay near where they were: ${far[far.length >> 1]}`);
  }
  assert.ok(still > parents.length * 0.5, `mostly nobody moves: ${still} of ${parents.length}`);
});
test('how far along something is, without knowing a word of its flow', () => {
  const flow = { states: ['asleep', 'begun', 'looked at', 'waits', 'over'].map((name) => ({ name })), steps: [['begun', 'looked at'], ['looked at', 'over'], ['looked at', 'waits'], ['waits', 'looked at'], ['begun', 'asleep'], ['asleep', 'begun']].map(([from, to]) => ({ from: from!, to: to! })) };
  const w = wayOf(flow);
  assert.deepEqual(w.steps, ['asleep', 'begun', 'looked at', 'over']);
  assert.deepEqual(flow.states.map((s) => bandOf(w, s.name)), [NOT, WAY, WAY, WAY, DONE]);
  assert.deepEqual(w.states, ['asleep', 'begun', 'waits', 'looked at', 'over'], 'in the order of how far they are');
  assert.equal(bandOf(w, 'begun', true), YES, 'somebody said yes to a step that is not taken');
  assert.deepEqual([bandOf(w, 'never heard of'), bandOf(w, undefined)], [NONE, NONE]);
  // Two ends: the nearer one is where it can not go on.
  const slugs = wayOf({ states: ['sown', 'eaten', 'grows', 'ripe'].map((name) => ({ name })), steps: [['sown', 'eaten'], ['sown', 'grows'], ['grows', 'ripe'], ['grows', 'eaten']].map(([from, to]) => ({ from: from!, to: to! })) });
  assert.deepEqual(['sown', 'eaten', 'grows', 'ripe'].map((s) => bandOf(slugs, s)), [NOT, HELD, WAY, DONE]);
});

test('the flow whose words are said is found again when others come and go, and is none when it is gone', () => {
  const [work, talk] = [{ name: 'Work' }, { name: 'Talk' }];
  const said = { name: 'Talk', at: 1 };
  assert.equal(flowSaid([work, talk], said), 1);
  assert.equal(flowSaid([talk], said), 0);
  assert.equal(flowSaid([work], said), undefined);
  assert.equal(flowSaid([], said), undefined);
  assert.equal(flowSaid([work, talk], undefined), undefined);
  // Two kinds with a flow of the same name.
  assert.equal(flowSaid([talk, talk], said), 1);
});
