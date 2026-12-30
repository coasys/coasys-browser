/**
 * The map with what people put somewhere by hand. The machine lays all of it out as if nobody had (`map.ts`, `treeplace.ts`); then each
 * that has a spot of its own goes there, with all that hangs on it, and nobody else moves. Only where something stands under one of these
 * does it make way: whoever came later goes to the nearest free place. So one that was put somewhere stays there, whatever comes.
 *
 * Places are again a function of the things, the spots and the shape of the window, and of nothing else.
 */
import type { Field } from './arrange';
import type { Chart } from './map';

/** Where one was put, in diameters of the level, and when. */
export interface Hand { x: number; y: number; at: string }
interface Rect { x: number; y: number; w: number; h: number }
/** Between two of them, in pixels. */
const GAP = 7;

/** How much room each takes: half its width and height. A card is wider than the point it is drawn for. */
export function halves(lay: Chart, f: Field): (i: number) => [number, number] {
  const g = GAP / 2 / f.px;
  const one = lay.middle ? -1 : lay.tops[0];
  const own = new Set(one === -1 ? lay.tops : one === undefined ? [] : lay.kids[one]!);
  return (i) => {
    if (lay.box?.w[i]) return [lay.box.w[i]! / 2 + g, lay.box.h[i]! / 2 + g];
    const r = lay.r[i]!;
    if (lay.below[i] || lay.slip?.[i]) return [r * 1.06 + g, r * 1.06 + g];
    return lay.roomy && own.has(i) ? [r * 2.1 + g, r * 1.3 + g] : [r * 1.2 + g, r * 1.2 + g];
  };
}

/** What stands where, looked up by its place. */
class Floor {
  private cells = new Map<number, number[]>();
  readonly at = new Map<number, Rect>();
  constructor(private size: number) {}
  private each(r: Rect, run: (key: number) => boolean | void): boolean {
    const c = (v: number): number => Math.floor(v / this.size) + 5000;
    for (let a = c(r.x - r.w); a <= c(r.x + r.w); a++) for (let b = c(r.y - r.h); b <= c(r.y + r.h); b++) if (run(a * 10_000 + b)) return true;
    return false;
  }
  put(i: number, r: Rect): void {
    this.take(i);
    this.at.set(i, r);
    this.each(r, (k) => { const had = this.cells.get(k); if (had) had.push(i); else this.cells.set(k, [i]); });
  }
  take(i: number): void {
    const had = this.at.get(i);
    if (!had) return;
    this.at.delete(i);
    this.each(had, (k) => { this.cells.set(k, this.cells.get(k)!.filter((x) => x !== i)); });
  }
  /** Whether something else lies there. */
  hits(r: Rect, but: (i: number) => boolean): boolean {
    return this.each(r, (k) => this.cells.get(k)?.some((i) => { if (but(i)) return false; const o = this.at.get(i)!; return Math.abs(o.x - r.x) < o.w + r.w - 1e-9 && Math.abs(o.y - r.y) < o.h + r.h - 1e-9; }));
  }
}
/** Steps away from a point, the nearest first, up to `most`. */
function* round(step: number, most: number): Generator<[number, number]> {
  yield [0, 0];
  for (let ring = 1; ring * step <= most; ring++) { const n = Math.min(40, 8 + 4 * ring); for (let a = 0; a < n; a++) yield [Math.cos((a / n) * 2 * Math.PI) * ring * step, Math.sin((a / n) * 2 * Math.PI) * ring * step]; }
}
const inside = (r: Rect, f: Field): boolean => Math.abs(r.x) + r.w <= f.w / 2 + 1e-9 && Math.abs(r.y) + r.h <= f.h / 2 + 1e-9;
const cellOf = (lay: Chart, f: Field): number => Math.max(30 / f.px, 6 * lay.least);

/** A line of a tree from one box to another, seen from the middle of the second: down, up or to the side, with one bend. */
export function elbow(from: Rect, to: Rect): number[] {
  const [top, foot] = [to.y - to.h, to.y + to.h];
  const way = from.y + from.h < top ? [from.y + from.h, top] : from.y - from.h > foot ? [from.y - from.h, foot] : undefined;
  const rel = (...p: number[]): number[] => p.map((v, k) => v - (k % 2 ? to.y : to.x));
  if (way) { const mid = (way[0]! + way[1]!) / 2; return rel(from.x, way[0]!, from.x, mid, to.x, mid, to.x, way[1]!); }
  const s = Math.sign(to.x - from.x) || 1;
  const [a, b] = [from.x + s * from.w, to.x - s * to.w];
  return rel(a, from.y, (a + b) / 2, from.y, (a + b) / 2, to.y, b, to.y);
}

/** All that hangs on one, and itself. */
export function branch(lay: Chart, i: number): number[] {
  const out = [i];
  for (let k = 0; k < out.length; k++) out.push(...lay.kids[out[k]!]!);
  return out;
}

/** `by`: what each hangs on. `hands`: those with a spot. `born`: when each was made: who came before a thing was put there does not make way for what hangs on it. */
export function byHand(lay: Chart, by: ArrayLike<number>, hands: Map<number, Hand>, f: Field, born: (i: number) => string): Chart {
  if (!hands.size) return lay;
  const n = lay.x.length;
  const out: Chart = { ...lay, x: lay.x.slice(), y: lay.y.slice(), cx: lay.cx.slice(), cy: lay.cy.slice(), hand: Uint8Array.from({ length: n }, (_, i) => Number(hands.has(i))) };
  const half = halves(lay, f);
  const rect = (i: number, x: number, y: number): Rect => { const [w, h] = half(i); return { x, y, w, h }; };
  /** The one with a spot that each goes along with, itself or the nearest above it. */
  const root = new Int32Array(n).fill(-1);
  for (const i of lay.order) root[i] = hands.has(i) ? i : by[i]! >= 0 ? root[by[i]!]! : -1;
  const floor = new Floor(cellOf(lay, f));
  for (let i = 0; i < n; i++) floor.put(i, rect(i, lay.x[i]!, lay.y[i]!));
  const go = (i: number, x: number, y: number): void => { out.cx[i]! += x - out.x[i]!; out.cy[i]! += y - out.y[i]!; out.x[i] = x; out.y[i] = y; floor.put(i, rect(i, x, y)); };
  for (const [i, at] of hands) { const [w, h] = half(i); go(i, clamp(at.x, f.w / 2 - w), clamp(at.y, f.h / 2 - h)); }
  /** The nearest free place, or where it is when there is none. */
  const aside = (i: number, x: number, y: number): [number, number] => {
    const [w, h] = half(i);
    for (const [dx, dy] of round(Math.max(3 / f.px, Math.min(w, h) * 0.7), f.w)) { const r = { x: x + dx, y: y + dy, w, h }; if (inside(r, f) && !floor.hits(r, (k) => k === i)) return [r.x, r.y]; }
    return [x, y];
  };
  const carried = (i: number): boolean => root[i]! >= 0 && !hands.has(i);
  for (const i of lay.order) if (carried(i)) go(i, out.x[by[i]!]! + lay.x[i]! - lay.x[by[i]!]!, out.y[by[i]!]! + lay.y[i]! - lay.y[by[i]!]!);
  const moved = new Uint8Array(n);
  // What hangs on it makes way for who was there before, and for another one that was put there.
  for (const i of lay.order) if (carried(i)) {
    const mine = root[i]!;
    const since = hands.get(mine)!.at;
    if (!floor.hits(rect(i, out.x[i]!, out.y[i]!), (k) => k === i || (k !== mine && root[k] === mine && !moved[k]) || (k === mine && !moved[i]) || (root[k]! < 0 && (k === lay.heap || born(k) > since)))) continue;
    go(i, ...aside(i, out.x[i]!, out.y[i]!));
    moved[i] = 1;
  }
  // And everything else for these.
  for (const i of lay.order) if (root[i]! < 0 && i !== lay.heap) {
    const p = by[i]!;
    const along = p >= 0 && (moved[p] || out.x[p] !== lay.x[p] || out.y[p] !== lay.y[p]) && p !== lay.heap;
    if (along) go(i, out.x[p]! + lay.x[i]! - lay.x[p]!, out.y[p]! + lay.y[i]! - lay.y[p]!);
    if (!floor.hits(rect(i, out.x[i]!, out.y[i]!), (k) => k === i || (root[k]! < 0 && !(along && !moved[k] && out.x[k] === lay.x[k] && by[k] !== p && k !== p)))) continue;
    go(i, ...aside(i, out.x[i]!, out.y[i]!));
    moved[i] = 1;
  }
  if (lay.box) {
    const path = lay.box.path.slice();
    const box = (i: number): Rect => ({ x: out.x[i]!, y: out.y[i]!, w: lay.box!.w[i]! / 2, h: lay.box!.h[i]! / 2 });
    for (let i = 0; i < n; i++) { const p = by[i]!; if (p >= 0 && lay.box.w[i] && lay.box.w[p] && (Math.abs(out.x[i]! - lay.x[i]! - out.x[p]! + lay.x[p]!) > 1e-9 || Math.abs(out.y[i]! - lay.y[i]! - out.y[p]! + lay.y[p]!) > 1e-9)) path[i] = elbow(box(p), box(i)); }
    out.box = { ...lay.box, path };
  }
  return out;
}
const clamp = (v: number, most: number): number => Math.max(-Math.max(0, most), Math.min(Math.max(0, most), v));

/**
 * How far a thing goes that is let go so far from where it stands, with all that hangs on it: there, or to the nearest place where all of
 * that lies on nothing. Where there is no such place near by, the thing itself goes where the hand is, and what hangs on it finds its own.
 */
export function landing(lay: Chart, i: number, dx: number, dy: number, f: Field): [number, number] {
  const all = branch(lay, i);
  const own = new Set(all);
  const half = halves(lay, f);
  const floor = new Floor(cellOf(lay, f));
  for (let k = 0; k < lay.x.length; k++) if (!own.has(k)) { const [w, h] = half(k); floor.put(k, { x: lay.x[k]!, y: lay.y[k]!, w, h }); }
  const free = (ids: number[], a: number, b: number): boolean => ids.every((k) => { const [w, h] = half(k); const r = { x: lay.x[k]! + a, y: lay.y[k]! + b, w, h }; return inside(r, f) && !floor.hits(r, () => false); });
  const [w, h] = half(i);
  // Never outside of what one sees at first.
  [dx, dy] = [clamp(lay.x[i]! + dx, f.w / 2 - w) - lay.x[i]!, clamp(lay.y[i]! + dy, f.h / 2 - h) - lay.y[i]!];
  for (const [a, b] of round(6 / f.px, 150 / f.px)) if (free(all, dx + a, dy + b)) return [dx + a, dy + b];
  for (const [a, b] of round(6 / f.px, f.w)) if (free([i], dx + a, dy + b)) return [dx + a, dy + b];
  return [dx, dy];
}
