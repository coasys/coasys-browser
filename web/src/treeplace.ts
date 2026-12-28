/**
 * The same map, laid as a tree. Those that hang on nothing stand in a row. What hangs on them stands in a row beneath,
 * and each of those is a little smaller: a child is 0.85 of what it hangs on, the same step the walkable tree uses.
 * One row, in the order they were made, so one more sibling takes a place at the end and the others keep their spacing.
 * A circle in the data is opened once and then it is a tree; nothing here walks it twice.
 *
 * Places are a function of the things and of the shape of the window, and of nothing else. The shape is the one `chart`
 * returns, so the map can be drawn from either. A thing's own circle is its body: the rows are the tree, and there is
 * no circle round all that hangs on one, and so no line has to cross a card.
 *
 * Changing over is one movement. The places are mixed from where they were to where they are going, and the one that
 * is held stays where it is, so the eye stays on it.
 */
import type { Field } from './arrange';
import type { Chart } from './map';

/** A level deeper is so much smaller. */
export const CHILD = 0.85;
/** How long the change from one laying to the other takes. */
export const MOVE = 700;
/** Along a row, in radii of the thing: far enough that two cards do not meet. */
const GAP = 1.35;
/** Beneath a body, in its radii, before the row that hangs on it. */
const AIR = 0.9;

/** How far a movement is along, from 0 to 1: slow at both ends. */
export function ease(t: number): number {
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  return u * u * (3 - 2 * u);
}

const clock = (): number => (typeof performance !== 'undefined' ? performance.now() : 0);
const span = (): number => {
  try {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return 1;
  } catch { /* Where there is no window the movement takes as long as it says. */ }
  return MOVE;
};

/** What each hangs on, once a circle has been opened. A parent that is not one of them hangs on nothing. */
function opened(by: ArrayLike<number>, n: number): Int32Array {
  const up = new Int32Array(n);
  const colour = new Uint8Array(n);
  const raw = (i: number): number => { const p = by[i]!; return p !== i && p >= 0 && p < n && Number.isInteger(p) ? p : -1; };
  for (let s = 0; s < n; s++) {
    if (colour[s]) continue;
    const path: number[] = [];
    let x = s;
    while (x >= 0 && colour[x] === 0) colour[x] = 1, path.push(x), (x = raw(x));
    const back = x >= 0 && colour[x] === 1;
    for (let k = 0; k < path.length; k++) up[path[k]!] = k === path.length - 1 && back ? -1 : raw(path[k]!), colour[path[k]!] = 2;
  }
  return up;
}

/** So small may the smallest be in one row, of the shorter side of the level. */
const READ = 0.01;
/** The radius of the smallest, when all of it is fitted into the field. */
function small(x: Float64Array, y: Float64Array, rad: Float64Array, field: Field): number {
  let [x0, x1, y0, y1, least] = [Infinity, -Infinity, Infinity, -Infinity, Infinity];
  for (let i = 0; i < rad.length; i++) (x0 = Math.min(x0, x[i]! - rad[i]!)), (x1 = Math.max(x1, x[i]! + rad[i]!)), (y0 = Math.min(y0, y[i]! - rad[i]!)), (y1 = Math.max(y1, y[i]! + rad[i]!)), (least = Math.min(least, rad[i]!));
  return least * Math.min(field.w / Math.max(1e-9, x1 - x0), field.h / Math.max(1e-9, y1 - y0));
}
/** Boxes in rows, in their order: about as wide for their height as `shape`. Where each begins, and how much room all take. */
function rows(w: number[], h: number[], gap: number, shape: number): { x: number[]; y: number[]; w: number; h: number } {
  let [most, area] = [0, 0];
  for (let i = 0; i < w.length; i++) (most = Math.max(most, w[i]!)), (area += (w[i]! + gap) * (h[i]! + gap));
  const width = Math.max(most, Math.sqrt(area * shape) * 1.04);
  const out = { x: [] as number[], y: [] as number[], w: 0, h: 0 };
  let [at, top, tall, from] = [0, 0, 0, 0];
  const lines: [number, number, number][] = [];
  for (let i = 0; i < w.length; i++) {
    if (at > 0 && at + w[i]! > width) lines.push([from, i, at - gap]), (top += tall + gap), (at = 0), (tall = 0), (from = i);
    out.x.push(at); out.y.push(top);
    at += w[i]! + gap; tall = Math.max(tall, h[i]!); out.w = Math.max(out.w, at - gap);
  }
  lines.push([from, w.length, at - gap]);
  // Each row stands in the middle beneath the thing.
  for (const [a, b, long] of lines) for (let j = a; j < b; j++) out.x[j]! += (out.w - long) / 2;
  out.h = top + tall;
  return out;
}
/** The tree in rows: first those with nothing on them, close together, then those with something, each a block of its own. */
function packed(kids: number[][], tops: number[], order: number[], rad: Float64Array, shape: number, x: Float64Array, y: Float64Array): void {
  const n = rad.length;
  const [w, h] = [new Float64Array(n), new Float64Array(n)];
  const inside: { ids: number[]; x: number[]; y: number[] }[] = [];
  const lay = (list: number[], gapOf: number, want: number) => {
    const [bare, full] = [list.filter((c) => !kids[c]!.length), list.filter((c) => kids[c]!.length)];
    const put = { ids: [...bare, ...full], x: [] as number[], y: [] as number[], w: 0, h: 0 };
    const [a, b] = [rows(bare.map((c) => w[c]!), bare.map((c) => h[c]!), bare.length ? rad[bare[0]!]! * 0.5 : 0, Math.max(want, 2)), rows(full.map((c) => w[c]!), full.map((c) => h[c]!), gapOf, want)];
    put.w = Math.max(a.w, b.w);
    const under = bare.length && full.length ? a.h + gapOf * 0.7 : 0;
    for (let i = 0; i < bare.length; i++) put.x.push(a.x[i]! + (put.w - a.w) / 2), put.y.push(a.y[i]!);
    for (let i = 0; i < full.length; i++) put.x.push(b.x[i]! + (put.w - b.w) / 2), put.y.push(b.y[i]! + under);
    put.h = full.length ? under + b.h : a.h;
    return put;
  };
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k]!;
    const d = 2 * rad[i]!;
    if (!kids[i]!.length) { w[i] = h[i] = d; continue; }
    const put = lay(kids[i]!, d * 0.55, 1.5);
    w[i] = Math.max(d, put.w);
    h[i] = d * (1 + AIR / 2) + put.h;
    for (let j = 0; j < put.ids.length; j++) (put.x[j]! += (w[i]! - put.w) / 2), (put.y[j]! += d * (1 + AIR / 2));
    inside[i] = put;
  }
  const all = lay(tops, 2 * (rad[tops[0]!] ?? 1) * 1.1, shape);
  const at = (c: number, left: number, top: number) => { x[c] = left + w[c]! / 2; y[c] = top + rad[c]!; };
  all.ids.forEach((c, j) => at(c, all.x[j]!, all.y[j]!));
  for (const i of order) {
    const put = inside[i];
    if (put) put.ids.forEach((c, j) => at(c, x[i]! - w[i]! / 2 + put.x[j]!, y[i]! - rad[i]! + put.y[j]!));
  }
}

/** `by`: what each hangs on, by its number, or -1. The same shape `chart` returns. */
export function placeTree(by: ArrayLike<number>, field: Field): Chart {
  const n = by.length;
  const up = n ? opened(by, n) : new Int32Array();
  const kids: number[][] = Array.from({ length: n }, () => []);
  const tops: number[] = [];
  for (let i = 0; i < n; i++) if (up[i]! >= 0) kids[up[i]!]!.push(i); else tops.push(i);
  const seen = new Uint8Array(n);
  const order: number[] = [];
  for (const t of tops) if (!seen[t]) seen[t] = 1, order.push(t);
  for (let i = 0; i < order.length; i++) for (const c of kids[order[i]!]!) if (!seen[c]) seen[c] = 1, order.push(c);
  for (let i = 0; i < n; i++) if (!seen[i]) seen[i] = 1, tops.push(i), order.push(i), (up[i] = -1);
  const below = new Int32Array(n);
  for (let k = order.length - 1; k >= 0; k--) { const i = order[k]!; const p = up[i]!; if (p >= 0) below[p]! += below[i]! + 1; }
  const depth = new Int32Array(n);
  for (const i of order) { const p = up[i]!; if (p >= 0) depth[i] = depth[p]! + 1; }
  const rad = new Float64Array(n);
  for (let i = 0; i < n; i++) rad[i] = CHILD ** depth[i]!;
  const wide = new Float64Array(n);
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k]!;
    let sum = 0;
    for (const c of kids[i]!) sum += wide[c]!;
    wide[i] = Math.max(2 * rad[i]! * GAP, sum);
  }
  const [x, y] = [new Float64Array(n), new Float64Array(n)];
  let left = 0;
  for (const t of tops) (x[t] = left + wide[t]! / 2), (y[t] = rad[t]!), (left += wide[t]!);
  for (const i of order) {
    const list = kids[i]!;
    if (!list.length) continue;
    let sum = 0;
    for (const c of list) sum += wide[c]!;
    let at = x[i]! - sum / 2;
    const top = y[i]! + rad[i]! * (1 + AIR);
    for (const c of list) (x[c] = at + wide[c]! / 2), (y[c] = top + rad[c]!), (at += wide[c]!);
  }
  // With many of them one row is a line that nobody can read. Then what hangs on a thing stands in rows beneath it.
  if (n && small(x, y, rad, field) < READ * Math.min(field.w, field.h)) packed(kids, tops, order, rad, field.w / field.h, x, y);
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [x[i]! - rad[i]!, x[i]! + rad[i]!, y[i]! - rad[i]!, y[i]! + rad[i]!];
    if (a < x0) x0 = a;
    if (b > x1) x1 = b;
    if (c < y0) y0 = c;
    if (d > y1) y1 = d;
  }
  // A small tree stays a small tree: the first row does not grow to fill the window.
  const bw = Math.max(1e-9, x1 - x0);
  const bh = Math.max(1e-9, y1 - y0);
  const k = n ? Math.min((field.w * 0.96) / bw, (field.h * 0.96) / bh, 0.18 * Math.min(field.w, field.h)) : 1;
  const [mx, my] = n ? [(x0 + x1) / 2, (y0 + y1) / 2] : [0, 0];
  const r = new Float64Array(n);
  for (let i = 0; i < n; i++) (x[i] = (x[i]! - mx) * k), (y[i] = (y[i]! - my) * k), (r[i] = rad[i]! * k);
  let least = n ? Infinity : 0;
  for (const v of r) if (v < least) least = v;
  return { least, roomy: n <= 40 && tops.length <= 14, x, y, r, reach: r.slice(), cx: x.slice(), cy: y.slice(), kids, tops, below, order };
}

/** `from` and `to` mixed by `t` (0 is `from`). `hold` stays at its place in `from`, and everything else moves with it. */
export function mixPlace(from: Chart, to: Chart, t: number, hold = -1): Chart {
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  const n = Math.min(from.x.length, to.x.length);
  const dx = hold >= 0 && hold < n ? from.x[hold]! - to.x[hold]! : 0;
  const dy = hold >= 0 && hold < n ? from.y[hold]! - to.y[hold]! : 0;
  const [x, y, r, cx, cy, reach] = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) {
    x[i] = from.x[i]! + (to.x[i]! + dx - from.x[i]!) * u;
    y[i] = from.y[i]! + (to.y[i]! + dy - from.y[i]!) * u;
    r[i] = from.r[i]! + (to.r[i]! - from.r[i]!) * u;
    cx[i] = from.cx[i]! + (to.cx[i]! + dx - from.cx[i]!) * u;
    cy[i] = from.cy[i]! + (to.cy[i]! + dy - from.cy[i]!) * u;
    reach[i] = from.reach[i]! + (to.reach[i]! - from.reach[i]!) * u;
  }
  let least = n ? Infinity : 0;
  for (const v of r) if (v < least) least = v;
  const [a, b] = [from.middle, to.middle];
  const middle = a && b ? { x: a.x + (b.x + dx - a.x) * u, y: a.y + (b.y + dy - a.y) * u, r: a.r + (b.r - a.r) * u } : a ? (u >= 1 ? undefined : { x: a.x, y: a.y, r: a.r * (1 - u) }) : b ? { x: b.x + dx, y: b.y + dy, r: b.r * u } : undefined;
  return { least, roomy: to.roomy, x, y, r, reach, cx, cy, kids: to.kids, tops: to.tops, below: to.below, order: to.order, ...(middle ? { middle } : {}) };
}

interface Glide { t0: number; ms: number; from: Chart; to: Chart; live: Chart; hold: number; tree: boolean }
let glide: Glide | undefined;

const shot = (c: Chart): Chart => ({ ...c, x: c.x.slice(), y: c.y.slice(), r: c.r.slice(), reach: c.reach.slice(), cx: c.cx.slice(), cy: c.cy.slice(), ...(c.middle ? { middle: { ...c.middle } } : {}) });
const into = (live: Chart, m: Chart): void => {
  live.x.set(m.x); live.y.set(m.y); live.r.set(m.r); live.cx.set(m.cx); live.cy.set(m.cy); live.reach.set(m.reach);
  live.least = m.least;
  if (m.middle) live.middle = m.middle; else delete live.middle;
};

/**
 * Begin the movement from `from` onto `live`, which already holds where things are going. `hold` is the one that stays.
 * `tree`: where they are going is the tree, and then the lines fade. The same `live` is stepped until it arrives.
 */
export function movePlace(from: Chart | undefined, live: Chart | undefined, hold: number, tree: boolean, t0 = clock()): void {
  glide = undefined;
  if (!from || !live || !live.x.length || from.x.length !== live.x.length) return;
  glide = { t0, ms: Math.max(1, span()), from: shot(from), to: shot(live), live, hold, tree };
  into(live, mixPlace(glide.from, glide.to, 0, hold));
}
/** One step, at `now`. True while it is still going. A different chart from the one that started it is left as it is. */
export function stepPlace(live: Chart, now = clock()): boolean {
  const g = glide;
  if (!g || g.live !== live) { if (g) glide = undefined; return false; }
  const u = ease(Math.min(1, (now - g.t0) / g.ms));
  into(live, mixPlace(g.from, g.to, u, g.hold));
  if (u >= 1) { glide = undefined; return false; }
  return true;
}
/** How much of the lines is drawn: all of them on the round map, none on the tree, and the rest while it moves. */
export function lineFade(tree: boolean, now = clock()): number {
  const g = glide;
  if (!g) return tree ? 0 : 1;
  const u = ease(Math.min(1, (now - g.t0) / g.ms));
  return g.tree ? 1 - u : u;
}
