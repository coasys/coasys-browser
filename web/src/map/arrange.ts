/**
 * Where the items of a level stand. A level is a circle of diameter 1 around (0, 0). What is said about it is a small tree:
 *
 *   ARRANGE
 *     MODE grow                            grow (around what they belong to), tree (from the top down, in rows), free (where people put
 *                                          them, and who has no place yet waits in a row at the lower edge), map (all of it, round what
 *                                          it hangs on: `map.ts`)
 *     FOLLOW ( REL Task.part_of, DEPTH 2 )  these stand beside what they belong to, with lines, so deep; deeper is inside
 *     SIZE ( BY count )                    or `BY <field>`: in few steps
 *     SHOW list                            it is shown as a list at first, and not as a canvas
 *     ROOM 40                              never more than so many at once. How many there are is what this screen can show
 *
 * It may be said by the kind (its default), by the level (for all) and by me; the later one wins, part by part. A place
 * somebody chose wins over all of it: mine, then the shared one.
 *
 * Without one the places are a function of the content and the screen, and of nothing else. The things are taken in the order
 * they were made (then by address), and each takes the free place nearest to what it belongs to. So who came later, in what
 * order it was synced and who looks makes no difference, and one more thing at the end moves none of the others: what
 * somebody sees arrive is what the next one finds. Only the tree comes from We's layouts: a force layout moves everything a
 * little with each arrival.
 */
import { treeLayout } from '@we/graph-layouts';
import type { GraphEdge, GraphNode, Layout } from '@we/graph-protocol';

import type { Link } from '../workspace/plane';
import { part, textOf, type Tree } from '../engine/tree';

export const MODES = ['grow', 'tree', 'circles', 'free', 'map'] as const;
/** Those one can choose. `circles` is the old word for grow. */
export const SHOWN = ['grow', 'tree', 'free', 'map'] as const;
export type ModeOf = (typeof MODES)[number];
/** `depth` alone is for every relation the kind says is followed. */
export interface Arrange { mode?: ModeOf; follow?: { rel: string; depth: number }[]; depth?: number; size?: string; room?: number; show?: 'list' | 'canvas' }

export function readArrange(t: Tree | undefined): Arrange {
  if (!t) return {};
  const out: Arrange = {};
  const mode = textOf(t, 'MODE');
  if (MODES.includes(mode as ModeOf)) out.mode = mode as ModeOf;
  const show = textOf(t, 'SHOW');
  if (show === 'list' || show === 'canvas') out.show = show;
  const follow = t[3].filter((f) => f[0] === 'FOLLOW').map((f) => ({ rel: textOf(f, 'REL') ?? '', depth: Number(part(f, 'DEPTH')?.[1] ?? 1) }));
  if (follow.length) out.follow = follow;
  const depth = part(t, 'DEPTH')?.[1];
  if (typeof depth === 'number' && depth >= 0) out.depth = depth;
  const size = part(t, 'SIZE');
  if (size) out.size = textOf(size, 'BY');
  const room = part(t, 'ROOM')?.[1];
  if (typeof room === 'number' && room > 0) out.room = room;
  return out;
}
/** The later wins, part by part. */
export const over = (...all: Arrange[]): Arrange => Object.assign({}, ...all.map((a) => Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined))));

/** The third is how much smaller it was made to have room. */
export type Spot = [number, number, number?];
/** A level deeper is so much smaller: three of them can be read at once (measured with a call, 27 Dec 2026). */
export const DEEPER = 0.85;
/** A card narrower than this, in pixels, has no words any more. */
export const WORDS_FROM = 96;
const inDepth = (i: Item): number => DEEPER ** (i.deep ?? 0);
export interface Item {
  id: string;
  /** What it stands beside. */
  by?: string;
  /** Of the usual size. */
  size?: number;
  /** As big as it may become while one looks: that room is kept free around it. */
  most?: number;
  /** What it is drawn as. */
  form?: 'card' | 'disc' | 'field';
  /** How deep it is under the one that begins its branch: each level is a bit smaller, words and all. */
  deep?: number;
  /** Somebody opened what it belongs to: it stands under that, with the others, as one block. */
  under?: boolean;
  /** Where it is in the order: when it was made, then its address. */
  key?: string;
}
/** Where somebody put a thing: a part of the level's width and height from its middle, or beside what it belongs to: the angle, and how many of that one's half widths away. Never pixels. */
export type Pin = { x: number; y: number } | { by: string; angle: number; far: number };

/**
 * What a level has on this screen: the free part of the window, as the rectangle that just fits into a circle of diameter 1.
 * `px` is how long that diameter is on the screen.
 */
export interface Field { w: number; h: number; px: number }
export function fieldOf(width: number, height: number): Field {
  const px = Math.max(1, Math.hypot(width, height));
  return { w: width / px, h: height / px, px };
}
export const WIDE = fieldOf(1380, 700);

/** Sizes on the screen, in pixels, from few things to many. The last is the smallest one that can be read and touched. */
const FORMS = { card: [[228, 118], [204, 104], [182, 96], [152, 56]], disc: [[270, 270], [226, 226], [184, 184], [132, 132]], field: [[380, 58], [340, 54], [300, 50], [260, 46]] };
export const SMALLEST = FORMS.card.length - 1;
/** Between two things: much when there are few of them. */
const GAPS = [44, 30, 20, 14];
/** So much of a level is covered at most: the rest is room for the next ones, and for lines. */
const FULL = { grow: 0.62, tree: 0.62, free: 0.7 };
/** So many small cards can be read at once on this screen. */
export const roomOf = (f: Field): number => {
  const [w, h] = FORMS.card[SMALLEST];
  return Math.max(3, Math.floor((f.w * f.h * f.px * f.px * 0.5) / ((w + GAPS[SMALLEST]) * (h + GAPS[SMALLEST]))));
};
interface Put { x: number; y: number; w: number; h: number }
/** Its size at a step, in level units, and how much is kept free for it. */
function sizeAt(i: Item, step: number, f: Field, most = false): { w: number; h: number } {
  const list = FORMS[i.form ?? 'card'];
  const [w, h] = list[Math.min(step, SMALLEST)];
  // On a phone a circle is smaller: a card has its words to show, a circle its name.
  const small = i.form === 'disc' && f.w * f.px < 640 ? 0.72 : 1;
  const k = (small * inDepth(i) * (most ? Math.max(i.most ?? 0, i.size ?? 1) : (i.size ?? 1)) * 0.82 ** Math.max(0, step - SMALLEST)) / f.px;
  return { w: w * k, h: h * k };
}

/** Things that stand, by a grid, so that a free place is found without asking all of them. */
class Ground {
  private cells = new Map<string, Put[]>();
  constructor(private f: Field, private cell: number, private gap: number) {}
  private keys(p: Put): string[] {
    const out: string[] = [];
    const c = (v: number) => Math.floor(v / this.cell);
    for (let i = c(p.x - p.w / 2); i <= c(p.x + p.w / 2); i++) for (let j = c(p.y - p.h / 2); j <= c(p.y + p.h / 2); j++) out.push(`${i},${j}`);
    return out;
  }
  add(p: Put): void {
    for (const k of this.keys(p)) this.cells.set(k, [...(this.cells.get(k) ?? []), p]);
  }
  inside = (p: Put): boolean => Math.abs(p.x) + p.w / 2 <= this.f.w / 2 + 1e-9 && Math.abs(p.y) + p.h / 2 <= this.f.h / 2 + 1e-9;
  /** As near to its place as it can be without leaving the level. */
  into(p: Put): Put {
    const hold = (v: number, most: number) => Math.max(-Math.max(0, most), Math.min(Math.max(0, most), v));
    return { ...p, x: hold(p.x, (this.f.w - p.w) / 2), y: hold(p.y, (this.f.h - p.h) / 2) };
  }
  /** `by`: a gap that is less than usual, for places somebody chose. */
  free(p: Put, gap = this.gap): boolean {
    const wide = { ...p, w: p.w + 2 * gap, h: p.h + 2 * gap };
    return this.keys(wide).every((k) => (this.cells.get(k) ?? []).every((o) => Math.abs(o.x - p.x) >= (o.w + p.w) / 2 + gap - 1e-9 || Math.abs(o.y - p.y) >= (o.h + p.h) / 2 + gap - 1e-9));
  }
  /** The free place nearest to a wish: side by side first, then anywhere. `wide`: how much farther to the side counts as near. */
  near(wish: Spot, w: number, h: number, wide = 1.15, gap = this.gap): Put | undefined {
    const at = (x: number, y: number): Put | undefined => { const p = { x, y, w, h }; return this.inside(p) && this.free(p, gap) ? p : undefined; };
    const start = this.into({ x: wish[0], y: wish[1], w, h });
    const first = at(start.x, start.y);
    if (first) return first;
    const [sx, sy] = [(w + gap) / 2, (h + gap) / 2];
    for (const [i, j] of steps(wide * (h + gap) / (w + gap), Math.ceil(this.f.w / sx) + 1, Math.ceil(this.f.h / sy) + 1)) {
      const p = at(start.x + i * sx, start.y + j * sy);
      if (p) return p;
    }
    const [fx, fy] = [this.f.w / 42, this.f.h / 42];
    let best: Put | undefined;
    let far = Infinity;
    for (let i = -21; i <= 21; i++) for (let j = -21; j <= 21; j++) {
      const d = Math.hypot((i * fx - start.x) / wide, j * fy - start.y);
      if (d >= far) continue;
      const p = at(i * fx, j * fy);
      if (p) [best, far] = [p, d];
    }
    return best;
  }
}
/** Steps over a grid, the nearest first. The same every time, so they are kept. */
const walks = new Map<string, [number, number][]>();
function steps(ratio: number, nx: number, ny: number): [number, number][] {
  const r = Math.round(ratio * 20) / 20;
  [nx, ny] = [Math.min(60, nx), Math.min(60, ny)];
  const key = `${r} ${nx} ${ny}`;
  let list = walks.get(key);
  if (!list) {
    list = [];
    for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) if (i || j) list.push([i, j]);
    const far = ([i, j]: [number, number]) => Math.hypot(i, j * r);
    list.sort((a, b) => far(a) - far(b) || Math.abs(a[1]) - Math.abs(b[1]) || b[0] - a[0] || a[1] - b[1]);
    if (walks.size > 60) walks.clear();
    walks.set(key, list);
  }
  return list;
}

/** First places of a tree, by We's layout, brought into the level. */
function treeOf(items: Item[], step: number, f: Field, gap: number): Map<string, Spot> {
  // By number and not by address: an address can be another on another machine.
  const no = new Map(items.map((i, n) => [i.id, `n${n}`]));
  const nodes = items.map((i) => ({ id: no.get(i.id)! })) as unknown as GraphNode[];
  const edges = items.filter((i) => i.by && no.has(i.by)).map((i) => ({ id: `${no.get(i.by!)}>${no.get(i.id)}`, source: no.get(i.by!)!, target: no.get(i.id)!, type: 'by' })) as unknown as GraphEdge[];
  const sizes = new Map(items.map((i) => { const s = sizeAt(i, step, f, true); return [no.get(i.id)!, { width: s.w * f.px, height: s.h * f.px }]; }));
  const wide = Math.max(...[...sizes.values()].map((s) => s.width));
  const high = Math.max(...[...sizes.values()].map((s) => s.height));
  const layout: Layout = treeLayout({ levelGap: high + 1.7 * gap * f.px, siblingGap: wide + gap * f.px, rank: 'longest' });
  const { positions } = layout.init({ nodes, edges, viewport: { width: f.w * f.px, height: f.h * f.px }, sizes });
  layout.stop?.();
  const all = [...positions.values()];
  if (!all.length) return new Map();
  const range = (k: 'x' | 'y') => { const v = all.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };
  const [[x0, x1], [y0, y1]] = [range('x'), range('y')];
  // Lines may be shorter, and a wide row is pushed together: who has no room then goes to the next free place.
  const kx = Math.min(1, ((f.w - wide / f.px) * f.px) / Math.max(1, x1 - x0)) / f.px;
  const ky = Math.min(1, ((f.h - high / f.px) * f.px) / Math.max(1, y1 - y0)) / f.px;
  return new Map(items.map((i) => { const p = positions.get(no.get(i.id)!)!; return [i.id, [(p.x - (x0 + x1) / 2) * kx, (p.y - (y0 + y1) / 2) * ky]]; }));
}
/** Those that have others around them stand apart: a grid with room for some more. */
function hubs(n: number, f: Field): Spot[] {
  const many = [1, 2, 3, 4, 6, 8, 12, 20, 30, 42, 56, 80, 120, 200].find((m) => n <= m) ?? n;
  let cols = 1;
  for (let c = 1; c <= many; c++) if (Math.min(f.w / c, (f.h / Math.ceil(many / c)) * 1.25) > Math.min(f.w / cols, (f.h / Math.ceil(many / cols)) * 1.25) + 1e-9) cols = c;
  const rows = Math.ceil(many / cols);
  return Array.from({ length: many }, (_, i): Spot => [((i % cols) + 0.5) / cols * f.w - f.w / 2, (Math.floor(i / cols) + 0.5) / rows * f.h - f.h / 2]);
}

export interface Placed {
  links: Link[];
  /** Those there was no room for. */
  folded: string[];
  step: number;
  /** Those that were made smaller to have room, and by how much. */
  shrunk?: Map<string, number>;
}
/** What the places are made from. `step` holds the size while one looks; `floor` is the smallest there may be. */
export interface Told {
  mode?: ModeOf;
  pins?: Map<string, Pin>;
  was?: Map<string, Spot>;
  /** `was` is of a window of this size: who stood stands exactly there, and whoever comes or was moved goes around them. */
  same?: boolean;
  field?: Field;
  step?: number;
  floor?: number;
  /** Room is made for all that is open: each with what stands under it is one block, and the blocks stand in rows. */
  blocks?: boolean;
}

const inOrder = (a: Item, b: Item): number => ((a.key ?? '') < (b.key ?? '') ? -1 : (a.key ?? '') > (b.key ?? '') ? 1 : 0);
/** A pin from where a thing was put, and the place a pin says. */
export function pinOf(at: Spot, f: Field, by?: { id: string; x: number; y: number; w: number }): Pin {
  const r = (n: number) => Math.round(n * 1e4) / 1e4;
  if (!by) return { x: r(at[0] / f.w), y: r(at[1] / f.h) };
  return { by: by.id, angle: r(Math.atan2(at[1] - by.y, at[0] - by.x)), far: r(Math.hypot(at[0] - by.x, at[1] - by.y) / (by.w / 2)) };
}
export const spotOf = (p: Pin, f: Field, by?: { x: number; y: number; w: number }): Spot | undefined =>
  'by' in p ? by && [by.x + Math.cos(p.angle) * p.far * (by.w / 2), by.y + Math.sin(p.angle) * p.far * (by.w / 2)] : [p.x * f.w, p.y * f.h];

/**
 * `pins` are places somebody chose. `was` are those of the last time, as parts of the level: they stay, and only who is new
 * looks for one. Without `was` all of it is worked out from the start, which is what everybody gets who comes in.
 */
export function arrange(given: Item[], opt: Told = {}): Placed {
  // In the order they were made. Without a key: in the order given.
  const items = given.every((i) => i.key !== undefined) ? [...given].sort(inOrder) : given;
  if (opt.step !== undefined) return at(items, opt.step, opt);
  const f = opt.field ?? WIDE;
  const mode = opt.mode === 'tree' || opt.mode === 'free' ? opt.mode : 'grow';
  const floor = opt.floor ?? 40;
  let out: Placed | undefined;
  for (let step = 0; step <= floor; step++) {
    const gap = GAPS[Math.min(step, SMALLEST)] / f.px;
    const covered = items.reduce((s, i) => { const z = sizeAt(i, step, f, true); return s + (z.w + gap) * (z.h + gap); }, 0);
    if (covered > (opt.blocks ? 0.9 : FULL[mode]) * f.w * f.h && step < floor) continue;
    out = at(items, step, opt);
    if (!out.folded.length) return out;
  }
  return out ?? at(items, floor, opt);
}
function at(items: Item[], step: number, opt: Told): Placed {
  const { pins = new Map<string, Pin>(), was = new Map<string, Spot>(), field: f = WIDE } = opt;
  const mode = opt.mode === 'tree' || opt.mode === 'free' ? opt.mode : 'grow';
  const gap = (GAPS[Math.min(step, SMALLEST)] * 0.82 ** Math.max(0, step - SMALLEST)) / f.px;
  const big = items.reduce((m, i) => Math.max(m, sizeAt(i, step, f, true).w), 0.01);
  const ground = new Ground(f, big + gap, gap);
  const stands = new Map<string, Put>();
  const put = (i: Item, p: Put) => { stands.set(i.id, p); ground.add(p); };
  const shrunk = new Map<string, number>();
  const size = (i: Item) => { const z = sizeAt(i, step, f, true); const k = shrunk.get(i.id) ?? 1; return { w: z.w * k, h: z.h * k }; };
  const known = new Map(items.map((i) => [i.id, i]));
  const by = (i: Item) => (i.by !== undefined && known.has(i.by) ? i.by : undefined);
  /** What somebody put there stands there, and does not cover another one. */
  const pin = (i: Item): void => {
    const p = pins.get(i.id);
    const spot = p && spotOf(p, f, 'by' in p ? wide(p.by) : undefined);
    if (!spot) return;
    const z = size(i);
    const here = ground.into({ x: spot[0], y: spot[1], ...z });
    put(i, ground.free(here, 0) ? here : (ground.near([here.x, here.y], z.w, z.h, 1.15, gap / 2) ?? here));
  };
  // By its usual width: a thing that grows by a step does not push away what stands beside it.
  const wide = (id: string) => { const p = stands.get(id); const i = known.get(id); return p && i && { x: p.x, y: p.y, w: sizeAt({ ...i, size: 1 }, step, f).w }; };
  if (opt.same) for (const i of items) {
    const p = was.get(i.id);
    if (!p) continue;
    if (p[2] && p[2] < 1) shrunk.set(i.id, p[2]);
    put(i, { x: p[0] * f.w, y: p[1] * f.h, ...size(i) });
  }
  const own = items.filter((i) => pins.has(i.id));
  for (const i of own) if (!stands.has(i.id) && !('by' in pins.get(i.id)!)) pin(i);
  // Beside a thing that stands: a chain of them, from the first one down.
  const late = (): void => { for (let more = true; more; ) { more = false; for (const i of own) if (!stands.has(i.id)) { const p = pins.get(i.id)!; if ('by' in p && stands.has(p.by)) pin(i), (more = true); } } };
  // What stood here stays, unless somebody put a thing onto it.
  const again = (i: Item): void => {
    const p = pins.has(i.id) || stands.has(i.id) ? undefined : was.get(i.id);
    if (!p) return;
    const here = ground.into({ x: p[0] * f.w, y: p[1] * f.h, ...size(i) });
    if (ground.free(here, gap * 0.45)) put(i, here);
  };
  // First those somebody put something beside, so that it finds its place.
  const held = new Set([...pins.values()].map((p) => ('by' in p ? p.by : '')));
  for (const i of items) if (held.has(i.id)) again(i);
  late();
  for (const i of items) again(i);
  const folded: string[] = [];
  const place = (i: Item, wish: Spot, side = 1.15): void => {
    if (stands.has(i.id)) return;
    const z = size(i);
    const p = ground.near(wish, z.w, z.h, side);
    if (p) put(i, p), late();
    else folded.push(i.id);
  };
  /**
   * What somebody opened: all that belongs to it under it, in rows, where the whole of it has room. Nobody else moves for it.
   * Without room it is made smaller, as long as one can read it. With no room even then none of it is here.
   */
  const branch = (up: Item, p: Put): void => {
    const kids = items.filter((i) => i.under && by(i) === up.id && !stands.has(i.id) && !folded.includes(i.id));
    if (!kids.length) return;
    const s = inDepth(kids[0]);
    const [g, down, in_] = [(12 * s) / f.px, (24 * s) / f.px, (18 * s) / f.px];
    const raw = kids.map((i) => sizeAt(i, step, f, true));
    const [w0, h0] = [Math.max(...raw.map((z) => z.w)), Math.max(...raw.map((z) => z.h))];
    const ways = [...new Set(((kids[0].deep ?? 1) > 1 ? [2, 3, 1, 4] : [3, 2, 4, 1]).map((c) => Math.min(c, kids.length)))];
    const near: Spot[] = [];
    for (let x = -12; x <= 12; x++) for (let y = 0; y <= 10; y++) near.push([(x * 26) / f.px, (y * 26) / f.px]);
    near.sort((a, b) => Math.hypot(...(a as [number, number])) - Math.hypot(...(b as [number, number])));
    for (const k of [1, 0.92, 0.84, 0.77, 0.7]) {
      const [w, h] = [w0 * k, h0 * k];
      if (k < 1 && w * f.px < WORDS_FROM) break;
      let best: { at: Put; cols: number; far: number } | undefined;
      for (const cols of ways) {
        const rows = Math.ceil(kids.length / cols);
        const [W, H] = [cols * w + (cols - 1) * g, rows * h + (rows - 1) * g];
        for (const [dx, dy] of near) {
          const at = { x: p.x - p.w / 2 + in_ + W / 2 + dx, y: p.y + p.h / 2 + down + H / 2 + dy, w: W, h: H };
          if (!ground.inside(at) || !ground.free(at, Math.min(gap, down) * 0.45)) continue;
          const far = Math.hypot(dx, dy) + ways.indexOf(cols) * 0.02;
          if (!best || far < best.far) best = { at, cols, far };
          break;
        }
      }
      if (!best) continue;
      const { at, cols } = best;
      kids.forEach((i, n) => {
        if (k < 1) shrunk.set(i.id, k);
        put(i, { x: at.x - at.w / 2 + w / 2 + (n % cols) * (w + g), y: at.y - at.h / 2 + h / 2 + Math.floor(n / cols) * (h + g), ...size(i) });
      });
      return late();
    }
    folded.push(...kids.map((i) => i.id));
  };
  /** A thing with all that stands under it: how much room that takes, and where each goes from its upper left corner. */
  interface Block { w: number; h: number; put(x: number, y: number): void; ids: string[] }
  const block = (i: Item): Block => {
    const [z, s] = [size(i), inDepth(i)];
    const kids = items.filter((k) => by(k) === i.id && !stands.has(k.id)).map(block);
    const [g, down, in_] = [(12 * s) / f.px, (24 * s) / f.px, kids.length ? (18 * s) / f.px : 0];
    const cols = (i.deep ?? 0) ? 2 : 3;
    const rows = Array.from({ length: Math.ceil(kids.length / cols) }, (_, r) => kids.slice(r * cols, (r + 1) * cols));
    const wide = Math.max(z.w, ...rows.map((r) => in_ + r.reduce((a, k) => a + k.w + g, -g)));
    const high = z.h + (rows.length ? down : 0) + rows.reduce((a, r) => a + Math.max(...r.map((k) => k.h)) + g, rows.length ? -g : 0);
    return { w: wide, h: high, ids: [i.id, ...kids.flatMap((k) => k.ids)], put: (x, y) => {
      put(i, { x: x + z.w / 2, y: y + z.h / 2, ...z });
      let top = y + z.h + down;
      for (const r of rows) {
        let left = x + in_;
        for (const k of r) k.put(left, top), (left += k.w + g);
        top += Math.max(...r.map((k) => k.h)) + g;
      }
    } };
  };
  if (opt.blocks) {
    const [side, line] = [22 / f.px, 26 / f.px];
    let [x, y, high] = [-f.w / 2, -f.h / 2, 0];
    for (const i of items) {
      if (stands.has(i.id) || (by(i) !== undefined && !stands.has(by(i)!)) || folded.includes(i.id)) continue;
      const b = block(i);
      for (let found = false; !found; ) {
        if (x + b.w > f.w / 2 + 1e-9) {
          if (x === -f.w / 2 || !high) high = Math.max(high, 20 / f.px);
          [x, y, high] = [-f.w / 2, y + high + line, 0];
        }
        if (y + b.h > f.h / 2 + 1e-9 || b.w > f.w) {
          folded.push(...b.ids.filter((k) => !folded.includes(k)));
          break;
        }
        const here = { x: x + b.w / 2, y: y + b.h / 2, w: b.w, h: b.h };
        if (ground.free(here, gap * 0.45)) {
          b.put(x, y);
          [x, high, found] = [x + b.w + side, Math.max(high, b.h), true];
        } else x += 24 / f.px;
      }
    }
  }
  const below = new Set(items.map(by).filter((x) => x !== undefined));
  if (opt.blocks) void 0;
  else if (mode === 'tree') {
    const wish = treeOf(items, step, f, gap);
    for (const i of items) if (!stands.has(i.id) && !i.under) { const up = was.size && by(i) !== undefined ? stands.get(by(i)!) : undefined; place(i, up ? beside(up, wish.get(i.id)!) : wish.get(i.id)!); };
  } else {
    const roots = items.filter((i) => by(i) === undefined);
    const first = roots.filter((i) => below.has(i.id));
    if (mode === 'grow') {
      const spots = hubs(first.length, f);
      first.forEach((i, n) => place(i, spots[n]));
    }
    // In the order they were made, whatever they are: so one more at the end is the last one here too. What belongs to
    // something that is not there yet comes right after it.
    const later = new Map<string, Item[]>();
    /** How many stand around one already. */
    const of = new Map<string, number>();
    /** The next one of those around a thing: each a third of a turn and a bit further, so that one more moves none. */
    const around = (p: Put, z: { w: number; h: number }, n: number): Spot => {
      const a = Math.PI * 0.86 + n * 2.39996;
      return [p.x + Math.cos(a) * ((p.w + z.w) / 2 + 1.4 * gap), p.y + Math.sin(a) * ((p.h + z.h) / 2 + 1.9 * gap)];
    };
    const one = (i: Item): void => {
      const up = by(i);
      if (i.under && up !== undefined) return;
      const p = up !== undefined && mode !== 'free' ? stands.get(up) : undefined;
      if (p) place(i, around(p, size(i), of.get(up!) ?? 0)), of.set(up!, (of.get(up!) ?? 0) + 1);
      else if (mode === 'free') rows(i);
      else if (up !== undefined && !folded.includes(up) && !done.has(up)) return void later.set(up, [...(later.get(up) ?? []), i]);
      // No room for what it belongs to: it is in there too.
      else if (up !== undefined) folded.push(i.id);
      else place(i, [0, 0], 1.7);
      done.add(i.id);
      for (const k of later.get(i.id) ?? []) one(k);
    };
    const done = new Set<string>();
    let row = 0;
    /** Nobody has put it anywhere: it waits at the lower edge, side by side with the others. */
    const rows = (i: Item): void => {
      if (stands.has(i.id)) return;
      const z = size(i);
      const cols = Math.max(1, Math.floor((f.w + gap) / (z.w + gap)));
      for (const most = cols * Math.ceil(f.h / (z.h + gap)); row < most; row++) {
        const p = { x: ((row % cols) - (cols - 1) / 2) * (z.w + gap), y: f.h / 2 - z.h / 2 - Math.floor(row / cols) * (z.h + gap), ...z };
        if (ground.inside(p) && ground.free(p)) return put(i, p);
      }
      place(i, [0, 0], 1.7);
    };
    items.forEach(one);
  }
  // From the top down: what is opened inside something opened stands under that.
  for (let more = true; more; ) {
    more = false;
    if (!opt.blocks) for (const i of items) if (i.under && !stands.has(i.id) && !folded.includes(i.id)) {
      const up = known.get(by(i) ?? '');
      const p = up && stands.get(up.id);
      if (p) branch(up, p), (more = true);
      else if (!up || folded.includes(up.id)) folded.push(i.id), (more = true);
    }
  }
  return {
    links: items.filter((i) => stands.has(i.id)).map((i) => { const [p, z, k] = [stands.get(i.id)!, sizeAt(i, step, f), shrunk.get(i.id) ?? 1]; const scale = inDepth(i) * k; return { child: i.id, x: p.x, y: p.y, d: z.w * k, ...(z.h === z.w ? {} : { r: z.h / z.w }), ...(scale === 1 ? {} : { scale }) }; }),
    folded, step, ...(shrunk.size ? { shrunk } : {}),
  };
}
const beside = (p: Put, wish: Spot): Spot => [(p.x + wish[0]) / 2, p.y + Math.max(p.h, 0)];

/** The usual width of a thing at a step: what a pin beside it is measured by. */
export const widthOf = (i: Item, step: number, f: Field): number => sizeAt({ ...i, size: 1 }, step, f).w;
/**
 * Where a thing goes that somebody lets go: there, or at the nearest place where it covers nobody. What hangs on it (`own`)
 * comes along as it stood. Only these get a place: nobody else ever moves for them.
 */
export function letDown(all: Link[], id: string, own: Set<string>, to: Spot, f: Field): Map<string, Spot> {
  const gap = 8 / f.px;
  const high = (l: Link) => l.d * (l.r ?? 1);
  const it = all.find((l) => l.child === id)!;
  const rest = all.filter((l) => l.child !== id && !own.has(l.child));
  const kids = all.filter((l) => own.has(l.child));
  const free = (l: Link, x: number, y: number, among: Link[], g = gap) =>
    Math.abs(x) + l.d / 2 <= f.w / 2 + 1e-9 && Math.abs(y) + high(l) / 2 <= f.h / 2 + 1e-9 &&
    among.every((o) => Math.abs(o.x - x) >= (o.d + l.d) / 2 + g || Math.abs(o.y - y) >= (high(o) + high(l)) / 2 + g);
  const hold = (v: number, most: number) => Math.max(-Math.max(0, most), Math.min(Math.max(0, most), v));
  const near = (l: Link, x: number, y: number, fits: (x: number, y: number) => boolean, most = f.px): Spot | undefined => {
    [x, y] = [hold(x, (f.w - l.d) / 2), hold(y, (f.h - high(l)) / 2)];
    if (fits(x, y)) return [x, y];
    for (let ring = 1; ring * 10 < most; ring++) {
      const n = Math.min(48, 8 * ring);
      for (let a = 0; a < n; a++) {
        const p: Spot = [x + (Math.cos((a / n) * 2 * Math.PI) * ring * 10) / f.px, y + (Math.sin((a / n) * 2 * Math.PI) * ring * 10) / f.px];
        if (fits(p[0], p[1])) return p;
      }
    }
    return undefined;
  };
  const whole = near(it, to[0], to[1], (x, y) => free(it, x, y, rest) && kids.every((k) => free(k, k.x + x - it.x, k.y + y - it.y, rest)), 40);
  const out = new Map<string, Spot>();
  if (whole) {
    for (const k of [it, ...kids]) out.set(k.child, [k.x + whole[0] - it.x, k.y + whole[1] - it.y]);
    return out;
  }
  // There is no room for all of it just there. It goes where the hand is all the same, and each of its own finds the nearest place.
  const done = [...rest];
  const at = near(it, to[0], to[1], (x, y) => free(it, x, y, rest)) ?? to;
  out.set(id, at);
  done.push({ ...it, x: at[0], y: at[1] });
  for (const k of kids) {
    const p = near(k, k.x + at[0] - it.x, k.y + at[1] - it.y, (x, y) => free(k, x, y, done)) ?? [hold(k.x + at[0] - it.x, (f.w - k.d) / 2), hold(k.y + at[1] - it.y, (f.h - high(k)) / 2)];
    out.set(k.child, p);
    done.push({ ...k, x: p[0], y: p[1] });
  }
  return out;
}

/**
 * Better places for those that need one, and for as few as can be: who has no room now, or stands farther from its own
 * place than one that is free. Everybody else stays. `is` is how they stand now, `best` how all would stand from the start.
 */
export function tidied(is: Link[], best: Placed, pinned: (id: string) => boolean): { child: string; from?: Link; to: Link }[] {
  const now = new Map(is.map((l) => [l.child, l]));
  return best.links.flatMap((to) => {
    const from = now.get(to.child);
    if (pinned(to.child)) return [];
    return !from || Math.hypot(from.x - to.x, from.y - to.y) > 1e-6 || Math.abs(from.d / to.d - 1) > 1e-6 ? [{ child: to.child, from, to }] : [];
  });
}

/** So many steps bigger, for a count: it changes only when the count passes one. */
export const stepOf = (n: number): number => [1, 3, 8, 20].filter((s) => n >= s).length;

/** An `ARRANGE` with some parts changed. `DEPTH` is that of every relation it follows; without one it is the depth alone. */
export function arranged(had: Tree | undefined, set: Record<string, unknown>): Tree {
  const n = (symbol: string, value: Tree[1] = null, ...kids: Tree[]): Tree => [symbol, value, false, kids];
  const kept = (had?.[3] ?? []).filter((c) => !((c[0] === 'SIZE' && 'BY' in set) || c[0] in set));
  return n('ARRANGE', null, ...kept, ...Object.entries(set).filter(([, v]) => v !== null).map(([k, v]) => (k === 'BY' ? n('SIZE', null, n('BY', v as Tree[1])) : n(k, v as Tree[1]))));
}
