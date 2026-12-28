/**
 * All of a level as a map: what everything hangs on is in the middle, its children stand round it, and theirs round them. A thing
 * with nothing on it is a point close to what it hangs on; one with something on it is an orb on a wider ring. One figure on every
 * depth, so that going nearer shows the same thing again, and bigger.
 *
 * Places are a function of the things and of the shape of the window, and of nothing else: no forces and no chance. The things come in
 * the order they were made. A point has the place of its number round its parent, which one more does not change; a ring has some room
 * at its end, and how far one reaches is counted in steps. So one more thing moves the others seldom, and then a little.
 */
import type { Field } from './arrange';

const TAU = Math.PI * 2;
/** The next point stands this much of a turn on: so they lie evenly, however many there are. */
const GOLDEN = 2.399963229728653;
/** From one point to the next, in the units of the map. A point is less than a third of that. */
export const SLOT = 7.6;
const POINT = 2.6;
/** A reach is counted in steps of this. */
const STEP = 3;
/** Points come in whole rounds as far as the reach goes: the next few change nothing. */
const ROUNDS = [1, 3, 7, 12, 19, 27, 37, 48, 61, 80, 105, 140, 190, 260, 360, 500, 700, 1000];

export interface Chart {
  /** Of each thing: where, how big its body is, and how far all that hangs on it reaches. In diameters of the level. */
  x: Float64Array; y: Float64Array; r: Float64Array; reach: Float64Array;
  /** The middle of the circle round a thing and all that hangs on it: that reaches away from what it hangs on itself. */
  cx: Float64Array; cy: Float64Array;
  /** The one in the middle that is no thing itself: the level. Undefined when one thing begins everything. */
  middle?: { x: number; y: number; r: number };
  /** One unit of the map in diameters of the level. */
  unit: number;
  kids: number[][];
  /** Those that begin it. */
  tops: number[];
  /** How many hang below each, at any depth. */
  below: Int32Array;
  /** Each before what hangs on it. */
  order: number[];
}

/** So big is an orb with so many below it. */
const body = (below: number): number => (below ? 4 + 2.1 * Math.sqrt(below) : POINT);

/**
 * Each stands as near as its own reach lets it, in a slice of its own round the parent: a big one farther out than a small one. When
 * the slices do not fit all of them go out by the same. `more` is how far that is.
 */
function slices(reach: number[], from: number): { far: number[]; angle: number[]; more: number } {
  const at = (more: number) => reach.map((w) => from + w + more);
  const need = (more: number) => at(more).reduce((a, R, k) => a + 2 * Math.asin(Math.min(1, (reach[k]! + 1.4) / R)), 0);
  let [lo, hi] = [0, 0];
  if (need(0) > TAU) { hi = from; while (need(hi) > TAU) hi *= 2; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (need(m) > TAU) lo = m; else hi = m; } }
  const far = at(hi);
  return { far, angle: far.map((R, k) => 2 * Math.asin(Math.min(1, (reach[k]! + 1.4) / R))), more: hi };
}
/** Too many for one ring, which would be a big one round nothing: ring after ring, each as full as it gets. Who comes later is on the last. */
function rings(reach: number[], from: number): { far: number[]; turn: number[] } {
  const [far, turn]: [number[], number[]] = [[], []];
  let base = from;
  for (let k = 0, no = 0; k < reach.length; no++) {
    const [first, begin] = [k, no * GOLDEN];
    let [sum, most] = [0, 0];
    const angle: number[] = [];
    while (k < reach.length) {
      const w = reach[k]!;
      const a = 2 * Math.asin(Math.min(1, (w + 1.4) / (base + w)));
      if (sum + a > TAU && k > first) break;
      angle.push(a);
      (sum += a), (most = Math.max(most, w)), k++;
    }
    // A full one is spread out; the last one keeps its beginning, so that the next one moves nobody.
    const gap = k < reach.length ? (TAU - sum) / angle.length : 0;
    let at = begin;
    angle.forEach((a, n) => { far.push(base + reach[first + n]!); turn.push(at + a / 2); at += a + gap; });
    base += 2 * most + 1.5;
  }
  return { far, turn };
}

/** The smallest circle round some others, near enough: from the middle always a bit towards the farthest one. */
function around(all: { x: number; y: number; r: number }[]): { x: number; y: number; r: number } {
  let [x, y, r] = [0, 0, 0];
  for (let k = 0; k < 90; k++) {
    let far = all[0]!;
    r = -1;
    for (const c of all) { const d = Math.hypot(c.x - x, c.y - y) + c.r; if (d > r + 1e-9) (r = d), (far = c); }
    const d = Math.hypot(far.x - x, far.y - y) || 1;
    const step = Math.min(d, (r * 0.5) / (k + 2));
    (x += ((far.x - x) / d) * step), (y += ((far.y - y) / d) * step);
  }
  r = Math.max(...all.map((c) => Math.hypot(c.x - x, c.y - y) + c.r));
  return { x, y, r };
}

/** `by`: what each hangs on, by its number, or -1. They are in the order they were made. */
export function chart(by: Int32Array | number[], f: Field): Chart {
  const n = by.length;
  const kids: number[][] = Array.from({ length: n }, () => []);
  const tops: number[] = [];
  for (let i = 0; i < n; i++) if (by[i]! >= 0) kids[by[i]!]!.push(i); else tops.push(i);
  const order: number[] = [...tops];
  for (let i = 0; i < order.length; i++) order.push(...kids[order[i]!]!);
  const below = new Int32Array(n);
  for (let k = order.length - 1; k >= 0; k--) { const i = order[k]!; if (by[i]! >= 0) below[by[i]!]! += below[i]! + 1; }
  const [x, y, r, reach] = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  // Beside what they hang on: how far out and in which direction, before all of it is turned.
  const [far, turn] = [new Float64Array(n), new Float64Array(n)];
  // How far the middle of its circle is from itself, and where that is.
  const [off, offTo] = [new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) r[i] = body(below[i]!);
  const round = (own: number, list: number[], i = -1): void => {
    const from = own + 6.5;
    const at = (k: number) => Math.sqrt(from * from + (k * SLOT * SLOT * 1.04) / Math.PI);
    let points = 0;
    list.forEach((c, k) => { if (!below[c]) (points = k + 1), (far[c] = at(k)), (turn[c] = k * GOLDEN), (reach[c] = SLOT / 2); });
    const near = points ? at((ROUNDS.find((m) => m >= points) ?? points) - 1) + POINT + 1.5 : own + 5;
    const big = list.filter((c) => below[c]);
    const all = [{ x: 0, y: 0, r: near }];
    if (big.length) {
      const own = big.map((c) => reach[c]!);
      // Room for some more at the end.
      const spare = [2, 3, 4, 6, 8, 10, 12, 16, 20, 26, 34, 44, 60].find((m) => m >= big.length) ?? big.length;
      const { far: out, angle, more } = slices([...own, ...Array.from({ length: spare - big.length }, () => Math.min(...own))], near + 2);
      if (more > Math.max(...own) * 1.6 + 8) {
        const many = rings(own, near + 2);
        big.forEach((c, k) => { (far[c] = many.far[k]!), (turn[c] = many.turn[k]!); all.push({ x: Math.cos(turn[c]!) * far[c]!, y: Math.sin(turn[c]!) * far[c]!, r: own[k]! }); });
      } else {
      const left = (TAU - angle.reduce((a, b) => a + b, 0)) / angle.length;
      let a = -angle[0]! / 2;
      big.forEach((c, k) => { (far[c] = out[k]!), (turn[c] = a + angle[k]! / 2); a += angle[k]! + left; all.push({ x: Math.cos(turn[c]!) * out[k]!, y: Math.sin(turn[c]!) * out[k]!, r: own[k]! }); });
      }
    }
    if (i < 0) return;
    const c = around(all);
    reach[i] = Math.ceil(c.r / STEP) * STEP;
    (off[i] = Math.hypot(c.x, c.y)), (offTo[i] = Math.atan2(c.y, c.x));
  };
  for (let k = order.length - 1; k >= 0; k--) { const i = order[k]!; if (below[i]) round(r[i]!, kids[i]!, i); }
  const one = tops.length === 1 && below[tops[0]!]! > 0;
  const mid = one ? undefined : { x: 0, y: 0, r: body(n) };
  if (mid) round(mid.r, tops);
  // The window is wider than high: the first ring is so too. Everything on it only gets farther apart.
  const wide = Math.max(1, Math.min(1.45, (f.w / f.h) * 0.88));
  const faces = new Float64Array(n);
  const [cx, cy] = [new Float64Array(n), new Float64Array(n)];
  for (const i of order) {
    const p = by[i]!;
    const first = p < 0 ? !one : one && p === tops[0];
    if (p < 0 && one) { faces[i] = -Math.PI / 2; (cx[i] = Math.cos(offTo[i]! - Math.PI / 2) * off[i]!), (cy[i] = Math.sin(offTo[i]! - Math.PI / 2) * off[i]!); continue; }
    const a = (p < 0 ? -Math.PI / 2 : faces[p]!) + turn[i]!;
    // Its circle stands there, and it is on the near side of that: all that hangs on it reaches outward.
    faces[i] = a - offTo[i]!;
    cx[i] = (p < 0 ? 0 : x[p]!) + Math.cos(a) * far[i]! * (first && below[i] ? wide : 1);
    cy[i] = (p < 0 ? 0 : y[p]!) + Math.sin(a) * far[i]!;
    (x[i] = cx[i]! - Math.cos(a) * off[i]!), (y[i] = cy[i]! - Math.sin(a) * off[i]!);
  }
  let [x0, x1, y0, y1] = mid ? [-mid.r, mid.r, -mid.r, mid.r] : [0, 0, 0, 0];
  for (let i = 0; i < n; i++) { const e = below[i] ? r[i]! : POINT; x0 = Math.min(x0, x[i]! - e); x1 = Math.max(x1, x[i]! + e); y0 = Math.min(y0, y[i]! - e); y1 = Math.max(y1, y[i]! + e); }
  // With room at the sides for the names of the outer ones.
  const unit = Math.min(Math.max(0.3, f.w - 240 / f.px) / Math.max(1, x1 - x0), Math.max(0.3, f.h - 96 / f.px) / Math.max(1, y1 - y0), 14 / f.px);
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2 + 10 / f.px / unit];
  for (let i = 0; i < n; i++) (x[i] = (x[i]! - mx) * unit), (y[i] = (y[i]! - my) * unit), (cx[i] = (cx[i]! - mx) * unit), (cy[i] = (cy[i]! - my) * unit), (r[i]! *= unit), (reach[i]! *= unit);
  return { x, y, r, reach, cx, cy, unit, kids, tops, below, order, ...(mid ? { middle: { x: -mx * unit, y: -my * unit, r: mid.r * unit } } : {}) };
}

// ---- how far along a flow a thing is ----

export interface Way { /** From where it begins to where nothing goes on, the shortest way. */ steps: string[]; /** So many steps are left from each state. */ left: Map<string, number>; most: number }
/**
 * A flow says where one can go from each state. Where nobody goes on it is done. How far a state is from there is known without
 * knowing any word of it: so a colour means the same for a roof and for a program.
 */
export function wayOf(flow: { states: { name: string }[]; steps: { from: string; to: string }[] }): Way {
  const ends = flow.states.filter((s) => !flow.steps.some((t) => t.from === s.name)).map((s) => s.name);
  if (!ends.length && flow.states.length) ends.push(flow.states.at(-1)!.name);
  const left = new Map(ends.map((e) => [e, 0]));
  for (let row = ends; row.length; ) { const next: string[] = []; for (const s of row) for (const t of flow.steps) if (t.to === s && !left.has(t.from)) left.set(t.from, left.get(s)! + 1), next.push(t.from); row = next; }
  const steps: string[] = [];
  for (let s: string | undefined = flow.states[0]?.name; s !== undefined && !steps.includes(s); s = flow.steps.find((t) => t.from === s && left.get(t.to) === left.get(s!)! - 1)?.to) steps.push(s);
  return { steps, left, most: Math.max(0, ...left.values()) };
}
/** Four that everybody can tell apart. */
export const BANDS = ['done', 'one step left', 'on the way', 'at the start'] as const;
/** Which of them a state is in: 0 where nothing goes on, 3 where it begins, or farther from the end than that. */
export function bandOf(w: Way, state: string): number {
  const left = w.left.get(state);
  if (left === undefined) return 3;
  const first = w.left.get(w.steps[0] ?? '') ?? w.most;
  return left === 0 ? 0 : left >= first ? 3 : left === 1 ? 1 : 2;
}
