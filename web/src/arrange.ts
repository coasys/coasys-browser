/**
 * Where the items of a level stand. A level is a circle of diameter 1 around (0, 0). What is said about it is a small tree:
 *
 *   ARRANGE
 *     MODE grow                            grow (what belongs together is near), tree, circles, free
 *     FOLLOW ( REL Task.part_of, DEPTH 2 )  these stand beside what they belong to, with lines, so deep; deeper is inside
 *     SIZE ( BY count )                    or `BY <field>`: in few steps
 *     ROOM 40                              most items at once; the rest is one circle with a number
 *
 * It may be said by the kind (its default), by the level (for all) and by me; the later one wins, part by part. A place
 * somebody chose wins over all of it: mine, then the shared one. What has stood somewhere while one looks stays there.
 * The first places come from We's layouts, started from the address of the level: the same start gives the same picture.
 */
import { forceLayout, treeLayout } from '@we/graph-layouts';
import type { GraphEdge, GraphNode, Layout } from '@we/graph-protocol';

import type { Link } from './plane';
import { part, textOf, type Tree } from './tree';

export const MODES = ['grow', 'tree', 'circles', 'free'] as const;
export type ModeOf = (typeof MODES)[number];
/** `depth` alone is for every relation the kind says is followed. */
export interface Arrange { mode?: ModeOf; follow?: { rel: string; depth: number }[]; depth?: number; size?: string; room?: number }

export function readArrange(t: Tree | undefined): Arrange {
  if (!t) return {};
  const out: Arrange = {};
  const mode = textOf(t, 'MODE');
  if (MODES.includes(mode as ModeOf)) out.mode = mode as ModeOf;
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

export type Spot = [number, number];
export interface Item {
  id: string;
  /** What it stands beside. */
  by?: string;
  /** Of the usual size. */
  size?: number;
}

/** As many circles as fit into a level at one size. Sizes have few steps, so that one more changes nothing most of the time. */
const STEPS = [3, 6, 10, 18, 30, 48, 80, 130, 210, 340, 550, 900, 1500];
/** So much of a level is covered at most: the rest is what makes room for one more. */
const FULL = 0.27;
export const sizeFor = (weight: number): number => Math.min(0.29, Math.sqrt(FULL / (STEPS.find((many) => weight <= many) ?? weight)));
/** Things may stand so far from the middle, and the caption is above them. */
const EDGE = 0.462;
const CAPTION = { y: -0.315, x: 0.35 };
/** Two cards are apart when one of their sides is. */
const GAP = 0.9;
interface Put { x: number; y: number; d: number }
const apart = (a: Put, b: Put): boolean => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) >= ((a.d + b.d) / 2) * GAP - 1e-9;
const inside = (p: Put): boolean => Math.hypot(p.x, p.y) + p.d / 2 <= EDGE && (p.y - p.d / 2 >= CAPTION.y || Math.abs(p.x) - p.d / 2 >= CAPTION.x);

/** Things that stand, by a grid, so that a free place is found without asking all of them. */
class Ground {
  private cells = new Map<string, Put[]>();
  constructor(private cell: number) {}
  private keys(p: Put, more = 0): string[] {
    const r = p.d / 2 + more;
    const out: string[] = [];
    for (let i = Math.floor((p.x - r) / this.cell); i <= Math.floor((p.x + r) / this.cell); i++) for (let j = Math.floor((p.y - r) / this.cell); j <= Math.floor((p.y + r) / this.cell); j++) out.push(`${i},${j}`);
    return out;
  }
  add(p: Put): void {
    for (const k of this.keys(p)) this.cells.set(k, [...(this.cells.get(k) ?? []), p]);
  }
  free(p: Put): boolean {
    return this.keys(p).every((k) => (this.cells.get(k) ?? []).every((o) => apart(o, p)));
  }
  /** The free place nearest to a wish, or none. */
  near(wish: Spot, d: number): Put | undefined {
    const at = (x: number, y: number): Put | undefined => { const p = { x, y, d }; return inside(p) && this.free(p) ? p : undefined; };
    const first = at(...wish);
    if (first) return first;
    for (let r = d / 5; r < 1.1; r += d / 5) {
      const n = Math.max(8, Math.ceil((2 * Math.PI * r) / (d / 4)));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI;
        const p = at(wish[0] + r * Math.cos(a), wish[1] + r * Math.sin(a));
        if (p) return p;
      }
    }
    return undefined;
  }
}

/** A number from an address: where a layout starts. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** First places, by We's layouts, brought into the circle. */
function first(mode: ModeOf, items: Item[], d: number, seed: number): Map<string, Spot> {
  if (mode === 'circles' || mode === 'free') return new Map();
  const nodes = items.map((i) => ({ id: i.id })) as unknown as GraphNode[];
  const edges = items.filter((i) => i.by).map((i) => ({ id: `${i.by}>${i.id}`, source: i.by!, target: i.id, type: 'by' })) as unknown as GraphEdge[];
  const unit = 100;
  const sizes = new Map(items.map((i) => [i.id, { width: unit * (i.size ?? 1), height: unit * (i.size ?? 1) }]));
  const layout: Layout = mode === 'tree' ? treeLayout({ levelGap: unit * 1.45, siblingGap: unit * 1.12, rank: 'longest' }) : forceLayout({ seed, settle: true, distance: unit * 0.5, charge: -unit * 1.6, centre: 0.2, iterations: items.length > 200 ? 90 : 180, boxes: { gapX: 12, gapY: 12 } });
  const { positions } = layout.init({ nodes, edges, viewport: { width: 1000, height: 1000 }, sizes });
  layout.stop?.();
  const all = [...positions.values()];
  if (!all.length) return new Map();
  const mid = (k: 'x' | 'y') => (Math.min(...all.map((p) => p[k])) + Math.max(...all.map((p) => p[k]))) / 2;
  const [cx, cy] = [mid('x'), mid('y')];
  const reach = Math.max(1, ...all.map((p) => Math.hypot(p.x - cx, p.y - cy)));
  // As big as it wants to be, or as small as it has to be.
  const k = Math.min(d / unit, (EDGE - d) / reach);
  return new Map([...positions].map(([id, p]) => [id, [(p.x - cx) * k, (p.y - cy) * k + 0.045]]));
}
/** Side by side from the middle: where one goes that belongs to nothing. */
function rings(n: number, d: number): Spot[] {
  const spots: Spot[] = [];
  const step = d * 1.06;
  for (let q = -30; q <= 30; q++) for (let r = -30; r <= 30; r++) {
    const [x, y] = [(q + r / 2) * step, r * step + 0.045];
    if (inside({ x, y, d })) spots.push([x, y]);
  }
  return spots.sort((a, b) => Math.hypot(a[0], a[1] - 0.045) - Math.hypot(b[0], b[1] - 0.045) || a[1] - b[1] || a[0] - b[0]).slice(0, n);
}

export interface Placed { links: Link[]; /** Those there was no room for. */ folded: string[]; d: number }
/**
 * `pins` are places somebody chose, `was` those of the last time. Neither is moved. Whoever is new goes next to what it
 * belongs to, or to where the mode would have it, as near as there is room.
 */
export function arrange(items: Item[], opt: { mode?: ModeOf; pins?: Map<string, Spot>; was?: Map<string, Spot>; seed?: string; d?: number }): Placed {
  const { pins = new Map<string, Spot>(), was = new Map<string, Spot>(), mode = 'circles' } = opt;
  const weight = items.reduce((s, i) => s + (i.size ?? 1) ** 2, 0);
  const d = opt.d ?? sizeFor(weight);
  const ground = new Ground(d * 1.5);
  const at = new Map<string, Put>();
  const put = (id: string, p: Put) => (at.set(id, p), ground.add(p));
  const size = (i: Item) => d * (i.size ?? 1);
  for (const i of items) { const p = pins.get(i.id); if (p) put(i.id, { x: p[0], y: p[1], d: size(i) }); }
  // What stood here stays, unless somebody put a thing onto it.
  const old: Item[] = [];
  for (const i of items) {
    if (at.has(i.id)) continue;
    const p = was.get(i.id);
    const here = p && { x: p[0], y: p[1], d: size(i) };
    if (here && ground.free(here)) put(i.id, here);
    else old.push(i);
  }
  const start = old.length === items.length - pins.size || !was.size ? first(mode, items, d, seedOf(opt.seed ?? '')) : new Map<string, Spot>();
  const spots = rings(items.length * 2, d);
  const folded: string[] = [];
  let next = 0;
  // Parents first: what belongs to one goes beside it.
  const known = new Set(items.map((i) => i.id));
  const depth = (i: Item, n = 0): number => { const up = i.by && known.has(i.by) && n < 12 ? items.find((x) => x.id === i.by) : undefined; return up ? depth(up, n + 1) + 1 : 0; };
  const rank = new Map(old.map((i) => [i.id, i.by ? depth(i) : 0]));
  for (const i of [...old].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)) {
    const by = i.by ? at.get(i.by) : undefined;
    let wish = was.get(i.id) ?? start.get(i.id) ?? (by ? ([by.x, by.y + by.d] as Spot) : undefined);
    while (!wish && next < spots.length) { const s = spots[next++]; if (ground.free({ x: s[0], y: s[1], d: size(i) })) wish = s; }
    const p = ground.near(wish ?? [0, 0.045], size(i));
    if (p) put(i.id, p);
    else folded.push(i.id);
  }
  return { links: items.filter((i) => at.has(i.id)).map((i) => ({ child: i.id, ...at.get(i.id)! })), folded, d };
}

/** So many steps bigger, for a count: it changes only when the count passes one. */
export const stepOf = (n: number): number => [1, 3, 8, 20].filter((s) => n >= s).length;

/** An `ARRANGE` with some parts changed. `DEPTH` is that of every relation it follows; without one it is the depth alone. */
export function arranged(had: Tree | undefined, set: Record<string, unknown>): Tree {
  const n = (symbol: string, value: Tree[1] = null, ...kids: Tree[]): Tree => [symbol, value, false, kids];
  const kept = (had?.[3] ?? []).filter((c) => !((c[0] === 'SIZE' && 'BY' in set) || c[0] in set));
  return n('ARRANGE', null, ...kept, ...Object.entries(set).filter(([, v]) => v !== null).map(([k, v]) => (k === 'BY' ? n('SIZE', null, n('BY', v as Tree[1])) : n(k, v as Tree[1]))));
}
