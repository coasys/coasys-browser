/**
 * Which calls of a place stand on its map, and where: numbers only. Many calls must not bury the map, so a few stand there and the others
 * wait in one closed pile. Nothing of the map moves for them, and none of them lies on a thing of it: they take what is free beside the tree.
 */
import type { Field } from '../map/arrange';
import type { Chart } from '../map/map';

/** A call as the map needs it. `until`: nothing while it runs, or when nobody knows. `out`: how many things came out of it. */
export interface Rung { id: string; since: string; live: boolean; out: number }
/** Always the last ones, and so many older ones that something came out of. */
const [LAST, OUT] = [2, 3];
/** Those that run, the last ones, and the newest of those something came out of. The others, the last first, are the pile. */
export function stand<T extends Rung>(calls: T[], narrow = false): { there: T[]; pile: T[] } {
  const all = [...calls].sort((a, b) => Number(b.live) - Number(a.live) || (a.since < b.since ? 1 : a.since > b.since ? -1 : a.id < b.id ? -1 : 1));
  const over = all.filter((c) => !c.live);
  const [last, out] = narrow ? [1, 1] : [LAST, OUT];
  const old = new Set([...over.slice(0, last), ...over.slice(last).filter((c) => c.out).slice(0, out)]);
  // One alone needs no pile: it stands there itself.
  const rest = over.filter((c) => !old.has(c));
  const pile = rest.length > 1 ? rest : [];
  return { there: all.filter((c) => c.live || old.has(c) || !pile.length), pile };
}

type Box = readonly [number, number, number, number];
const share = (a: Box, b: Box): number => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
/** So many steps the free window is gone through in. */
const STEPS = 26;
/**
 * The middle of each, as the map counts: so many parts of its width. `size`: how wide and high one is. `kept`: what the browser has over
 * the map at the window's edge. What has no room in the window stands beyond the last thing, to the right, one below the other.
 */
export function spotsFor(m: Pick<Chart, 'x' | 'y' | 'r' | 'below' | 'middle' | 'box'>, f: Field, n: number, size: [number, number], kept: Box[] = []): { x: number; y: number }[] {
  const [w, h] = size;
  const things: Box[] = [...m.x.keys()].map((i) => {
    const [a, b] = m.box && m.box.w[i]! > 0 ? [m.box.w[i]! / 2, m.box.h[i]! / 2] : [m.r[i]! * (m.below[i] ? 1.1 : 1.5), m.r[i]! * 1.1];
    return [m.x[i]! - a, m.y[i]! - b, m.x[i]! + a, m.y[i]! + b];
  });
  if (m.middle) things.push([m.middle.x - m.middle.r, m.middle.y - m.middle.r, m.middle.x + m.middle.r, m.middle.y + m.middle.r]);
  const far = things.reduce((a, t) => Math.max(a, t[2]), -Infinity);
  const out: { x: number; y: number }[] = [];
  let over = 0;
  // A little room between two.
  const [gw, gh] = [w * 1.06, h * 1.12];
  for (let k = 0; k < n; k++) {
    let best: { x: number; y: number } | undefined;
    let least = Infinity;
    for (let i = 0; i <= STEPS; i++) for (let j = 0; j <= STEPS; j++) {
      const [x, y] = [f.w / 2 - gw / 2 - (i / STEPS) * (f.w - gw), -f.h / 2 + gh / 2 + (j / STEPS) * (f.h - gh)];
      // In one row or column with the one before, at the right, not far from the upper edge.
      const was = out.at(-1);
      const cost = (was ? Math.hypot(x - was.x, (y - was.y) * 1.2) + Math.min(Math.abs(x - was.x), Math.abs(y - was.y)) : (f.w / 2 - x) * 0.6 + (y + f.h / 2));
      if (cost >= least) continue;
      const mine: Box = [x - gw / 2, y - gh / 2, x + gw / 2, y + gh / 2];
      if ([...kept, ...out.map((o): Box => [o.x - w / 2, o.y - h / 2, o.x + w / 2, o.y + h / 2]), ...things].some((t) => share(mine, t) > 1e-9)) continue;
      (least = cost), (best = { x, y });
    }
    out.push(best ?? { x: Math.max(far, f.w / 2) + gw * 0.7, y: -f.h / 2 + gh * (0.5 + over++) });
  }
  return out;
}

/** How long the line to a thing that just came out of a running call is seen, in ms. The fade in `callnodes.css` takes as long. */
export const NEW_FOR = 2000;
/**
 * Which lines lead from a call, of what came out of it. All while the call is pointed at, has the keys or is chosen (`on`), running or
 * not. Else only the one to the thing that is chosen, and those to what has just come out: `since` says when that was.
 */
export function linesOf(out: readonly string[], on: boolean, chosen: string | undefined, since: ReadonlyMap<string, number>, now: number, max: number): { x: string; lit: boolean; age?: number }[] {
  return out.flatMap((x, no): { x: string; lit: boolean; age?: number }[] => {
    if ((on && no < max) || x === chosen) return [{ x, lit: true }];
    const at = since.get(x);
    return at !== undefined && now - at < NEW_FOR && no < max ? [{ x, lit: false, age: now - at }] : [];
  });
}
