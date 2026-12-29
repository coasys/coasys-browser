/**
 * Where something stands on a map that is no part of it yet: beside what it would hang on, at the nearest free spot. The map is laid out
 * without it, so nothing moves when it comes or goes. Numbers only, from the thing it hangs on: so it goes along wherever that is drawn.
 */
import type { Field } from './arrange';
import type { Chart } from './map';

/** From the middle of what it hangs on. `w` and `h` where the map is a tree of boxes. */
export interface Ghost { dx: number; dy: number; r: number; w?: number; h?: number; /** From here the line to it goes down and then across, as to the others of a list. */ from?: { dx: number; dy: number } }
const TAU = Math.PI * 2;
const middle = (of: number[]): number => [...of].sort((a, b) => a - b)[of.length >> 1]!;

/** From the left upper corner to the right lower one. */
export type Words = readonly [number, number, number, number];
/**
 * `ups`: what each of them hangs on, by its number; -1 is the place itself, in the middle. Those that come first have the better spots. `words`: where names stand on the map now,
 * which nothing should lie on when there is another spot.
 */
export function ghosts(m: Chart, ups: number[], f: Field, words: Words[] = []): Ghost[] {
  const done: { x: number; y: number; w: number; h: number }[] = [];
  return ups.map((up) => {
    const g = m.box && up >= 0 && m.box.w[up]! > 0 ? boxed(m, up, done) : round(m, up, f, done, words);
    const [x, y] = up < 0 ? [m.middle?.x ?? 0, m.middle?.y ?? 0] : [m.x[up]!, m.y[up]!];
    done.push({ x: x + g.dx, y: y + g.dy, w: g.w ?? g.r * 2, h: g.h ?? g.r * 2 });
    return g;
  });
}

function round(m: Chart, up: number, f: Field, done: { x: number; y: number; w: number; h: number }[], words: Words[]): Ghost {
  const [x, y, R] = up < 0 ? [m.middle?.x ?? 0, m.middle?.y ?? 0, m.middle?.r ?? 0.05] : [m.x[up]!, m.y[up]!, m.r[up]!];
  const kids = (up < 0 ? m.tops : m.kids[up]!).filter((k) => !m.slip?.[k]);
  const r = Math.max(R * 0.2, Math.min(R * 0.5, kids.length ? middle(kids.map((k) => m.r[k]!)) : R * 0.42));
  const base = Math.max(R + r * 1.7, kids.length ? middle(kids.map((k) => Math.hypot(m.x[k]! - x, m.y[k]! - y))) : 0);
  // Away from what the thing itself hangs on.
  const from = [x, y].map((a, i) => a - (m.middle ? [m.middle.x, m.middle.y][i]! : 0));
  const away = Math.hypot(from[0]!, from[1]!) > 1e-9 ? Math.atan2(from[1]!, from[0]!) : -Math.PI / 2;
  const far = base * 2 + r;
  const near = [...m.x.keys()].filter((i) => i !== up && Math.hypot(m.x[i]! - x, m.y[i]! - y) < far + m.r[i]! * 2.2);
  let [best, least] = [{ dx: 0, dy: -base, r } as Ghost, Infinity];
  for (const ring of [1, 1.25, 1.55, 1.9]) for (let k = 0; k < 40; k++) {
    const a = away + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (TAU / 40);
    const [dx, dy] = [Math.cos(a) * base * ring, Math.sin(a) * base * ring];
    const [px, py] = [x + dx, y + dy];
    let on = 0;
    // One with nothing on it is a card, wider than high.
    for (const i of near) on += Math.max(0, r * 1.25 + m.r[i]! * (m.below[i] ? 1.1 : 1.25) - Math.hypot((px - m.x[i]!) / (m.below[i] ? 1 : 1.5), py - m.y[i]!));
    for (const d of done) on += Math.max(0, r * 1.3 + d.w / 2 - Math.hypot(px - d.x, py - d.y));
    for (const w of words) on += 0.6 * Math.max(0, r * 1.15 - Math.hypot(Math.max(w[0] - px, 0, px - w[2]), Math.max(w[1] - py, 0, py - w[3])));
    const out = Math.max(0, Math.abs(px) + r - f.w / 2, Math.abs(py) + r - f.h / 2);
    const cost = (on + out) / r * 10 + (ring - 1) * 2 + k * 0.02;
    if (cost < least - 1e-9) (least = cost), (best = { dx, dy, r });
  }
  return best;
}

function boxed(m: Chart, up: number, done: { x: number; y: number; w: number; h: number }[]): Ghost {
  const { w: ws, h: hs } = m.box!;
  const kids = m.kids[up]!.filter((k) => ws[k]! > 0);
  const like = kids.length ? kids.reduce((a, b) => (ws[b]! < ws[a]! ? b : a)) : up;
  // With one line, however many the others have: so it fits where a list ends.
  const [w, h] = [ws[like]!, Math.min(hs[like]!, ws[like]! / 6)];
  const [x, y] = [m.x[up]!, m.y[up]!];
  const gap = h * 0.32;
  let [best, least] = [{ dx: 0, dy: hs[up]! / 2 + gap + h / 2, r: h / 2, w, h } as Ghost, Infinity];
  const taken = [...[...m.x.keys()].filter((i) => ws[i]! > 0).map((i) => ({ x: m.x[i]!, y: m.y[i]!, w: ws[i]!, h: hs[i]! })), ...done];
  const last = kids.length ? kids.reduce((a, b) => (m.y[b]! > m.y[a]! ? b : a)) : up;
  const list = m.box!.path[last]!;
  const left = [x - ws[up]! / 2 + gap, m.y[last]!];
  const under = kids.length && list.length === 6 ? [m.x[last]! + list[2]! - x, last === up ? hs[up]! / 2 : m.y[last]! - y] : [left[0]! - x, hs[up]! / 2];
  // At the end of the list, then right under it, then beside it.
  const spots = [...(kids.length ? [[m.x[last]! - ws[last]! / 2 + w / 2 - x, m.y[last]! + hs[last]! / 2 + gap + h / 2 - y]] : []), [(w - ws[up]!) / 2 + gap * 2.4, hs[up]! / 2 + gap + h / 2], [ws[up]! / 2 + gap * 2 + w / 2, 0]] as [number, number][];
  spots.forEach(([ox, oy], n) => {
    for (let col = 0; col < 7; col++) for (let row = 0; row < 12; row++) {
      const dx = ox + (col % 2 ? 1 : -1) * Math.ceil(col / 2) * (w / 2 + gap);
      const dy = oy + (row % 2 ? 1 : -1) * Math.ceil(row / 2) * (h + gap) * 0.5;
      let on = 0;
      for (const t of taken) on += Math.max(0, Math.min(x + dx + w / 2, t.x + t.w / 2) - Math.max(x + dx - w / 2, t.x - t.w / 2)) * Math.max(0, Math.min(y + dy + h / 2, t.y + t.h / 2) - Math.max(y + dy - h / 2, t.y - t.h / 2));
      const cost = (on / (w * h)) * 100 + (Math.abs(dx - ox) / w + Math.abs(dy - oy) / h) * 0.6 + n * 0.5;
      if (cost < least - 1e-9) (least = cost), (best = { dx, dy, r: h / 2, w, h, ...(n < spots.length - 1 && !col && !row ? { from: { dx: under[0]!, dy: under[1]! } } : {}) });
    }
  });
  return best;
}
