/**
 * The same map, laid as a tree of boxes: each has its name in it, a line to what it hangs on, and lies on none. Places are a function of
 * the things and of the shape of the window, and of nothing else. The shape is the one `chart` returns, so the map can be drawn from either.
 *
 * Changing over is one movement. The places are mixed from where they were to where they are going, and the one that
 * is held stays where it is, so the eye stays on it.
 */
import type { Field } from './arrange';
import type { Chart } from './map';

/** How long the change from one laying to the other takes. */
export const MOVE = 700;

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

/** The box of a thing, in pixels as it is meant to be read: so wide, and so high with one line of its name and with each more. */
export const BOX = { w: 168, h: 28, line: 14 };
/** Between two that stand beneath each other, between two beside each other, and how far a child is moved in under the one it hangs on. */
const GAPS = { down: 9, side: 22, in: 20, row: 26 };
/** No bigger than this, however few there are. */
const MOST = 1.45;
/** So many times the height of a box a list may be long, before it stands in columns. */
const LONG = 11;
/** At the right there is always room for what has no place yet: so the tree is where it is with it and without. */
export const EDGE = 104;
/** And at the left for what the colours say. A narrow window has that somewhere else. */
const LEGEND = 72;
/** Letters of a name in a box, in pixels, and the smallest those have that stand at the beginning, as long as there is something below them. */
const LETTERS = { full: 12, least: 9.5 };
/** On a narrow window what lies over the map takes so much at the top. */
const TOP = { narrow: 700, high: 92 };
/** What much hangs on is bigger, so that it can be read from far. */
const bigger = (below: number): number => Math.min(9, Math.max(1, (below / 8) ** 0.46));

/**
 * The tree. What begins it stands above, and what hangs on it in rows of blocks beneath. In a block each stands beneath the one it hangs
 * on, a little to the right, as in an outline: so there is room for every name. A list that would be too long stands in columns. A line
 * goes to each through the gaps, and never behind a box. `by`: what each hangs on, by its number, or -1. `lines`: how many its name takes.
 */
export function placeTree(by: ArrayLike<number>, field: Field, lines?: ArrayLike<number>): Chart {
  const n = by.length;
  const up = n ? opened(by, n) : new Int32Array();
  const kids: number[][] = Array.from({ length: n }, () => []);
  const tops: number[] = [];
  for (let i = 0; i < n; i++) if (up[i]! >= 0) kids[up[i]!]!.push(i); else tops.push(i);
  const order: number[] = [...tops];
  for (let i = 0; i < order.length; i++) order.push(...kids[order[i]!]!);
  const below = new Int32Array(n);
  for (let k = n - 1; k >= 0; k--) { const i = order[k]!; const p = up[i]!; if (p >= 0) below[p]! += below[i]! + 1; }
  const [w, h, bw, bh] = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  /** `least`: so many times their size those have that begin it, and what hangs right on them. */
  const sized = (least: number): void => { for (let i = 0; i < n; i++) { const p = up[i]!; const s = Math.max(bigger(below[i]!), below[i] && (p < 0 || up[p]! < 0) ? least : 1); (w[i] = BOX.w * s), (h[i] = (BOX.h + BOX.line * ((lines?.[i] ?? 1) - 1)) * s); } };
  /** Of what stands beneath one: where each block begins, from the left upper corner of all of them; in which row it is; and where the rows begin. */
  interface Put { list: boolean; x: number[]; y: number[]; row: number[]; at: number[]; w: number; h: number }
  const listed = (ids: number[]): Put => { const out: Put = { list: true, x: [], y: [], row: [], at: [], w: 0, h: 0 }; for (const c of ids) (out.x.push(0), out.y.push(out.h)), (out.h += bh[c]! + GAPS.down), (out.w = Math.max(out.w, bw[c]!)); out.h -= ids.length ? GAPS.down : 0; return out; };
  const rowed = (ids: number[], width: number): Put => {
    const out: Put = { list: false, x: [], y: [], row: [], at: [0], w: 0, h: 0 };
    let [x, top, tall] = [0, 0, 0];
    for (const c of ids) {
      if (x > 0 && x + bw[c]! > width + 1e-6) (top += tall + GAPS.row), (x = tall = 0), out.at.push(top);
      out.x.push(x); out.y.push(top); out.row.push(out.at.length - 1);
      x += bw[c]! + GAPS.side; tall = Math.max(tall, bh[c]!); out.w = Math.max(out.w, x - GAPS.side);
    }
    out.h = top + tall;
    return out;
  };
  const over = field.w * field.px < TOP.narrow ? TOP.high : 0;
  const side = over ? 0 : LEGEND;
  const free = { w: Math.max(1, (field.w * field.px - EDGE - side) * 0.98), h: Math.max(1, (field.h * field.px - over) * 0.98) };
  const fits = (a: number, b: number): number => Math.min(free.w / a, free.h / b);
  /** In as many rows as make all of it biggest: of each width that is as wide as some of them side by side. */
  const best = (ids: number[], head: number, size: (w: number, h: number) => number): Put => {
    const all = ids.reduce((sum, c) => sum + bw[c]! + GAPS.side, 0);
    const widest = Math.max(...ids.map((c) => bw[c]!));
    let out: Put | undefined;
    let most = -1;
    for (let k = 1; k <= Math.min(ids.length, 40); k++) { const put = rowed(ids, Math.max(widest, (all / k) * (k > 1 ? 1.06 : 1))); const s = size(put.w + (put.at.length > 1 ? GAPS.side : 0), head + put.h); if (s > most + 1e-9) (most = s), (out = put); }
    return out!;
  };
  const puts: (Put | undefined)[] = [];
  let all!: Put;
  const layout = (least: number): number => {
  sized(least);
  for (let k = n - 1; k >= 0; k--) {
    const i = order[k]!;
    if (!kids[i]!.length) { (bw[i] = w[i]!), (bh[i] = h[i]!); continue; }
    const one = up[i]! < 0;
    let put = listed(kids[i]!);
    if (one && kids[i]!.length > 2 || put.h > LONG * BOX.h * 1.6) put = best(kids[i]!, h[i]! + GAPS.row, one && tops.length === 1 ? fits : (a, b) => 1 / Math.max(a / 1.5, b));
    puts[i] = put;
    const under = put.list ? GAPS.down : GAPS.row;
    const left = put.list || put.at.length > 1 ? GAPS.in : 0;
    bw[i] = Math.max(w[i]!, left + put.w); bh[i] = h[i]! + under + put.h;
  }
  all = tops.length > 1 ? best(tops, 0, fits) : { list: false, x: [0], y: [0], row: [0], at: [0], w: tops.length ? bw[tops[0]!]! : 1, h: tops.length ? bh[tops[0]!]! : 1 };
  return n ? Math.min(fits(all.w, all.h), MOST) : field.px;
  };
  // Where all of it is too small to be read, those at the beginning are bigger: so one sees from far what is where.
  // On a narrow window not so much: what hangs on them has to be read beside them.
  const most = over ? 2 : 12;
  let least = 1;
  let k = layout(least);
  // Bigger ones make all of it wider: past some size nothing is won by it.
  const read = (): number => LETTERS.full * k * least;
  for (let had = { least, k, read: read() }, again = 0; again < 12 && had.read < LETTERS.least; again++) {
    least = Math.min(most, had.least * Math.min(1.25, (LETTERS.least / had.read) * 1.05));
    k = layout(least);
    if (read() < had.read * 1.02) { k = layout((least = had.least)); break; }
    had = { least, k, read: read() };
  }
  k /= field.px;
  const [x, y, r, cw, ch] = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  const path: number[][] = Array.from({ length: n }, () => []);
  /** Where the block of each begins. */
  const [bx, by_] = [new Float64Array(n), new Float64Array(n)];
  tops.forEach((c, j) => { bx[c] = all.x[j]!; by_[c] = all.y[j]!; });
  for (const i of order) {
    const put = puts[i];
    // What has rows beneath it stands over the middle of them, and the head of a list over its left end.
    x[i] = bx[i]! + (put && !put.list ? bw[i]! / 2 : w[i]! / 2); y[i] = by_[i]! + h[i]! / 2;
    if (!put) continue;
    const under = put.list ? GAPS.down : GAPS.row;
    const [left, top] = [bx[i]! + (put.list ? GAPS.in : (bw[i]! - put.w + (put.at.length > 1 ? GAPS.in : 0)) / 2), by_[i]! + h[i]! + under];
    kids[i]!.forEach((c, j) => {
      bx[c] = left + put.x[j]!; by_[c] = top + put.y[j]!;
      const [foot, mid] = [by_[i]! + h[i]!, by_[c]! + h[c]! / 2];
      if (put.list) return void (path[c] = [bx[i]! + GAPS.in / 2, foot, bx[i]! + GAPS.in / 2, mid, bx[c]!, mid]);
      const head = bx[c]! + (puts[c] && !puts[c]!.list ? bw[c]! / 2 : w[c]! / 2);
      const bus = (row: number): number => top + put.at[row]! - GAPS.row / 2;
      const [a, b] = [bus(0), bus(put.row[j]!)];
      // Those in a further row are reached along the left edge.
      path[c] = put.row[j] ? [x[i]!, foot, x[i]!, a, left - GAPS.in / 2, a, left - GAPS.in / 2, b, head, b, head, by_[c]!] : [x[i]!, foot, x[i]!, a, head, a, head, by_[c]!];
    });
  }
  // Small in the middle when there are few: they do not grow to fill the window.
  const [mx, my] = [all.w / 2 + (EDGE - side) / 2 / (k * field.px), all.h / 2 - over / 2 / (k * field.px)];
  for (let i = 0; i < n; i++) {
    (x[i] = (x[i]! - mx) * k), (y[i] = (y[i]! - my) * k), (cw[i] = w[i]! * k), (ch[i] = h[i]! * k), (r[i] = ch[i]! / 2);
    // From the thing itself: the line goes with it wherever it is drawn.
    path[i] = path[i]!.map((v, j) => (v - (j % 2 ? my : mx)) * k - (j % 2 ? y[i]! : x[i]!));
  }
  let smallest = n ? Infinity : 0;
  for (const v of r) if (v < smallest) smallest = v;
  return { least: smallest, roomy: false, x, y, r, reach: r.slice(), cx: x.slice(), cy: y.slice(), kids, tops, below, order, box: { w: cw, h: ch, path, k: k * field.px } };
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
  return { least, roomy: to.roomy, x, y, r, reach, cx, cy, kids: to.kids, tops: to.tops, below: to.below, order: to.order, ...(to.slip ? { slip: to.slip } : {}), ...(to.heap === undefined ? {} : { heap: to.heap }), ...(middle ? { middle } : {}) };
}

interface Glide { t0: number; ms: number; from: Chart; to: Chart; live: Chart; hold: number; tree: boolean; /** It stands the same way as before, and only some go elsewhere. */ same: boolean }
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
export function movePlace(from: Chart | undefined, live: Chart | undefined, hold: number, tree: boolean, t0 = clock(), /** So long it takes, when it stands the same way as before. */ same = 0): void {
  glide = undefined;
  if (!from || !live || !live.x.length || from.x.length !== live.x.length) return;
  glide = { t0, ms: Math.max(1, same ? Math.min(same, span()) : span()), from: shot(from), to: shot(live), live, hold, tree, same: same > 0 };
  into(live, mixPlace(glide.from, glide.to, 0, hold));
}
/** Whether something is on its way there now, on this chart: where it stands is not where it will be. */
export const gliding = (live: Chart): Chart | undefined => (glide?.live === live ? glide.to : undefined);
/** The same things were laid out once more, and go to the same places: the movement goes on with the new chart, and does not begin again. */
export function carryPlace(had: Chart, live: Chart, slack: number, now = clock()): boolean {
  const g = glide;
  if (!g || g.live !== had || had.x.length !== live.x.length || Boolean(had.box) !== Boolean(live.box)) return false;
  for (let i = 0; i < live.x.length; i++) if (Math.abs(g.to.x[i]! - live.x[i]!) > slack || Math.abs(g.to.y[i]! - live.y[i]!) > slack) return false;
  g.to = shot(live);
  g.live = live;
  into(live, mixPlace(g.from, g.to, ease(Math.min(1, (now - g.t0) / g.ms)), g.hold));
  return true;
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
/** How much of the lines of the round map is drawn: none on the tree, which has its own once it stands, and a part while it moves. */
export function lineFade(tree: boolean, now = clock()): number {
  const g = glide;
  if (!g || g.same) return tree ? 0 : 1;
  const u = ease(Math.min(1, (now - g.t0) / g.ms));
  return g.tree ? 1 - u : u;
}
