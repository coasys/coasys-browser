import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boxOf, fit, fixed, free, held, lineAt, meOn, overlap, type Shore, shoreOf, sideOf, type Spot, spotAt, type Stay, step, settle, xy } from '../src/home/land';

const WINDOWS = { phone: { w: 390, h: 792 }, wide: { w: 1440, h: 840 }, big: { w: 2560, h: 1392 }, laptop: { w: 1280, h: 660 }, small: { w: 380, h: 448 } };
/** `n` places, a fifth of them mine, some with a word about their state. */
const some = (n: number): Stay[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, side: i < Math.round(n / 5) ? 'mine' : 'out', state: i % 7 === 5 }));
const land = (w: { w: number; h: number }, stays: Stay[]): Shore => shoreOf(w, stays.filter((s) => s.side === 'mine').length, stays.filter((s) => s.side === 'out').length);

for (const [name, w] of Object.entries(WINDOWS)) for (const n of [1, 3, 12, 40, 90]) test(`${n} places on a ${name}: none over another, each on its side, clear of the line and the buttons`, () => {
  const stays = [...some(n), { id: 'far', side: 'out' as const, far: true }];
  const s = land(w, stays);
  const at = settle(s, stays, new Map());
  const boxes = stays.map((p) => ({ id: p.id, side: p.side, ...boxOf(s, at.get(p.id)!, p.state) }));
  for (const [i, a] of boxes.entries()) {
    assert.equal(sideOf(at.get(a.id)!.t), a.side, a.id);
    assert.ok(a.left >= 5 && a.right <= s.w - 5 && a.top >= 0 && a.bottom <= s.h, `${a.id} is in the land: ${JSON.stringify(a)}`);
    assert.ok(a.side === 'mine' ? a.top > lineAt(s, a.x) : a.bottom < lineAt(s, a.x), `${a.id} is off the line`);
    for (const b of boxes.slice(i + 1)) assert.ok(overlap(a, b) <= 1, `${a.id} over ${b.id}: ${overlap(a, b)}`);
    for (const [what, r] of Object.entries(fixed(s))) assert.equal(overlap(a, r), 0, `${a.id} over ${what}`);
  }
  // Twenty places are all to be seen at once on a usual screen. With forty I am in the middle of the first row, and one scrolls a little.
  assert.ok(n > 40 || w.w < 1440 || s.h - s.view <= (n > 20 ? s.view * 0.5 : 0.9), `${s.h - s.view} of ${s.view} is out of the window`);
});

test('I stand in the middle of the line with my device beside me, and what is mine stands on both sides of me', () => {
  for (const w of [WINDOWS.wide, WINDOWS.big, WINDOWS.laptop]) {
    const stays: Stay[] = ['a', 'b', 'c', 'd'].map((id) => ({ id, side: 'mine' }));
    const s = land(w, stays);
    const { me, device } = meOn(s);
    assert.ok(Math.abs(me.x - s.w / 2) < 1 && Math.abs(me.y - lineAt(s, me.x)) < 1 && Math.abs(device.y - lineAt(s, device.x)) < 1, 'on the line');
    const at = [...settle(s, stays, new Map()).values()].map((p) => xy(s, p)[0]);
    assert.ok(at.some((x) => x < me.x) && at.some((x) => x > device.x), `on both sides: ${at}`);
  }
});

test('a spot and its px are the same thing', () => {
  const s = shoreOf(WINDOWS.wide, 4, 8);
  for (const spot of [{ u: 0.2, t: 0.7 }, { u: 0.9, t: 0.05 }, { u: 0.5, t: -0.4 }]) {
    const back = spotAt(s, ...xy(s, spot));
    assert.ok(Math.abs(back.u - spot.u) < 1e-6 && Math.abs(back.t - spot.t) < 1e-6);
  }
});

test('one more place moves none of the others, and does not stand far away', () => {
  const stays = some(12);
  const s = land(WINDOWS.wide, stays);
  const was = settle(s, stays, new Map());
  const now = settle(s, [...stays, { id: 'new', side: 'out' }], was);
  for (const p of stays) assert.deepEqual(now.get(p.id), was.get(p.id));
  assert.notEqual(boxOf(s, now.get('new')!).tier, 'far');
});

test('the one that is dropped goes aside, as little as it can', () => {
  const s = shoreOf(WINDOWS.wide, 1, 3);
  const there = boxOf(s, { u: 0.4, t: 0.4 });
  const to = free(s, { u: 0.41, t: 0.4 }, 'out', [there]);
  const b = boxOf(s, to);
  assert.ok(overlap(b, there) <= 1);
  assert.ok(Math.hypot(b.x - there.x, b.y - there.y) < 230, 'not far');
  assert.ok(Math.abs(to.t - 0.4) < 0.2, 'and about as far from me as it was put');
});

test('the line has a lip: a place stops at it until the pointer is clearly over', () => {
  const s = shoreOf(WINDOWS.wide, 1, 3);
  const line = lineAt(s, 500);
  const stop = held(s, 'mine', 500, line - 4, line - 4);
  assert.equal(stop.over, false);
  assert.ok(boxOf(s, stop.spot).top > line);
  const over = held(s, 'mine', 500, line - 60, line - 60);
  assert.equal(over.over, true);
  assert.ok(boxOf(s, over.spot).bottom < line);
  assert.equal(held(s, 'out', 500, line + 5, line + 5).over, false);
});

test('nearer and farther never cross, and end', () => {
  const s = shoreOf(WINDOWS.wide, 2, 3);
  for (const side of ['mine', 'out'] as const) for (const way of [-1, 1] as const) {
    let at: Spot | undefined = { u: 0.5, t: side === 'mine' ? -0.5 : 0.5 };
    let n = 0;
    for (let next: Spot | undefined = at; next && n < 30; n++) { at = next; next = step(s, at, side, way, []); assert.ok(!next || (sideOf(next.t) === side && (next.t - at.t) * way > 0)); }
    assert.ok(n < 30);
  }
});

test('in a small window both sides of the line are to be seen, and its buttons are clear of the filter', () => {
  for (const mine of [0, 1, 2]) { const s = shoreOf(WINDOWS.small, mine, 3); assert.ok(s.ground < s.view - 150, `${mine}: ${s.ground}`); assert.ok(fixed(s).join.top - (s.h - s.view) > 48); }
});

test('in another window nobody lies on another, and in the first one all is as it was chosen', () => {
  const stays = some(12);
  const first = land(WINDOWS.wide, stays);
  const chosen = settle(first, stays, new Map());
  assert.deepEqual([...fit(first, stays, chosen, new Map())].map(([i, f]) => [i, f.spot]).sort(), [...chosen].sort());
  for (const w of [{ w: 1100, h: 580 }, { w: 700, h: 840 }, WINDOWS.phone, WINDOWS.small, WINDOWS.big]) {
    const s = land(w, stays);
    const now = fit(s, stays, chosen, new Map());
    const boxes = stays.map((p) => ({ id: p.id, side: p.side, ...boxOf(s, now.get(p.id)!.spot) }));
    for (const [i, a] of boxes.entries()) {
      assert.ok(a.side === 'mine' ? a.top > lineAt(s, a.x) : a.bottom < lineAt(s, a.x) + 1, `${w.w}: ${a.id} is on its side`);
      for (const b of boxes.slice(i + 1)) assert.ok(overlap(a, b) <= 14, `${w.w}: ${a.id} on ${b.id} by ${overlap(a, b)}`);
    }
    // One is moved: the others stay, also those that were put aside for this window.
    const moved = new Map(chosen).set('p5', { u: 0.5, t: 0.9 });
    const next = fit(s, stays, moved, now);
    for (const p of stays) if (p.id !== 'p5') assert.deepEqual(next.get(p.id)!.spot, now.get(p.id)!.spot);
  }
});
