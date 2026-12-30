/**
 * A level as a tree. Those that hang on nothing stand in a row and stay there. What is opened stands below them, each branch as
 * near to where it hangs as the others let it, so that opening one moves the row only when the whole tree gets too big. Many
 * children stand in several rows. A line goes in the gaps between the rows and along the edge of a branch, and never behind a card.
 *
 * It grows down as long as the cards of the first row can be read side by side. With more of them it grows to the right: a card is
 * wide and flat, so many more can be read one below the other. That goes by how many begin it and by the window alone, and so it
 * does not change by opening. In here a row is a row either way: `b` goes along it, `d` goes deeper.
 *
 * With more than the window has room for all of it is smaller: from far one sees the shape, and from near the words. Everything here
 * is counted in pixels of a tree that is as big as it wants to be, and brought into the level at the end.
 */
import { DEEPER, type Field, type Pin, type Spot, spotOf } from './arrange';
import type { Link } from '../workspace/plane';

export interface Leaf { id: string; by?: string }
export interface Grove { links: Link[]; /** The way of the line to each that hangs on another, corner by corner. */ ways: Map<string, Spot[]>; /** It grows to the right. */ right: boolean }
/** A card, and what is between two of a row, between two rows of one branch, and before what hangs on them. */
const DOWN = { w: 196, h: 88, gap: 16, between: 26, deeper: 32 };
const RIGHT = { w: 196, h: 68, gap: 10, between: 46, deeper: 50 };
/** Narrower than this a card of the first row does not say enough. */
const TOP = 172;
interface Bit { w: number; h: number; put(x: number, y: number, from?: { x: number; y: number; lane: number }): void }

/** As near to their wishes as they can be, in their order and without touching. */
export function spread(wish: number[], wide: number[], gap: number): number[] {
  const off: number[] = [];
  wide.forEach((w, i) => off.push(i ? off[i - 1]! + wide[i - 1]! + gap : 0 * w));
  const sets: { sum: number; n: number }[] = [];
  wish.forEach((x, i) => {
    sets.push({ sum: x - off[i]!, n: 1 });
    for (let l = sets.length; l > 1 && sets[l - 2]!.sum / sets[l - 2]!.n > sets[l - 1]!.sum / sets[l - 1]!.n; l = sets.length) { const s = sets.pop()!; sets[l - 2]!.sum += s.sum; sets[l - 2]!.n += s.n; }
  });
  return sets.flatMap((s) => Array.from({ length: s.n }, () => s.sum / s.n)).map((x, i) => x + off[i]!);
}
/** The same, and between two ends as far as there is room for all of them. */
export function within(at: number[], wide: number[], gap: number, from: number, to: number): number[] {
  if (wide.reduce((a, w) => a + w + gap, -gap) > to - from) return at;
  const out = [...at];
  for (let [i, end] = [out.length - 1, to]; i >= 0; i--) (out[i] = Math.min(out[i]!, end - wide[i]!)), (end = out[i]! - gap);
  for (let [i, start] = [0, from]; i < out.length; i++) (out[i] = Math.max(out[i]!, start)), (start = out[i]! + wide[i]! + gap);
  return out;
}
/** So many beside each other. It goes by how many they are alone, so that what is opened elsewhere changes nothing here. */
const across = (n: number, slim: number, right: boolean): number => (n <= 3 ? n : right ? Math.min(n, Math.max(2, Math.round(9 * slim))) : Math.min(n, Math.max(2, Math.ceil(Math.sqrt(n * 1.9 * slim)))));
const rowsOf = <T,>(list: T[], cols: number): T[][] => { const rows = Math.ceil(list.length / cols); const each = Math.ceil(list.length / Math.max(1, rows)); return Array.from({ length: rows }, (_, r) => list.slice(r * each, (r + 1) * each)).filter((r) => r.length); };

/** `hold`: where they stood. The whole tree is laid so that those at the top move as little as can be. */
export function forest(items: Leaf[], f: Field, opt: { pins?: Map<string, Pin>; hold?: Map<string, Spot> } = {}): Grove {
  if (!items.length) return { links: [], ways: new Map(), right: false };
  const known = new Set(items.map((i) => i.id));
  const kids = new Map<string, string[]>();
  const tops: string[] = [];
  for (const i of items) if (i.by !== undefined && known.has(i.by) && i.by !== i.id) kids.set(i.by, [...(kids.get(i.by) ?? []), i.id]); else tops.push(i.id);
  const [W, H] = [f.w * f.px, f.h * f.px];
  const right = tops.length * (TOP + DOWN.gap) > W + DOWN.gap;
  const c = right ? RIGHT : DOWN;
  /** How long the level and a card are along a row, and into the depth. */
  const [B, D, cb, cd] = right ? [H, W, c.h, c.w] : [W, H, c.w, c.h];
  /** `slim`: how long the rows are. `big`: the first ones are so much bigger. */
  const lay = (slim: number, big = 1) => {
    const at = new Map<string, { x: number; y: number; s: number }>();
    const ways = new Map<string, Spot[]>();
    /** Side by side, and under them what each of them has open. */
    const row = (ids: string[], deep: number): Bit & { centre: (i: number) => number } => {
      const s = deep ? DEEPER ** deep : big;
      const t = Math.min(1, s);
      const [w, h, g] = [cb * s, cd * s, c.gap * s];
      const x = ids.map((_, i) => i * (w + g) + w / 2);
      const open = ids.flatMap((id, i) => (kids.has(id) ? [{ id, i, bit: branch(id, deep + 1) }] : []));
      const long = ids.length * (w + g) - g;
      const near = spread(open.map((o) => x[o.i]! - o.bit.w / 2), open.map((o) => o.bit.w), 30 * t);
      // What the first ones have open takes the room beside them, before anything has to get smaller.
      const left = deep ? near : within(near, open.map((o) => o.bit.w), 30 * t, Math.min(0, (long - B) / 2), Math.max(long, (long + B) / 2));
      const start = Math.min(0, ...left);
      const end = Math.max(long, ...open.map((o, n) => left[n]! + o.bit.w));
      // Their lines have a lane each. Who goes to the right goes below those that begin farther right: so none crosses another.
      const lanes = open.map((o, n) => ({ n, right: left[n]! + o.bit.w / 2 - x[o.i]! > 1 }));
      const order = [...lanes.filter((l) => !l.right), ...lanes.filter((l) => l.right).reverse()].map((l) => l.n);
      const lane = (n: number) => (16 + order.indexOf(n) * 7) * t;
      const down = (c.deeper + Math.max(0, open.length - 1) * 7) * t;
      return {
        w: end - start, h: h + (open.length ? down + Math.max(...open.map((o) => o.bit.h)) : 0), centre: (i) => x[i]! - start,
        put: (x0, y0) => {
          ids.forEach((id, i) => at.set(id, { x: x0 - start + x[i]!, y: y0 + h / 2, s }));
          open.forEach((o, n) => o.bit.put(x0 - start + left[n]!, y0 + h + down, { x: x0 - start + x[o.i]!, y: y0 + h, lane: y0 + h + lane(n) }));
        },
      };
    };
    /** All that hangs on one, in rows. */
    const branch = (id: string, deep: number): Bit => {
      const s = DEEPER ** deep;
      const list = rowsOf(kids.get(id)!, across(kids.get(id)!.length, slim, right));
      const rows = list.map((r) => row(r, deep));
      const [edge, between] = [rows.length > 1 ? 15 * s : 0, c.between * s];
      return {
        w: edge + Math.max(...rows.map((r) => r.w)), h: rows.reduce((a, r) => a + r.h + between, -between),
        put: (x0, y0, from) => {
          let top = y0;
          rows.forEach((r, n) => {
            r.put(x0 + edge, top);
            const bus = top - between / 2;
            const rail = x0 + 4 * s;
            list[n]!.forEach((k, i) => {
              const x = x0 + edge + r.centre(i);
              if (from) ways.set(k, [[from.x, from.y], [from.x, from.lane], ...(n ? [[rail, from.lane], [rail, bus], [x, bus]] as Spot[] : [[x, from.lane]] as Spot[]), [x, top]]);
            });
            top += r.h + between;
          });
        },
      };
    };
    const first = rowsOf(tops, Math.max(1, Math.floor((B + c.gap) / ((right ? c.h * 0.8 : TOP) + c.gap))));
    const rows = first.map((r) => row(r, 0));
    const [w, h] = [Math.max(...rows.map((r) => r.w)), rows.reduce((a, r) => a + r.h + 30, -30)];
    let y = 0;
    for (const r of rows) r.put((w - r.w) / 2, y), (y += r.h + 30);
    return { at, ways, w, h, slim, rows: first.map((r) => r.length * (cb + c.gap)), k: Math.min(1, B / w, D / h) };
  };
  let best = lay(1);
  // When all of it gets smaller anyway the shape may be another one too, if more can be read like that.
  if (best.k < 0.8) for (const slim of right ? [0.67, 0.45, 0.33] : [2, 0.5, 0.25]) { const other = lay(slim); if (other.k > best.k * 1.1) best = other; }
  // From far the first ones still say their names, where there is room along them.
  if (best.k < 0.7) {
    const long = Math.max(...best.rows) || 1;
    const bigger = lay(best.slim, Math.max(1, Math.min(1 / best.k, (best.w * 0.98) / long)));
    if (bigger.k > best.k * 0.8) best = bigger;
  }
  const { at, ways, k, w } = best;
  const wide = w * k;
  const near = (v: number) => Math.max(-B / 2, Math.min(B / 2 - wide, v));
  const moved = tops.flatMap((t) => { const had = opt.hold?.get(t); return had ? [had[right ? 1 : 0] * f.px - at.get(t)!.x * k] : []; }).sort((a, b) => a - b);
  const x0 = near(moved.length ? moved[Math.floor(moved.length / 2)]! : -wide / 2);
  const put = ([b, d]: Spot): Spot => { const [x, y] = [(x0 + b * k) / f.px, (d * k - D / 2) / f.px]; return right ? [y, x] : [x, y]; };
  const spots = new Map([...at].map(([id, p]) => [id, put([p.x, p.y])]));
  const out = new Map([...ways].map(([id, way]) => [id, way.map(put)]));
  const size = (id: string) => (c.w * at.get(id)!.s * k) / f.px;
  // Where somebody put a thing it is, with all that hangs on it.
  if (opt.pins?.size) for (const i of items) {
    const p = opt.pins.get(i.id);
    const by = i.by !== undefined ? spots.get(i.by) : undefined;
    const to = p && spotOf(p, f, by && 'by' in p && p.by === i.by ? { x: by[0], y: by[1], w: size(i.by!) } : undefined);
    if (!to) continue;
    const was = spots.get(i.id)!;
    const [dx, dy] = [to[0] - was[0], to[1] - was[1]];
    out.delete(i.id);
    const go = (id: string): void => {
      const s = spots.get(id)!;
      spots.set(id, [s[0] + dx, s[1] + dy]);
      for (const c of kids.get(id) ?? []) { const way = out.get(c); if (way) out.set(c, way.map(([x, y]): Spot => [x + dx, y + dy])); go(c); }
    };
    go(i.id);
    // Put near an edge, what hangs on it would be outside of the level: that part comes in as far as it can.
    const hang: string[] = [];
    const all = (id: string): void => { for (const c of kids.get(id) ?? []) hang.push(c), all(c); };
    all(i.id);
    if (!hang.length) continue;
    const ends = (n: 0 | 1, half: (id: string) => number) => [Math.min(...hang.map((h) => spots.get(h)![n] - half(h))), Math.max(...hang.map((h) => spots.get(h)![n] + half(h)))] as const;
    const back = ([from, to]: readonly [number, number], whole: number) => (from < -whole / 2 ? -whole / 2 - from : to > whole / 2 ? Math.max(whole / 2 - to, -whole / 2 - from) : 0);
    const [bx, by_] = [back(ends(0, (h) => size(h) / 2), f.w), back(ends(1, (h) => (size(h) * c.h) / c.w / 2), f.h)];
    if (Math.abs(bx) + Math.abs(by_) < 1e-9) continue;
    for (const h of hang) { const s = spots.get(h)!; spots.set(h, [s[0] + bx, s[1] + by_]); const way = out.get(h); if (way) out.set(h, way.map(([x, y]): Spot => [x + bx, y + by_])); }
    for (const k of kids.get(i.id) ?? []) out.delete(k);
  }
  return { links: items.map((i) => { const [p, s] = [spots.get(i.id)!, at.get(i.id)!.s * k]; return { child: i.id, x: p[0], y: p[1], d: size(i.id), r: c.h / c.w, ...(s > 0.999 ? {} : { scale: s }) }; }), ways: out, right };
}
