// from coasys/we, packages/module-system/call/src/strip.test.ts, commit 0e712f95e42fa90fca82027ca8384b94241f9deb, MIT
import assert from 'node:assert/strict';
import { test } from 'node:test';

const describe = (_name: string, fn: () => void) => fn();

import { MIN_STRIP_TILE_PX, solveStrip, STRIP_MAX } from '../src/calls/strip.ts';

const eq = (actual: unknown, expected: unknown): void => {
  const norm = (v: unknown): unknown => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v;
  assert.deepEqual(norm(actual), norm(expected));
};
const match = (actual: object | undefined, expected: object): void => {
  assert.ok(actual);
  for (const [k, v] of Object.entries(expected)) assert.deepEqual((actual as Record<string, unknown>)[k], v);
};

/**
 * The filmstrip's arithmetic, at the participant counts that make it interesting.
 *
 * Separate from the store's tests because the store cannot be driven through those counts without a
 * whole call behind it — which is exactly why this is a pure function.
 */


const A = 16 / 9;
const solve = (count: number, width: number, height: number) =>
  solveStrip(count, { width, height }, { aspect: A, gap: 12 });

describe('solveStrip', () => {
  test('runs down the side of a panel wider than a tile, and underneath one that is not', () => {
    // Where the leftover room is: a 16:9 spotlight in a wider panel is limited by the height, so
    // what is spare is horizontal. Backwards, the strip takes the axis the spotlight was short of.
    assert.equal(solve(2, 1896, 876).side, true);
    assert.equal(solve(2, 416, 1176).side, false);
  });

  test('gives the tiles a share each while they stay worth looking at', () => {
    // The ordinary case, and it must not change: two other people on a full-screen desktop.
    const strip = solve(2, 1896, 876);
    assert.equal(strip.scroll, false);
    assert.equal(strip.thickness, Math.round(1896 * STRIP_MAX));
  });

  test('scrolls instead of shrinking past reading', () => {
    /*
      The case this exists for: a panel docked along an edge with ten other people in it. Divided
      between them, the strip's axis gave about thirty pixels a tile — a coloured rectangle rather
      than a person, and the strip is the only place some of them appear at all.
    */
    const wideShort = solve(10, 1576, 276);
    assert.equal(wideShort.scroll, true);
    assert.equal(wideShort.tile, Math.round(MIN_STRIP_TILE_PX / A));

    const tallNarrow = solve(10, 416, 876);
    assert.equal(tallNarrow.scroll, true);
    assert.equal(tallNarrow.tile, MIN_STRIP_TILE_PX);
  });

  test('never lets the strip take more than its share of the stage', () => {
    // Uncapped, one other participant is nearly half the stage — the arrangement spotlight exists to
    // get away from. Checked across counts rather than at the one that motivated it.
    for (const count of [1, 2, 3, 5, 8, 12]) {
      for (const [w, h] of [
        [1896, 876],
        [1576, 276],
        [416, 1176],
        [416, 876],
      ]) {
        const strip = solve(count, w, h);
        const across = strip.side ? w : h;
        assert.ok((strip.thickness) <= (Math.round(across * STRIP_MAX) + 1));
      }
    }
  });

  test('lets the cap win when the panel is too small for both', () => {
    // A cap that forces the tiles below their minimum still applies: the picture somebody asked to
    // see should not be the one that pays for a panel with no room in it.
    const strip = solve(6, 300, 200);
    assert.ok((strip.thickness) <= (Math.round(300 * STRIP_MAX) + 1));
  });

  test('answers something usable before anything has been measured', () => {
    const strip = solve(3, 0, 0);
    assert.ok((strip.tile) >= (0));
    assert.ok((strip.thickness) >= (0));
  });
});
