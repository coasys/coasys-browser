import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installDom } from '../../scripts/mini-dom.mjs';
import { Inspector } from '../src/panels/inspector';
import { type Frame, type Spot, NEAR, SOURCE, clearOf, keptRect, marks, offerAt, offerFor, onScreen, placeOf, placeRect, shortOf, signAt, tidy, wantsLive } from '../src/map/mapviews';

const frame: Frame = { w: 1000, h: 800, top: 60 };
const short = shortOf(frame);
/** In the middle, so the circle round it has room in the window. */
const spot = (id: string, reach: number, over: Partial<Spot> = {}): Spot => ({ id, x: 500, y: 420, r: 30, cx: 500, cy: 420, reach, seen: 1, ...over });
const ids = (list: { id: string }[]) => list.map((s) => s.id).sort();

test('a thing with a view has a sign, and one without is plain', () => {
  const spots = [spot('tree', short * 0.2), spot('stone', short * 0.2), spot('far', 4, { r: 3, reach: 4 })];
  const has = (id: string) => id !== 'stone';
  const { signs, live } = marks(has, spots, frame, new Set());
  assert.deepEqual(ids(signs), ['tree']);
  assert.deepEqual(live, []);
  assert.equal(marks(has, [spot('out', 40, { x: -80, cx: -80 })], frame, new Set()).signs.length, 0);
  assert.equal(onScreen(spot('dim', 40, { seen: 0.2 }), frame), false);
});

test('the sign becomes the view inside the thing, and stays until one is clearly out', () => {
  const has = () => true;
  const inside = spot('bed', short * NEAR.live);
  const between = spot('bed', short * (NEAR.back + NEAR.live) / 2);
  const out = spot('bed', short * (NEAR.back - 0.05));
  assert.equal(wantsLive(false, inside.reach, frame), true);
  assert.equal(wantsLive(false, between.reach, frame), false);
  assert.equal(wantsLive(true, between.reach, frame), true);
  assert.deepEqual(ids(marks(has, [inside], frame, new Set()).live), ['bed']);
  assert.deepEqual(ids(marks(has, [between], frame, new Set()).signs), ['bed']);
  assert.deepEqual(ids(marks(has, [between], frame, new Set(['bed'])).live), ['bed']);
  assert.deepEqual(ids(marks(has, [out], frame, new Set(['bed'])).signs), ['bed']);
  // Open, but the window is too short for a view to stand in: the sign stays.
  const low: Frame = { w: 800, h: 180, top: 50 };
  const squeezed = spot('bed', shortOf(low) * NEAR.live, { x: 400, y: 100, cx: 400, cy: 100 });
  assert.ok(wantsLive(false, squeezed.reach, low));
  assert.deepEqual(ids(marks(has, [squeezed], low, new Set()).signs), ['bed']);
});

test('the rect of a place is its circle, under the bar and inside the window', () => {
  const wide = placeRect(spot('garden', 5000), frame);
  assert.deepEqual(wide, placeOf(frame));
  const near = placeRect(spot('plant', 80, { cx: 100, cy: 100 }), frame);
  assert.ok(near.x >= 8 && near.y >= frame.top + 8);
  assert.ok(near.x + near.w <= frame.w - 8 && near.y + near.h <= frame.h - 8);
  assert.ok(near.w < 200 && near.h < 200);
  const at = signAt(spot('plant', 40, { x: 4, y: 70, r: 20 }), frame);
  assert.ok(at.x >= 10 && at.y >= frame.top + 10);
});

test('only a few are live, and one that was live is kept over a larger new one', () => {
  const has = () => true;
  const wide: Frame = { w: 2600, h: 800, top: 60 };
  // Beside each other, far enough that each has room for its switch.
  const big = ['a', 'b', 'c'].map((id, i) => spot(id, short * NEAR.live + 30 - i, { x: 500 + i * 800, cx: 500 + i * 800, cy: 420 + i * 60 }));
  const first = marks(has, big, wide, new Set());
  assert.equal(first.live.length, 2);
  assert.deepEqual(ids(first.live), ['a', 'b']);
  assert.deepEqual(ids(first.signs), ['c']);
  const kept = marks(has, big, wide, new Set(['c']));
  assert.deepEqual(ids(kept.live), ['a', 'c']);
  assert.ok(!kept.live.some((l) => l.id === 'b'));
});

test('where a view comes from, in the words the browser already uses', () => {
  assert.equal(offerFor('s|1', undefined), undefined);
  const own = offerFor('s|1', 'record');
  assert.equal(own?.source, 'browser');
  assert.equal(own?.name, 'Record');
  assert.equal(SOURCE[own!.source], "the browser's");
  assert.equal(offerFor('s|1', 'beds', { name: 'Beds', from: 'space' })?.source, 'space');
  assert.equal(SOURCE.space, "the space's");
  assert.equal(offerFor('s|1', 'mine', { name: 'Mine', from: 'mine' })?.source, 'kind');
  assert.equal(SOURCE.kind, "the kind's");
  assert.equal(tidy('ported/coasys'), 'Coasys');
  assert.equal(tidy('task-large'), 'Task large');
  const world = {
    viewOf: (id: string) => (id === 's|1' ? 'record' : id === 's|3' ? '“Beds” 1 (s 2)' : undefined),
    card: (id: string) => (id === 's|2' || id === 's|1' ? 'plants-small' : undefined),
    brings: { which: (_source: string, view: string) => (view.startsWith('“Beds”') ? { name: 'Beds', from: 'space' as const } : undefined) },
  };
  assert.equal(offerAt(world, 's|1')?.view, 'record');
  assert.equal(offerAt(world, 's|1')?.card, false);
  assert.equal(offerAt(world, 's|2')?.view, 'plants-small');
  assert.equal(offerAt(world, 's|2')?.card, true);
  assert.equal(offerAt(world, 's|2')?.name, 'Card');
  assert.equal(offerAt(world, 's|3')?.source, 'space');
  assert.equal(offerAt(world, 's|3')?.name, 'Beds');
  assert.equal(offerAt(world, 's|9'), undefined);
});

test('no two switches lie on each other: the thing in the other has it, or the one whose view is open', () => {
  const has = () => true;
  const both = [spot('garden', short * 0.9), spot('bed', short * 0.55, { cy: 430 })];
  const { live, signs } = marks(has, both, frame, new Set());
  assert.deepEqual(ids(live), ['bed']);
  assert.deepEqual(ids(signs), ['garden']);
  assert.deepEqual(ids(marks(has, both, frame, new Set(['garden'])).live), ['bed'], 'also when the other one had it');
  assert.deepEqual(ids(marks(has, both, frame, new Set(['garden']), undefined, new Set(['garden'])).live), ['garden'], 'but not while somebody has it open');
});

test('an open view keeps its place, and is pushed only into the window', () => {
  const was = { x: 300, y: 200, w: 400, h: 300 };
  assert.deepEqual(keptRect(was, frame), was);
  const low: Frame = { w: 500, h: 260, top: 60 };
  const now = keptRect(was, low);
  const all = placeOf(low);
  assert.ok(now.x >= all.x && now.y >= all.y && now.x + now.w <= all.x + all.w && now.y + now.h <= all.y + all.h, JSON.stringify(now));
});

/** Enough of a DOM for the panel: the small DOM drops what `replaceChildren` is given, and has no `dataset`. */
function panelDom(): void {
  installDom();
  const proto = HTMLElement.prototype as unknown as {
    replaceChildren(...nodes: unknown[]): void;
    append(...nodes: unknown[]): void;
    children: unknown[];
    attrs: Record<string, string>;
  };
  proto.replaceChildren = function (...nodes: unknown[]) {
    this.children = [];
    if (nodes.length) this.append(...nodes);
  };
  Object.defineProperty(proto, 'dataset', {
    configurable: true,
    get() {
      const el = this as { attrs: Record<string, string> };
      return new Proxy({} as Record<string, string>, {
        get: (_t, key) => el.attrs[`data-${String(key)}`],
        set: (_t, key, value) => {
          el.attrs[`data-${String(key)}`] = String(value);
          return true;
        },
      });
    },
  });
  Object.defineProperty(proto, 'classList', {
    configurable: true,
    get: () => ({ add() {}, remove() {}, toggle() {}, contains: () => false }),
  });
}

test('no diamond stands on the map above a thing that has a view', () => {
  const has = (id: string) => id === 'tree';
  const { signs } = marks(has, [spot('tree', short * 0.2), spot('stone', short * 0.2)], frame, new Set());
  assert.deepEqual(signs, []);
});

test('the panel of a thing says the view', () => {
  panelDom();
  const tree = ['RECORD', 'fern', false, []] as [string, string, boolean, []];
  const label = { name: 'Fern', word: 'plant', state: '', icon: 'plant', hue: 120, kind: 'plant' };
  const none = () => {};
  const inspector = new Inspector({
    world: { tree: () => tree, panel: () => undefined, label: () => label, connections: { list: () => [] }, lines: () => [], map: () => undefined, inBranch: () => [], rim: () => undefined, back: () => undefined, kids: () => undefined, branch: () => [] },
    level: () => 's|', pick: none, enter: none, person: none, lookers: () => [], ask: none, shut: none, extra: () => [], link: () => undefined, kind: () => undefined,
    adds: () => [], words: () => undefined, follows: () => false, lines: () => [], line: none, up: () => undefined, below: () => undefined, field: () => undefined,
    views: () => ['Plants, the browser\'s'],
  } as unknown as ConstructorParameters<typeof Inspector>[0]);
  inspector.look('s|fern');
  assert.match(inspector.el.textContent ?? '', /Plants, the browser's/);
  assert.equal(inspector.el.querySelector('[data-view]')?.textContent, "Plants, the browser's");
});

test('a sign stands on no word: it goes over what it would lie on, or is left out', () => {
  const sign = { id: 'a', x: 100, y: 100 };
  assert.deepEqual(clearOf([sign], [], 0), [sign]);
  assert.deepEqual(clearOf([sign], [[60, 92, 200, 140]], 0), [{ id: 'a', x: 100, y: 85 }], 'over the card');
  assert.deepEqual(clearOf([sign], [[60, 92, 200, 140], [60, 70, 200, 88]], 0), [], 'a name stands there');
  assert.deepEqual(clearOf([sign], [[60, 92, 200, 140]], 82), [], 'the edge of the window is in the way');
});
