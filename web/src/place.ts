/**
 * Where all things of a place stand, when some of its kinds make a tree: that alone is laid out, round or as a tree. What else hangs on it
 * (a note at a goal) is put beside it like a slip of paper, and what hangs on nothing waits in a heap at the edge. So the tree is where it
 * is, and as big, whether there are notes or not: one more of them moves nothing.
 */
import type { Field } from './arrange';
import { chart, type Chart } from './map';
import { BOX, placeTree } from './treeplace';

const GOLDEN = 2.399963229728653;
const TAU = Math.PI * 2;
/** The heap is so big, in pixels, and on a small window. */
const HEAP = { r: 44, small: 24 };
/** A slip is so big, for what it hangs on; so many stand round one before they get smaller, and with so many nobody looks for a free spot. */
const SLIP = { r: 0.3, round: 12, most: 60 };

export interface Parted { /** Which of them are the tree itself. */ core: Uint8Array; /** Those that begin what is loose. */ loose: number[] }
/**
 * What is the tree, and what is loose. `own`: whether each is of a kind that makes a tree. One of these with nothing above and below it is
 * loose too, once there is more in the trees than there are such; and what others make a tree of is one as well, when it is the greater
 * part. `tied`: whether something stands elsewhere that hangs on it too. Undefined when there is no tree to speak of.
 */
export function parted(by: ArrayLike<number>, own: ArrayLike<number | boolean>, tied?: ArrayLike<number | boolean>, /** Those that somebody put somewhere: they wait no more. */ hands?: ReadonlyMap<number, unknown>): Parted | undefined {
  const n = by.length;
  const [root, kids, ownKids] = [new Int32Array(n).fill(-1), new Uint8Array(n), new Uint8Array(n)];
  for (let i = 0; i < n; i++) { const p = by[i]!; if (p >= 0) { kids[p] = 1; if (own[i] && own[p]) ownKids[p] = 1; } }
  for (let i = 0; i < n; i++) { const way: number[] = []; let x = i; while (root[x]! < 0 && by[x]! >= 0) way.push(x), (x = by[x]!); const r = root[x]! < 0 ? x : root[x]!; root[x] = r; for (const w of way) root[w] = r; }
  const alone = (i: number): boolean => by[i]! < 0 && !ownKids[i] && !tied?.[i];
  let [trees, single, others] = [0, 0, 0];
  for (let i = 0; i < n; i++) if (own[i]) alone(i) ? single++ : trees++; else if (!own[root[i]!] && kids[root[i]!]) others++;
  if (!trees && !single) return undefined;
  const core = Uint8Array.from({ length: n }, (_, i) => Number(own[i] ? !(alone(i) && trees > single) : !own[root[i]!] && kids[root[i]!]! > 0 && others > trees + single));
  return { core, loose: Array.from({ length: n }, (_, i) => i).filter((i) => by[i]! < 0 && !core[i] && !hands?.has(i)) };
}

/** Whether a circle lies on one of these: looked up by where they are. */
class Ground {
  private cells = new Map<string, [number, number, number][]>();
  constructor(private size: number) {}
  add(x: number, y: number, r: number): void {
    const c = (v: number): number => Math.floor(v / this.size);
    for (let a = c(x - r); a <= c(x + r); a++) for (let b = c(y - r); b <= c(y + r); b++) { const key = `${a} ${b}`; const had = this.cells.get(key); if (had) had.push([x, y, r]); else this.cells.set(key, [[x, y, r]]); }
  }
  free(x: number, y: number, r: number): boolean {
    const c = (v: number): number => Math.floor(v / this.size);
    for (let a = c(x - r); a <= c(x + r); a++) for (let b = c(y - r); b <= c(y + r); b++) for (const [u, v, s] of this.cells.get(`${a} ${b}`) ?? []) if (Math.hypot(u - x, v - y) < r + s) return false;
    return true;
  }
}

/**
 * All of it. `own`: whether each is of a kind that makes a tree; `lines`: how many the name of each takes. `by` comes back with what is
 * loose hanging on the heap, which is one more at the end when there is anything in it. Undefined when there is no tree to speak of.
 */
export function placed(by: ArrayLike<number>, own: ArrayLike<number | boolean>, f: Field, tree: boolean, lines?: ArrayLike<number>, tied?: ArrayLike<number | boolean>, hands?: ReadonlyMap<number, unknown>): { by: Int32Array; lay: Chart } | undefined {
  const p = parted(by, own, tied, hands);
  if (!p) return undefined;
  const ids = [...p.core.keys()].filter((i) => p.core[i]);
  const no = new Int32Array(by.length).fill(-1);
  ids.forEach((i, k) => { no[i] = k; });
  const main = ids.map((i) => (by[i]! < 0 ? -1 : no[by[i]!]!));
  const it = tree ? placeTree(main, f, lines && ids.map((i) => lines[i]!)) : chart(main, f);
  const n = by.length + (p.loose.length ? 1 : 0);
  const heap = p.loose.length ? n - 1 : -1;
  const up = Int32Array.from({ length: n }, (_, i) => (i === heap ? -1 : by[i]! >= 0 ? by[i]! : p.core[i] || hands?.has(i) ? -1 : heap));
  const kids: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) if (up[i]! >= 0) kids[up[i]!]!.push(i);
  // Those of the tree first, as they are laid.
  for (const k of kids) if (k.length > 1) k.sort((a, b) => (p.core[b] ?? 0) - (p.core[a] ?? 0) || a - b);
  /** Loose ones that were put somewhere by hand: each is as big as those with nothing on them are. */
  const free = [...(hands?.keys() ?? [])].filter((i) => by[i]! < 0 && !p.core[i]);
  const tops = [...it.tops.map((k) => ids[k]!), ...free, ...(heap < 0 ? [] : [heap])];
  const order = [...tops];
  for (let i = 0; i < order.length; i++) order.push(...kids[order[i]!]!);
  const below = new Int32Array(n);
  for (let q = n - 1; q >= 0; q--) { const i = order[q]!; const u = up[i]!; if (u >= 0 && (!p.core[u] || p.core[i])) below[u]! += below[i]! + 1; }
  const [x, y, r, reach, cx, cy] = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  const slip = Uint8Array.from({ length: n }, (_, i) => Number(!p.core[i] && !free.includes(i)));
  const box = it.box && { w: new Float64Array(n), h: new Float64Array(n), path: Array.from({ length: n }, (): number[] => []), k: it.box.k };
  ids.forEach((i, k) => { (x[i] = it.x[k]!), (y[i] = it.y[k]!), (r[i] = it.r[k]!), (reach[i] = it.reach[k]!), (cx[i] = it.cx[k]!), (cy[i] = it.cy[k]!); if (box) (box.w[i] = it.box!.w[k]!), (box.h[i] = it.box!.h[k]!), (box.path[i] = it.box!.path[k]!); });
  const spot = (i: number, a: number, b: number, s: number): void => { (x[i] = cx[i] = a), (y[i] = cy[i] = b), (r[i] = reach[i] = s); };
  if (free.length) {
    const ends = ids.filter((i) => !below[i]).map((i) => r[i]!).sort((a, b) => a - b);
    const usual = ends.length ? ends[ends.length >> 1]! : HEAP.r / f.px;
    for (const i of free) {
      spot(i, 0, 0, box ? 0 : usual);
      if (box) { const [w, h] = [(BOX.w * box.k) / f.px, ((BOX.h + BOX.line * ((lines?.[i] ?? 1) - 1)) * box.k) / f.px]; (box.w[i] = w), (box.h[i] = h), (r[i] = reach[i] = h / 2); }
    }
  }
  const some = ids.some((i) => kids[i]!.some((c) => slip[c]));
  const ground = new Ground(Math.max(1e-4, 4 * (ids.length ? r[ids[ids.length >> 1]!]! : 0.01)));
  if (some && !box) for (const i of ids) ground.add(x[i]!, y[i]!, r[i]!);
  /** What hangs on one like slips of paper. */
  const pin = (i: number): void => {
    const list = kids[i]!.filter((c) => slip[c]);
    if (!list.length) return;
    // Beside many they are smaller, and all of them take no more room than before.
    const s = SLIP.r * r[i]! * Math.min(1, Math.sqrt(SLIP.round / list.length));
    if (box && !slip[i]) {
      // At the right of its box, where there is always a gap, one under the other.
      const small = Math.min(s, box.h[i]! / list.length / 2.3);
      list.forEach((c, k) => spot(c, x[i]! + box.w[i]! / 2 + s * 1.35, y[i]! - box.h[i]! / 2 + (k * 2.3 + 1) * small, small));
    } else {
      // One with something on it is a circle; another one is a card, wider than high. Under it is the first free spot, and then round it.
      const card = !below[i] && !slip[i];
      const at = (k: number, ring: number): [number, number] => {
        const a = Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (TAU / 14);
        const far = r[i]! * (card ? 1.35 : 1.12) + s * (1.3 + ring * 2.4);
        return [x[i]! + Math.cos(a) * far * (card ? 1.35 : 1), y[i]! + Math.sin(a) * far];
      };
      let [k, ring] = [0, 0];
      for (const c of list) {
        let to = at(k, ring);
        for (let tries = 0; list.length <= SLIP.most && tries < 56 && !ground.free(...to, s * 1.05); tries++) { if (++k >= 14) (k = 0), ring++; to = at(k, ring); }
        spot(c, ...to, s);
        ground.add(...to, s);
        if (++k >= 14) (k = 0), ring++;
      }
    }
  };
  if (heap >= 0) {
    // At the right edge, low: clear of the tree where there is such a spot.
    const R = (f.w * f.px < 700 ? HEAP.small : HEAP.r) / f.px;
    const at = f.w / 2 - R;
    const wide = (i: number): number => (box ? box.w[i]! / 2 : r[i]! * (below[i] ? 1 : 2.1));
    const high = (i: number): number => (box ? box.h[i]! / 2 : r[i]! * 1.3);
    const near = ids.filter((i) => x[i]! + wide(i) > at - R);
    const free = (v: number): boolean => near.every((i) => Math.hypot(Math.max(0, at - x[i]! - wide(i)), Math.max(0, Math.abs(v - y[i]!) - high(i))) > R * 1.1);
    const low = f.h / 2 - R * 1.7;
    let v = Math.min(low, f.h * 0.3);
    for (let k = 0; k < 24; k++) { const to = Math.min(low, f.h * 0.3) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (f.h / 26); if (to <= low && to > -f.h / 2 + 2 * R && free(to)) { v = to; break; } }
    spot(heap, at, v, R * 0.36);
    reach[heap] = R;
    const list = kids[heap]!;
    const s = Math.min(R * 0.24, (R * 0.62) / Math.sqrt(list.length));
    list.forEach((c, k) => { const far = Math.sqrt((R * 0.36 + s * 1.3) ** 2 + ((k * ((R - s) ** 2 - (R * 0.36 + s * 1.3) ** 2)) / Math.max(6, list.length))); spot(c, at + far * Math.cos(k * GOLDEN), v + far * Math.sin(k * GOLDEN), Math.min(s, R * 0.24) * 0.8); });
  }
  for (const i of order) if (i !== heap) pin(i);
  let least = Infinity;
  for (const v of r) least = Math.min(least, v);
  return { by: up, lay: { least, roomy: it.roomy, x, y, r, reach, cx, cy, kids, tops, below, order, slip, ...(heap < 0 ? {} : { heap }), ...(box ? { box } : {}), ...(it.middle ? { middle: it.middle } : {}) } };
}
