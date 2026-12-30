import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe } from '../src/kinds/describe';
import { MemorySpace } from '../src/workspace/memory';
import { contours, heightDamp, heightField, hereCounts, keepAt, LEVELS, measures, RISE, rollUp, sampleAt, TILT, tiltAngle, tiltPoint, unitRange } from '../src/map/tilt';
import { node as n } from '../src/engine/tree';

const by = [-1, 0, 0, 1];
const order = [0, 1, 2, 3];

test('the ground stays tipped from map to map, and lies flat on the way into a page', () => {
  assert.equal(tiltAngle(0, false, 0), 0);
  assert.equal(tiltAngle(1, false, 0), TILT);
  assert.equal(tiltAngle(0.5, false, 0), TILT / 2);
  assert.equal(tiltAngle(1, false, 1), 0);
  assert.equal(tiltAngle(1, false, 0.5), TILT / 2);
  assert.equal(tiltAngle(1, true, 1), TILT);
  assert.equal(tiltAngle(0.5, true, 0.25), TILT / 2);
});

test('a thing does not move sideways when the ground tilts', () => {
  for (const y of [80, 450, 820]) for (const height of [0, 0.35, 1]) {
    const flat = tiltPoint(320, y, height, 0, 450, 160, 0.4);
    const up = tiltPoint(320, y, height, TILT, 450, 160, 0.4);
    assert.equal(flat.x, 320);
    assert.equal(up.x, 320);
    assert.equal(flat.y, y);
  }
  const lifted = tiltPoint(320, 200, 1, TILT, 450, 160, 0);
  const held = tiltPoint(320, 200, 0.2, TILT, 450, 160, 0.2);
  assert.ok(lifted.y < 200);
  assert.equal(held.y, tiltPoint(320, 200, 0, TILT, 450, 160, 0).y);
  assert.equal(heightDamp(100, 200), 1);
  assert.ok(heightDamp(400, 200) < 1 && heightDamp(400, 200) > 0);
});

test('what hangs below rolls up, and a flat span is no height', () => {
  assert.deepEqual([...rollUp(by, order, [1, 1, 1, 1], 'sum')], [4, 2, 1, 1]);
  assert.deepEqual([...rollUp(by, order, [1, 5, 3, 9], 'max')], [9, 9, 3, 9]);
  const fresh = unitRange(rollUp(by, order, [Number.NaN, 10, 5, 30], 'max'));
  assert.deepEqual([...fresh], [1, 1, 0, 1]);
  assert.deepEqual([...unitRange([4, 4, 4])], [0, 0, 0]);
  assert.deepEqual([...unitRange([Number.NaN, 2, 6])], [0, 0, 1]);
});

test('the height offered is what the data has', () => {
  assert.deepEqual(measures(false, false, []).map((m) => m.id), ['much']);
  const list = measures(true, true, [{ id: 'Jug\tholds', label: 'jug holds', unit: 'l' }, { id: 'no', label: 'no unit', unit: '' }]);
  assert.deepEqual(list.map((m) => m.label), ['how much is there', 'what changed', 'who is here', 'jug holds (l)']);
  const at = new Map([['s|bed', 1]]);
  assert.deepEqual([...(hereCounts('s', at, 3, [['garden', 'bed'], ['away']]) ?? [])], [0, 1, 0]);
  assert.equal(hereCounts('s', at, 3, [['nowhere'], []]), undefined);
});

test('a hill is tallest at its peak, and a contour sits on its level', () => {
  const flat = heightField([{ x: 0, y: 0, v: 0 }], 16);
  assert.equal(flat.any, false);
  assert.equal(sampleAt(flat, 0, 0), 0);
  assert.deepEqual(contours(flat), []);
  const hill = heightField([{ x: 0, y: 0, v: 5 }, { x: 6, y: 0, v: 0.2 }], 24);
  assert.ok(sampleAt(hill, 0, 0) > sampleAt(hill, 6, 0));
  const lines = contours(hill);
  assert.ok(lines.length > 0 && lines.every((l) => (LEVELS as readonly number[]).includes(l.level)));
  for (const l of lines) for (let i = 0; i < l.seg.length; i += 2) {
    const z = sampleAt(hill, l.seg[i]!, l.seg[i + 1]!);
    assert.ok(Math.abs(z - l.level) < 1e-3, `${z} on ${l.level}`);
  }
});

test('a number keeps the unit its shape gives it', () => {
  const space = new MemorySpace(n('PERSPECTIVE', 'p', n('NAME', 'P'), n('DNA', null,
    n('MAY', null, n('VALUE', 'create')),
    n('SHAPE', null, n('NAME', 'Jug'), n('LABEL', 'jug'),
      n('PROPERTY', null, n('NAME', 'title'), n('TYPE', 'string'), n('REQUIRED')),
      n('PROPERTY', null, n('NAME', 'holds'), n('TYPE', 'number'), n('UNIT', 'l')),
    ),
  ), n('GROUP', null, n('OF', 'Jug'))));
  const open = (a: string, ask?: Parameters<MemorySpace['open']>[1]) => space.open(a, ask);
  const d = describe(open, 'Jug')!;
  const holds = d.each!.fields.find((f) => f.name === 'holds')!;
  const title = d.each!.fields.find((f) => f.name === 'title')!;
  assert.equal(holds.unit, 'l');
  assert.equal(holds.type, 'number');
  assert.equal(title.unit, undefined);
  const offered = measures(false, false, d.each!.fields.filter((f) => f.type === 'number' && f.unit).map((f) => ({ id: `${d.name}\t${f.name}`, label: `${d.label} ${f.label}`, unit: f.unit! })));
  assert.deepEqual(offered.map((m) => m.label), ['how much is there', 'jug holds (l)']);
});

test('what is held on the tipped ground stays under the pointer while one goes nearer', () => {
  const field = heightField([{ x: -0.3, y: 0.1, v: 5 }, { x: 0.2, y: -0.2, v: 2 }, { x: 0.3, y: 0.3, v: 9 }, { x: 0, y: 0, v: 1 }]);
  const [w, h] = [1440, 900];
  const grip = { mx: 0.3, my: 0.3, x: 980, y: 520 };
  let oy = h / 2;
  for (let scale = 700; scale < 40000; scale *= 1.15) {
    const to = keepAt(field, TILT, w, h, scale, grip, oy);
    assert.ok(to, `at ${scale}`);
    oy = to.y;
    const span = field.size * scale;
    const ground = sampleAt(field, (w / 2 - to.x) / scale, (h / 2 - to.y) / scale);
    const p = tiltPoint(to.x + grip.mx * scale, to.y + grip.my * scale, sampleAt(field, grip.mx, grip.my), TILT, h / 2, span * RISE, ground, heightDamp(span, h * 0.72));
    assert.ok(Math.hypot(p.x - grip.x, p.y - grip.y) < 0.5, `${p.x} ${p.y} at ${scale}`);
  }
});
