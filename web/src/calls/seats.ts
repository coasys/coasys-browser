/**
 * Where the people of a call stand on a map: beside the thing each of them looks at, never over its words, several of them
 * together, and at the edge of the window when that thing is not in it. Numbers only: nothing here knows a person or a page.
 */
export type Box = readonly [left: number, top: number, right: number, bottom: number];
/** `heavy`: how much it matters that nothing stands on it. */
export interface Solid { box: Box; heavy: number }
export type Near = 'dot' | 'face' | 'window';
export type Size = readonly [w: number, h: number];
/** On which side of a thing, and how far out. */
export interface Seat { side: number; ring: number; /** How much of them lies on something, by how much that matters. */ on?: number }

const SIZES: Record<'wide' | 'phone', Record<Near, Size>> = {
  wide: { dot: [16, 16], face: [42, 42], window: [148, 83] },
  phone: { dot: [14, 14], face: [34, 34], window: [104, 59] },
};
const OWN: Record<'wide' | 'phone', Record<Near, Size>> = {
  wide: { dot: [12, 12], face: [28, 28], window: [92, 52] },
  phone: { dot: [11, 11], face: [26, 26], window: [72, 41] },
};
export const sizeOf = (near: Near, phone = false, own = false): Size => (own ? OWN : SIZES)[phone ? 'phone' : 'wide'][near];

/** How a person is shown at a thing of this radius on the screen. One that has just become larger does not become smaller at once. */
const [FACE, WINDOW] = [9, 30];
export function nearOf(r: number, was?: Near): Near {
  const at = (limit: number, over: boolean) => r >= limit * (over ? 0.86 : 1);
  return at(WINDOW, was === 'window') ? 'window' : at(FACE, was === 'face' || was === 'window') ? 'face' : 'dot';
}

/** Several together: at most three in a row, or five where they are dots. The middle of each, from the middle of all of them. */
export function together(sizes: Size[], gap = 6): { size: Size; at: [number, number][] } {
  const most = sizes.every(([w]) => w < 20) ? 5 : 3;
  const cols = sizes.length <= most ? sizes.length : Math.min(most, Math.ceil(sizes.length / Math.ceil(sizes.length / most)));
  const rows: Size[][] = [];
  for (let i = 0; i < sizes.length; i += Math.max(1, cols)) rows.push(sizes.slice(i, i + cols));
  const wide = rows.map((r) => r.reduce((n, [w]) => n + w, 0) + (r.length - 1) * gap);
  const high = rows.map((r) => Math.max(...r.map(([, h]) => h)));
  const [w, h] = [Math.max(0, ...wide), high.reduce((a, b) => a + b, 0) + Math.max(0, rows.length - 1) * gap];
  const at: [number, number][] = [];
  let y = -h / 2;
  rows.forEach((r, k) => {
    let x = -wide[k]! / 2;
    for (const [ow, oh] of r) at.push([x + ow / 2, y + high[k]! - oh / 2]), (x += ow + gap);
    y += high[k]! + gap;
  });
  return { size: [w, h], at };
}

/** Below first: there the edge of a place is empty more often than not. */
const SIDES: readonly [number, number][] = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0.5, 1], [-0.5, 1], [1, 0.5], [-1, 0.5], [1, -0.5], [-1, -0.5], [0.5, -1], [-0.5, -1]];
const RINGS = 5;
const GAP = 8;
const over = (a: Box, b: Box): number => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
export const boxAt = (x: number, y: number, [w, h]: Size): Box => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
const clamp = (v: number, a: number, b: number): number => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));

/** One is in the thing, or right in front of it: then there is no beside, and they stand inside at its edge. */
const around = (body: Box, free: Box): boolean => body[2] - body[0] > (free[2] - free[0]) * 0.72 || body[3] - body[1] > (free[3] - free[1]) * 0.86;

export function middleOf(body: Box, seat: Seat, size: Size, free: Box): [number, number] {
  const [ux, uy] = SIDES[seat.side]!;
  const [w, h] = size;
  if (around(body, free)) {
    // From its edge inwards.
    const [l, t, r, b] = [Math.max(body[0], free[0]), Math.max(body[1], free[1]), Math.min(body[2], free[2]), Math.min(body[3], free[3])];
    const [x, y] = [(l + r) / 2 + ux * ((r - l) / 2 - w / 2 - GAP), (t + b) / 2 + uy * ((b - t) / 2 - h / 2 - GAP)];
    return [x - ux * seat.ring * w * 0.55, y - uy * seat.ring * h * 0.7];
  }
  const far = GAP + seat.ring * Math.min(70, Math.max(24, (w + h) * 0.28));
  return [(body[0] + body[2]) / 2 + ux * ((body[2] - body[0]) / 2 + w / 2 + far), (body[1] + body[3]) / 2 + uy * ((body[3] - body[1]) / 2 + h / 2 + far)];
}
/** The same, kept inside of the window. */
export function standAt(body: Box, seat: Seat, size: Size, free: Box): [number, number] {
  const [x, y] = middleOf(body, seat, size, free);
  return [clamp(x, free[0] + size[0] / 2, free[2] - size[0] / 2), clamp(y, free[1] + size[1] / 2, free[3] - size[1] / 2)];
}
/** The best place beside a thing. Where they stood stays, unless another one is clearly better. */
export function seatFor(body: Box, size: Size, solids: Solid[], free: Box, was?: Seat): Seat {
  const inside = around(body, free);
  const near = solids.filter((s) => s.heavy > 0);
  let best: Seat = was ?? { side: 0, ring: 0 };
  let least = Infinity;
  for (let ring = 0; ring < RINGS; ring++) for (let side = 0; side < SIDES.length; side++) {
    const [x, y] = standAt(body, { side, ring }, size, free);
    const box = boxAt(x, y, size);
    const area = size[0] * size[1];
    const far = ring * 0.3 + side * 0.015 - (was?.side === side && was.ring === ring ? 0.2 : 0);
    let on = 0;
    if (!inside) on += (over(box, body) / area) * 6;
    // Words are spoilt by any of it lying on them, so a little is much: enough that where they stood does not count.
    for (const s of near) { const o = over(box, s.box) / area; on += o * s.heavy + (o > 0 && s.heavy >= 3 ? 1 : 0); }
    if (far + on < least) [least, best] = [far + on, { side, ring, on }];
  }
  return best;
}

/** Where that too is nowhere: a spot on none of `firm` that hides the least of `words`, and of those the nearest. */
export function leastAt(free: Box, body: Box, size: Size, firm: Box[], words: Box[], most: number): [number, number] | undefined {
  const [w, h] = size;
  const [bx, by] = [(body[0] + body[2]) / 2, (body[1] + body[3]) / 2];
  let [found, least]: [[number, number] | undefined, number] = [undefined, Infinity];
  for (let y = free[1] + h / 2; y <= free[3] - h / 2; y += 8) for (let x = free[0] + w / 2; x <= free[2] - w / 2; x += 8) {
    const box = boxAt(x, y, size);
    const d = Math.hypot(x - bx, y - by);
    if (d > most || firm.some((t) => over(box, t) > 0)) continue;
    const cost = words.reduce((n, t) => n + over(box, t), 0) * 4 + d;
    if (cost < least) [found, least] = [[x, y], cost];
  }
  return found;
}

/** Where no seat beside a thing is free: the spot nearest to it that lies on none of `taken`, when there is one not farther than `most`. */
export function clearAt(free: Box, body: Box, size: Size, taken: Box[], most: number): [number, number] | undefined {
  const [w, h] = size;
  const [bx, by] = [(body[0] + body[2]) / 2, (body[1] + body[3]) / 2];
  let [found, least]: [[number, number] | undefined, number] = [undefined, most];
  for (let y = free[1] + h / 2; y <= free[3] - h / 2; y += 8) for (let x = free[0] + w / 2; x <= free[2] - w / 2; x += 8) {
    const d = Math.hypot(x - bx, y - by);
    if (d < least && !taken.some((t) => over(boxAt(x, y, size), t) > 0)) [found, least] = [[x, y], d];
  }
  return found;
}

/**
 * Placed one after another, one may take the spot beside the thing of the next, which then stands far off with its line across. Two
 * change places where the longer of their two ways gets clearly shorter and nothing more lies on anything. `at` is changed.
 */
export function untangle(all: { at: [number, number]; size: Size; to: readonly [number, number] }[], free: Box, firm: Box[]): void {
  const way = (p: readonly [number, number], to: readonly [number, number]): number => Math.hypot(p[0] - to[0], p[1] - to[1]);
  const hidden = (box: Box, others: Box[]): number => others.reduce((n, t) => n + over(box, t), 0);
  for (let turn = 0; turn < all.length; turn++) for (const a of all) for (const b of all) {
    if (a === b) continue;
    const rest = [...firm, ...all.filter((o) => o !== a && o !== b).map((o) => boxAt(...o.at, o.size))];
    const into = (size: Size, at: [number, number]): [number, number] => [clamp(at[0], free[0] + size[0] / 2, free[2] - size[0] / 2), clamp(at[1], free[1] + size[1] / 2, free[3] - size[1] / 2)];
    const [na, nb] = [into(a.size, b.at), into(b.size, a.at)];
    if (Math.max(way(na, a.to), way(nb, b.to)) > Math.max(way(a.at, a.to), way(b.at, b.to)) - 30) continue;
    const [x, y] = [boxAt(...na, a.size), boxAt(...nb, b.size)];
    if (over(x, y) > 0 || hidden(x, rest) + hidden(y, rest) > hidden(boxAt(...a.at, a.size), rest) + hidden(boxAt(...b.at, b.size), rest)) continue;
    [a.at, b.at] = [na, nb];
  }
}

/** From the middle of the window towards something outside of it, as far as the edge. `to`: a point, or an angle. */
export function edgeAt(free: Box, to: { x: number; y: number } | number, size: Size): { x: number; y: number; angle: number } {
  const [cx, cy] = [(free[0] + free[2]) / 2, (free[1] + free[3]) / 2];
  const angle = typeof to === 'number' ? to : Math.atan2(to.y - cy, to.x - cx);
  const [hw, hh] = [Math.max(1, (free[2] - free[0]) / 2 - size[0] / 2), Math.max(1, (free[3] - free[1]) / 2 - size[1] / 2)];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const k = Math.min(Math.abs(c) < 1e-6 ? Infinity : hw / Math.abs(c), Math.abs(s) < 1e-6 ? Infinity : hh / Math.abs(s));
  return { x: cx + c * k, y: cy + s * k, angle };
}
/** Along the edge until it is free: to one side, then to the other. `rather`: what nothing should stand on either, when there is room not far from there. */
export function freeAt(free: Box, at: { x: number; y: number }, size: Size, taken: Box[], rather: Box[] = []): { x: number; y: number } {
  return (rather.length ? along(free, at, size, [...taken, ...rather], 40) : undefined) ?? along(free, at, size, taken, 60) ?? at;
}
function along(free: Box, at: { x: number; y: number }, size: Size, taken: Box[], steps: number): { x: number; y: number } | undefined {
  const [w, h] = size;
  const upright = Math.min(Math.abs(at.x - w / 2 - free[0]), Math.abs(free[2] - at.x - w / 2)) < Math.min(Math.abs(at.y - h / 2 - free[1]), Math.abs(free[3] - at.y - h / 2));
  for (let k = 0; k < steps; k++) {
    const by = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 14;
    const [x, y] = [clamp(at.x + (upright ? 0 : by), free[0] + w / 2, free[2] - w / 2), clamp(at.y + (upright ? by : 0), free[1] + h / 2, free[3] - h / 2)];
    if (!taken.some((t) => over(boxAt(x, y, [w + 8, h + 8]), t) > 0)) return { x, y };
  }
  return undefined;
}
