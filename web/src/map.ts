/**
 * All of a level as a map: what everything hangs on is in the middle, its children stand round it, and theirs round them. A thing
 * with something on it has a circle of its own, and these stand on one ring, as even as they can; one with nothing on it is a point
 * close round what it hangs on. What is in a circle is laid out by the same rule and made to fit: so a deep branch makes nothing longer,
 * and going nearer shows the same figure again. One alone on another stands beside it and is nearly as big: so a row of them, each on
 * the one before, does not shrink away.
 *
 * Places are a function of the things and of the shape of the window, and of nothing else: no forces and no chance. The things come in
 * the order they were made. How much hangs on one is counted in steps, and round a body there are some places more than are taken: so
 * one more thing moves the others seldom, and then a little. Only the first thing that hangs on a point makes a circle of it, and then
 * the others on that ring turn to be even again.
 */
import type { Field } from './arrange';

const TAU = Math.PI * 2;
/** The next point stands this much of a turn on: so they lie evenly, however many there are. */
const GOLDEN = 2.399963229728653;
/** So many times its radius is from the middle of a point to that of the next: so much room its card has. */
export const ROOM = 2.7;
/** So many places are there round a body: the next few that come change nothing. */
const PLACES = [1, 3, 5, 8, 12, 19, 27, 37, 48, 61, 80, 105, 140, 190, 260, 360, 500, 700, 1000, 1500, 2200, 3200, 5000, 8000, 13000, 20000];
/** From so many circles on they stand on two rings, when they are bigger like that. */
const TWO = 12;
/** So few right round the middle that all of them can be read. */
const FEW = 14;
/** Up to so many in all are fitted by what one sees of them, and not by the circles round them: that much of the height there is for them, which is two thirds of the window. */
const SMALL = 40;
const FILL = 0.86;

export interface Chart {
  /** Of each thing: where, how big its body is, and the circle round it and all that hangs on it. In diameters of the level. */
  x: Float64Array; y: Float64Array; r: Float64Array; reach: Float64Array;
  /** The middle of that circle. */
  cx: Float64Array; cy: Float64Array;
  /** The one in the middle that is no thing itself: the level. Undefined when one thing begins everything. */
  middle?: { x: number; y: number; r: number };
  kids: number[][];
  /** Those that begin it. */
  tops: number[];
  /** How many hang below each, at any depth. */
  below: Int32Array;
  /** Each before what hangs on it. */
  order: number[];
  /** The radius of the smallest. */
  least: number;
  /** What stands right round the middle has room for cards. */
  roomy: boolean;
  /** In a tree each has a box, so wide and so high, and a line to it: a corner after the other, seen from its middle. `k`: how big all of it is drawn, 1 as it is meant to be read. */
  box?: { w: Float64Array; h: Float64Array; path: number[][]; k: number };
  /** Those that move nothing when they come: they hang on something like a slip of paper, or wait in the heap. */
  slip?: Uint8Array;
  /** The number of the heap at the edge, where what has no place yet waits. */
  heap?: number;
  /** Those that somebody put where they are. */
  hand?: Uint8Array;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** Three values on: x, y and a radius, in a circle of radius 1. */
type Spot3 = [number, number, number];
/** Points close round a body of radius `own`: on one ring when there are few, and else evenly over all there is as far as `most`. */
function corona(count: number, own: number, most: number, title = false, big = Infinity): { points: Spot3[]; far: number; r: number } {
  const places = PLACES.find((m) => m >= count) ?? count;
  if (!count) return { points: [], far: own, r: 1 };
  if (places <= 8) {
    const room = most - own;
    const ring = own + room * (places <= 3 ? 0.5 : 0.55);
    const r = Math.min(room * 0.3, places > 1 ? ring * Math.sin(Math.PI / places) * 0.62 : Infinity, own * 0.55, big);
    return { points: Array.from({ length: count }, (_, k) => { const a = (TAU * k) / places; return [ring * Math.cos(a), ring * Math.sin(a), r]; }), far: ring + r * 1.45, r };
  }
  const end = (c: number) => Math.sqrt((own + c * 0.8) ** 2 + ((places - 1) * c * c) / Math.PI) + (c / ROOM) * 1.3;
  let [lo, hi] = [0, most];
  for (let k = 0; k < 40; k++) { const c = (lo + hi) / 2; if (end(c) <= most) lo = c; else hi = c; }
  // Beside a body a point is small; beside a title there is room for a card.
  const c = title ? lo : Math.min(lo, own * 1.6, big * ROOM);
  const from = own + c * 0.8;
  return { points: Array.from({ length: count }, (_, k) => { const [R, a] = [Math.sqrt(from * from + (k * c * c) / Math.PI), k * GOLDEN]; return [R * Math.cos(a), R * Math.sin(a), c / ROOM]; }), far: end(c), r: c / ROOM };
}
interface Inside { body: number; /** How far its body is to the side in its circle: only with one alone on it. */ aside: number; circles: Spot3[]; points: Spot3[]; far: number }
/**
 * One thing in a circle of radius 1: how big its body is, where the circles of its children are, and its points. `bodies`: how much of its
 * circle the body of each child is. `top`: nothing is round it. `title`: and there is room for cards.
 */
function inside(wide: number[], bodies: number[], count: number, top = false, title = false): Inside {
  const n = wide.length;
  if (!n) {
    // Many of them have more need of the room than the one in the middle.
    const body = title ? 0.22 : count > 8 ? 0.26 : 0.34;
    const c = corona(count, body, 1, title);
    return { body, aside: 0, circles: [], points: c.points, far: Math.min(1, c.far) };
  }
  if (n === 1 && !top) {
    const [room, part] = [count ? (count <= 8 ? 1.05 : 1.8) : 0, clamp(bodies[0]!, 0.04, 0.6)];
    const body = Math.min(0.34, (0.98 * part) / (0.8 + part * (1 + room)));
    const aside = 1 - body * (1 + room);
    const e = aside - 0.02;
    const c = corona(count, body, body * (1 + room), false, e * part * 0.5);
    return { body, aside, circles: [[1 - e, 0, e]], points: c.points.map(([x, y, r]): Spot3 => [x - aside, y, r]), far: 1 };
  }
  const all = wide.reduce((a, b) => a + b, 0);
  const [mean, most, few] = [all / n, Math.max(...wide), n <= 5];
  // A few small ones beside many points leave the room to these.
  const cap = (few ? 0.54 : 0.45) * clamp(Math.sqrt(all / (all + count)) * 1.15, 0.36, 1);
  const size = wide.map((w) => clamp(Math.sqrt(w / most), few ? 0.8 : 0.62, 1));
  const part = wide.map((w) => clamp(Math.sqrt(w / mean), 0.78, 1.28));
  const sum = part.reduce((a, b) => a + b, 0);
  const slice = part.map((v) => (TAU * v) / sum);
  let out: Inside | undefined;
  for (let f = 1; f > 0.4; f *= 0.9) {
    // Each as big as its slice lets it be; the biggest touches the edge.
    const s = slice.map((w, i) => f * size[i]! * Math.min(cap, 0.9 * Math.sin(Math.min(w, Math.PI) / 2)));
    const big = Math.max(...s);
    const ring = 1 / (1 + big);
    let a = -slice[0]! / 2;
    let circles = slice.map((w, i): Spot3 => { a += w / 2; const at: Spot3 = [ring * Math.cos(a), ring * Math.sin(a), s[i]! * ring]; a += w / 2; return at; });
    let free = ring - big * ring - 0.03;
    if (n >= TWO) {
      let two: { d: number; first: number; second: number } | undefined;
      for (let first = Math.round(n * 0.25); first <= Math.round(n * 0.45); first++) {
        const second = n - first;
        const fits = (d: number) => { const [R2, R1] = [1 - d, 1 - 2.85 * d]; return R1 - d > 0.16 && R2 * Math.sin(Math.PI / second) >= 1.06 * d && (first < 2 || R1 * Math.sin(Math.PI / first) >= 1.06 * d); };
        let [lo, hi] = [0, 0.4];
        for (let k = 0; k < 30; k++) { const d = (lo + hi) / 2; if (fits(d)) lo = d; else hi = d; }
        if (lo > 0 && (!two || lo > two.d)) two = { d: lo, first, second };
      }
      if (two && two.d * f > big * ring * 1.08) {
        const { d, first, second } = two;
        circles = wide.map((_, i): Spot3 => { const inner = i >= second; const [k, of, R] = inner ? [i - second, first, 1 - 2.85 * d] : [i, second, 1 - d]; const b = (TAU * k) / of + (inner ? Math.PI / second : 0); return [R * Math.cos(b), R * Math.sin(b), d * f * size[i]!]; });
        free = 1 - 2.85 * d - d * f - 0.03;
      }
    }
    if (n > 2 * TWO) {
      // Very many: a ring of them would be round nothing. They lie as evenly as points do, over all there is.
      const places = PLACES.find((m) => m >= n) ?? n;
      const from = count ? 0.3 : 0.16;
      let [lo, hi] = [0, 1];
      for (let k = 0; k < 40; k++) { const c = (lo + hi) / 2; if (Math.sqrt((from + c * 0.55) ** 2 + ((places - 1) * c * c) / Math.PI) + c * 0.44 <= 1) lo = c; else hi = c; }
      if (lo * 0.44 * f > Math.max(...circles.map((c) => c[2])) * 1.08) {
        circles = wide.map((_, k): Spot3 => { const [far, b] = [Math.sqrt((from + lo * 0.55) ** 2 + (k * lo * lo) / Math.PI), k * GOLDEN]; return [far * Math.cos(b), far * Math.sin(b), lo * 0.44 * f * size[k]!]; });
        free = from - 0.02;
      }
    }
    let body = clamp(free * (!count ? 0.62 : title && count > 8 ? 0.34 : 0.5), 0.05, 0.26);
    // Of a few, none is much smaller than what it hangs on.
    if (few) body = clamp(Math.max(...circles.map((c, i) => c[2] * bodies[i]!)) / 0.8, 0.08, Math.max(0.08, body));
    const c = corona(count, body, free, title, title ? Infinity : Math.min(...circles.map((c) => c[2])) * 0.5);
    out = { body, aside: 0, circles, points: c.points, far: 1 };
    // The points have room; else the circles get smaller, and once more.
    if (count <= 8 || c.r >= 0.016) break;
  }
  return out!;
}
/** What hangs on a thing, in steps: a few more are the same. */
const steps = (n: number): number => (n < 1 ? 1 : 2 ** Math.ceil(Math.log2(n)));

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
  const [x, y, cx, cy, r, reach, faces] = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  // One thing alone is what one is in, with something on it or not.
  const one = tops.length === 1 && (below[tops[0]!]! > 0 || n === 1);
  // With a few things there is room for all of them to be read; the more there are, the more it is the shape that counts.
  const ring = one ? kids[tops[0]!]! : tops;
  const roomy = one || ring.length <= FEW;
  // With room above and below, and at the sides, for the names of the outer ones.
  const [w, h] = [Math.max(0.2, f.w - (f.w < f.h ? 70 : 240) / f.px), Math.max(0.2, f.h - 96 / f.px)];
  const R = Math.min(w, h) / 2;
  // The window is wider than high, or on a phone the other way round, and so is the first ring: that only makes things on it stand farther apart.
  const [wide, high] = [clamp(w / 2 / R, 1, 1.45), clamp(h / 2 / R, 1, 1.35)];
  const down = 10 / f.px;
  /** How each looks in its own circle, those that hang on it first: how big their bodies are says how big its own is. */
  const part = new Float64Array(n).fill(0.62);
  const looks: Inside[] = [];
  const split = (list: number[], first: boolean): [number[], number[]] => (roomy && first && list.length <= FEW ? [list, []] : [list.filter((c) => below[c]), list.filter((c) => !below[c])]);
  // Where there are few each has a circle of its own on the first ring, with something on it or not: so big that it is a card.
  const look = (list: number[], first: boolean): Inside => { const [circled, points] = split(list, first); return inside(circled.map((c) => steps(below[c]!)), circled.map((c) => part[c]!), points.length, first, roomy && first); };
  for (let k = order.length - 1; k >= 0; k--) { const i = order[k]!; if (below[i]) { const it = (looks[i] = look(kids[i]!, one && i === tops[0])); part[i] = it.body / it.far; } }
  /** All that hangs on one, round it; `at` is the middle of its circle. Of itself it says where its body is. */
  const put = (it: Inside, list: number[], at: [number, number], E: number, face: number, first: boolean): [number, number, number] => {
    const [circled, points] = split(list, first);
    const S = E / it.far;
    const [co, si, sx, sy] = [Math.cos(face), Math.sin(face), first ? wide : 1, first ? high : 1];
    const spot = (a: number, b: number): [number, number] => [at[0] + (a * co - b * si) * S * sx, at[1] + (a * si + b * co) * S * sy];
    const body = spot(-it.aside, 0);
    circled.forEach((c, k) => { const [a, b, e] = it.circles[k]!; [cx[c], cy[c]] = [x[c], y[c]] = spot(a, b); reach[c] = e * S; faces[c] = Math.atan2(y[c]! - body[1], x[c]! - body[0]); if (!below[c]) r[c] = reach[c] = e * S * 0.62; });
    points.forEach((c, k) => { const [a, b, e] = it.points[k]!; [cx[c], cy[c]] = [x[c], y[c]] = spot(a, b); r[c] = reach[c] = e * S; });
    return [...body, it.body * S];
  };
  let middle: Chart['middle'];
  if (one) reach[tops[0]!] = R;
  else { const [a, b, e] = put(look(tops, true), tops, [0, down], R, -Math.PI / 2, true); middle = { x: a, y: b, r: e }; }
  const depth = new Int32Array(n);
  for (const i of order) if (below[i]) {
    // One on the other bends to and fro: so many of them are no long line.
    const it = looks[i]!;
    const face = faces[i]! + (it.aside ? (depth[i]! % 2 ? 0.95 : -0.95) : 0);
    [x[i], y[i], r[i]] = put(it, kids[i]!, [cx[i]!, cy[i]!], reach[i]!, face, one && i === tops[0]);
    for (const c of kids[i]!) depth[c] = depth[i]! + 1;
  }
  if (n === 1) r[0] = R * 0.24;
  else if (n <= SMALL) {
    // What there is to see of them, with the cards, fills the window, and not the empty edge of the last circle.
    let [left, right, up, low] = middle ? [middle.x - middle.r, middle.x + middle.r, middle.y - middle.r, middle.y + middle.r] : [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < n; i++) { left = Math.min(left, x[i]! - r[i]! * 1.35); right = Math.max(right, x[i]! + r[i]! * 1.35); up = Math.min(up, y[i]! - r[i]!); low = Math.max(low, y[i]! + r[i]!); }
    // What one is in stays in the middle.
    if (one) [right, low] = [Math.max(-left, right), Math.max(-up, low)], [left, up] = [-right, -low];
    const k = Math.min((f.h * FILL) / (low - up), w / (right - left));
    const [mx, my] = [(left + right) / 2, (up + low) / 2 - (one ? 0 : down / k)];
    for (let i = 0; i < n; i++) (x[i] = (x[i]! - mx) * k), (y[i] = (y[i]! - my) * k), (cx[i] = (cx[i]! - mx) * k), (cy[i] = (cy[i]! - my) * k), (r[i]! *= k), (reach[i]! *= k);
    if (middle) middle = { x: (middle.x - mx) * k, y: (middle.y - my) * k, r: middle.r * k };
  }
  let least = Infinity;
  for (const v of r) least = Math.min(least, v);
  return { least, roomy, x, y, r, reach, cx, cy, kids, tops, below, order, ...(middle ? { middle } : {}) };
}

// ---- how far along a flow a thing is ----

/** What every flow has, whatever its own words are. The last is for what is in none. */
export const BANDS = ['not begun', 'on the way', 'waits for a yes', 'can not go on', 'complete', 'no flow'] as const;
export const [NOT, WAY, YES, HELD, DONE, NONE] = [0, 1, 2, 3, 4, 5];

export interface Way { /** From where it begins to where it is complete, the shortest way. */ steps: string[]; /** How far each state is: 0 where it begins, 1 where it is complete. */ value: Map<string, number>; /** So many steps are left; none for one that leads there no more. */ left: Map<string, number>; /** Its states, the farthest last. */ states: string[] }
/**
 * A flow says where one can go from each state. Where nobody goes on it ends, and the end that is farthest from the beginning is the
 * one it is for: another end is where a thing can not go on. That is a guess from the steps, as a state does not say itself what it is
 * worth. How far a state is: the steps behind it, of those and the ones still to go.
 */
export function wayOf(flow: { states: { name: string }[]; steps: { from: string; to: string }[] }): Way {
  const names = flow.states.map((s) => s.name);
  const walk = (from: string[], next: (s: string) => string[]): Map<string, number> => {
    const out = new Map(from.map((s) => [s, 0]));
    for (let row = from; row.length; ) { const more: string[] = []; for (const s of row) for (const t of next(s)) if (!out.has(t)) out.set(t, out.get(s)! + 1), more.push(t); row = more; }
    return out;
  };
  const first = names[0];
  const behind = walk(first === undefined ? [] : [first], (s) => flow.steps.filter((t) => t.from === s).map((t) => t.to));
  const ends = names.filter((s) => !flow.steps.some((t) => t.from === s));
  const most = Math.max(0, ...ends.map((s) => behind.get(s) ?? 0));
  const good = ends.length ? ends.filter((s) => (behind.get(s) ?? 0) === most) : names.slice(-1);
  const left = walk(good, (s) => flow.steps.filter((t) => t.to === s).map((t) => t.from));
  const value = new Map(names.map((s) => { const [b, l] = [behind.get(s) ?? 0, left.get(s)]; return [s, l === 0 ? 1 : l === undefined ? (most ? Math.min(0.95, b / most) : 0) : b / Math.max(1, b + l)]; }));
  const steps: string[] = [];
  for (let s: string | undefined = first; s !== undefined && !steps.includes(s); s = flow.steps.find((t) => t.from === s && left.get(t.to) === (left.get(s!) ?? Infinity) - 1)?.to) steps.push(s);
  return { steps, value, left, states: [...names].sort((a, b) => value.get(a)! - value.get(b)! || names.indexOf(a) - names.indexOf(b)) };
}
/** Which of the six a state is. `asked`: somebody said yes to a step that is not taken yet. */
export function bandOf(w: Way, state: string | undefined, asked = false): number {
  if (state === undefined || !w.value.has(state)) return NONE;
  if (!w.left.has(state)) return HELD;
  const v = w.value.get(state)!;
  return v === 1 ? DONE : asked ? YES : v === 0 ? NOT : WAY;
}

/**
 * Which of the flows of a map is the one whose words are said, by its name: the flows of a place come and go, and stand in another order
 * when its things do. Two kinds can have a flow of one name each: then it is the one at the same place as before. Nothing when it is gone.
 */
export function flowSaid(flows: readonly { name: string }[], said?: { name: string; at: number }): number | undefined {
  if (!said) return undefined;
  const at = flows[said.at]?.name === said.name ? said.at : flows.findIndex((f) => f.name === said.name);
  return at < 0 ? undefined : at;
}
