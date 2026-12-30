// from coasys/we, packages/design-system/utils/src/tiling.test.ts, commit 0e712f95e42fa90fca82027ca8384b94241f9deb, MIT
import assert from 'node:assert/strict';
import { test } from 'node:test';

const describe = (_name: string, fn: () => void) => fn();

import { parseAspect, solveTiling } from '../src/calls/tiling.ts';

const eq = (actual: unknown, expected: unknown): void => {
  const norm = (v: unknown): unknown => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v;
  assert.deepEqual(norm(actual), norm(expected));
};
const match = (actual: object | undefined, expected: object): void => {
  assert.ok(actual);
  for (const [k, v] of Object.entries(expected)) assert.deepEqual((actual as Record<string, unknown>)[k], v);
};



const video = { aspect: 16 / 9 };
const solve = (count: number, width: number, height: number, extra = {}) =>
  solveTiling(count, { width, height }, { ...video, ...extra });

describe('solveTiling', () => {
  test('stacks vertically in a tall box and horizontally in a wide one', () => {
    // The whole point. Two people in a square panel want one column; drag it wide and they want
    // two. A column count derived from the participant count alone — which is what the call stage
    // did — answers 2 in both cases, and letterboxes badly in the first.
    eq(solve(2, 600, 600), { columns: 1, rows: 2 });
    eq(solve(2, 1800, 600), { columns: 2, rows: 1 });
  });

  test('picks a square-ish grid for four in a square box, and one row when it is wide enough', () => {
    eq(solve(4, 800, 800), { columns: 2, rows: 2 });
    eq(solve(4, 3200, 500), { columns: 4, rows: 1 });
  });

  test('stacks a tall narrow panel into a single column', () => {
    // A 440x900 side dock: three 16:9 tiles across it would be thumbnails.
    eq(solve(3, 440, 900), { columns: 1, rows: 3 });
  });

  test('never leaves a tile smaller than some other arrangement would', () => {
    // The property that matters, checked exhaustively rather than case by case.
    const sizeAt = (count: number, columns: number, w: number, h: number) => {
      const rows = Math.ceil(count / columns);
      return Math.min(w / columns, (h / rows) * (16 / 9));
    };
    for (const count of [2, 3, 5, 6, 7, 9, 12]) {
      for (const [w, h] of [
        [1600, 900],
        [900, 1600],
        [1000, 1000],
        [2400, 400],
        [400, 2400],
      ]) {
        const { columns } = solve(count, w, h);
        const chosen = sizeAt(count, columns, w, h);
        for (let c = 1; c <= count; c++) {
          assert.ok((chosen) >= (sizeAt(count, c, w, h) - 1e-9));
        }
      }
    }
  });

  test('leaves the tiles fitting inside the box, gaps included', () => {
    // The invariant that makes "one participant never scrolls" a property of the arrangement rather
    // than something to test for. Gaps are part of it: solved without them, the tiles come out a
    // little too big and the last row is clipped.
    for (const count of [1, 2, 3, 4, 5, 8, 11]) {
      for (const gap of [0, 12, 48]) {
        for (const [w, h] of [
          [1600, 900],
          [900, 1600],
          [1000, 1000],
          [440, 900],
        ]) {
          const { columns, rows } = solve(count, w, h, { gap });
          const tileW = Math.min((w - (columns - 1) * gap) / columns, ((h - (rows - 1) * gap) / rows) * (16 / 9));
          const tileH = tileW / (16 / 9);
          assert.ok((columns * tileW + (columns - 1) * gap) <= (w + 1e-9));
          assert.ok((rows * tileH + (rows - 1) * gap) <= (h + 1e-9));
        }
      }
    }
  });

  test('holds the current arrangement until a challenger is meaningfully better', () => {
    // Dragging a panel across a threshold otherwise flickers between two arrangements — which are,
    // exactly there, almost equally good.
    const atThreshold = { width: 1067, height: 600 };
    const free = solveTiling(2, atThreshold, video);
    const held = solveTiling(2, atThreshold, { ...video, current: { columns: 1, rows: 2 } });
    eq(held, { columns: 1, rows: 2 });
    // …but a decisive change still switches.
    eq(solveTiling(2, { width: 2400, height: 400 }, { ...video, current: { columns: 1, rows: 2 } }), {
      columns: 2,
      rows: 1,
    });
    assert.ok((free.columns) >= (1));
  });

  test('answers something usable before anything has been measured', () => {
    eq(solve(4, 0, 0), { columns: 4, rows: 1 });
    eq(solveTiling(4, { width: 0, height: 0 }, { ...video, current: { columns: 2, rows: 2 } }), {
      columns: 2,
      rows: 2,
    });
    eq(solve(1, 800, 600), { columns: 1, rows: 1 });
    eq(solve(0, 800, 600), { columns: 1, rows: 1 });
  });
});

describe('parseAspect', () => {
  test('takes the CSS spellings', () => {
    assert.ok(Math.abs((parseAspect('16 / 9')) - (16 / 9)) < 1e-5);
    assert.ok(Math.abs((parseAspect('16/9')) - (16 / 9)) < 1e-5);
    assert.ok(Math.abs((parseAspect('1.5')) - (1.5)) < 1e-5);
    assert.ok(Math.abs((parseAspect(4 / 3)) - (4 / 3)) < 1e-5);
  });

  test('falls back rather than producing NaN tracks', () => {
    assert.ok(Math.abs((parseAspect(undefined)) - (16 / 9)) < 1e-5);
    assert.ok(Math.abs((parseAspect('nonsense')) - (16 / 9)) < 1e-5);
    assert.ok(Math.abs((parseAspect('16 / 0')) - (16 / 9)) < 1e-5);
  });
});
