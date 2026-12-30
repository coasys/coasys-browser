/**
 * The home as a landscape ("Shore"): where each place stands on it, and what moves when. One line crosses it. Below the
 * line is my own ground, beyond it are the places I share. How far a place is from me is how big it is, and that is set
 * by hand. All of it is numbers here; `home.ts` draws it.
 *
 * A place is kept as `u`, how far to the right (0 to 1), and `t`, how far from the line: 0 at the line, 1 at the
 * horizon, and below 0 on my ground down to -1 at the lower edge of the window. So it holds when the window changes.
 *
 * Nothing moves but what a person moves. Where one is dropped onto another it is the dropped one that goes to the next
 * free spot; the first time a place is seen it gets one, and that is kept.
 */
export type Side = 'mine' | 'out';
export interface Spot { u: number; t: number }
/** What is known of a place to give it room: which side it is on, and whether a word about its state is under it. */
export interface Stay { id: string; side: Side; state?: boolean; /** It is there to be looked at: far away at first. */ far?: boolean }
export interface Window { w: number; h: number }
/** What a place takes: its middle, its diameter, and its box with what is written under it. */
export interface Box { x: number; y: number; d: number; tier: Tier; w: number; left: number; right: number; top: number; bottom: number }
export type Tier = 'near' | 'mid' | 'far';
interface Rect { left: number; right: number; top: number; bottom: number }

/** The shape of the land in a window. In px of the scene: from the left edge, and from the top of all of it. */
export interface Shore {
  /** How wide it is, how high all of it is and how much of that the window shows. */
  w: number; h: number; view: number; phone: boolean;
  /** How big what is written and pressed is: more than 1 on a big screen. */
  f: number;
  /** The biggest place, the horizon, the line at the edges, how much higher it is in the middle, how high my ground is. */
  d0: number; horizon: number; line: number; bow: number; ground: number;
}

const PHONE = 700;
/** I stand in the middle of the line. So far to each side of me nothing else stands in the first row, and so far below the line is what is written under me. */
const GAP = 178;
const WORDS = 74;
/** The rows on my ground. The first is beside me, at the left and at the right, clear of the words at one end of the line and the button at the other. The others are as wide as they can be. On a phone I have the middle, and all of them are below me. */
function rowsOn(w: number, phone: boolean, mine: number, d0: number, f: number): { first: number[]; wide: number; one: number; rows: number; lower: number } {
  if (phone) { const wide = mine <= 4 ? 2 : 3; return { first: [], wide, one: w / wide, rows: Math.ceil(mine / wide), lower: 0 }; }
  const one = Math.max(140 * f, d0 * 1.22) + 6;
  const [low, high, mid] = [24 + 114 * f + one / 2, w - 214 * f - one / 2, w / 2];
  const at = (far: number, way: number): number[] => Array.from({ length: Math.max(0, Math.floor(far / one) + 1) }, (_, i) => mid + way * (GAP * f + one / 2 + i * one));
  const first = [...at(mid - GAP * f - one / 2 - low, -1), ...at(high - mid - GAP * f - one / 2, 1)].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid)).slice(0, mine).sort((a, b) => a - b);
  const wide = Math.max(1, Math.floor((w - 20) / one));
  return { first, wide, one, rows: (first.length ? 1 : 0) + Math.ceil((mine - first.length) / wide), lower: first.length ? 0 : WORDS * f };
}
/** How far below the line the first of these rows is, and how far the next one is below that. */
const firstRow = (d0: number, phone: boolean): number => (phone ? 126 : 14 + d0 * 0.54);
const nextRow = (d0: number, phone: boolean, f: number): number => (phone ? 158 : 1.12 * d0 + 96 * f);

/** `mine` and `out`: how many there are. With more of them the land goes on, and one scrolls: nothing gets smaller. */
export function shoreOf(v: Window, mine: number, out: number): Shore {
  // Before the land goes on beyond the window everything is a little smaller, if that is enough.
  if (v.w >= PHONE) for (const less of [1, 0.95, 0.9, 0.86]) { const s = shape(v, mine, out, less); if (s.h - s.view < 1) return s; }
  return shape(v, mine, out, 1);
}
function shape(v: Window, mine: number, out: number, less: number): Shore {
  const phone = v.w < PHONE;
  const k = phone ? 1 : Math.min(v.w / 1440, v.h / 840) ** 0.8;
  const d0 = phone ? 84 : Math.max(76, 118 * k * less);
  const f = phone ? 1 : Math.min(1.3, Math.max(1, Math.sqrt(k)));
  const on = rowsOn(v.w, phone, mine, d0, f);
  const rows = Math.max(phone && v.h >= 600 ? 2 : 1, on.rows);
  const need = firstRow(d0, phone) + on.lower + (rows - 1) * nextRow(d0, phone, f) + d0 * 0.54 + (phone ? 55 : 86 * f) + 44 * f + (phone ? 7 : v.h * 0.024);
  const ground = Math.max(v.h * (phone ? 0.44 : 0.34), need);
  const at = (beyond: number): Shore => ({ w: v.w, h: ground + beyond, view: v.h, phone, f, d0, horizon: phone ? 44 : Math.max(44, v.h * 0.057), line: beyond, bow: phone ? 7 : v.h * 0.024, ground });
  let beyond = Math.max(160, v.h - ground);
  for (let i = 0; i < 80 && rowsOf(at(beyond), out + 3).length < out + (phone ? 3 : 0); i++) beyond += v.h * 0.25;
  return at(beyond);
}

/** The line at a place from the left: a little higher in the middle. */
export const lineAt = (s: Shore, x: number): number => s.line - s.bow * (1 - ((x - s.w / 2) / (s.w / 2)) ** 2);
export const sizeAt = (s: Shore, t: number): number => Math.max(s.phone ? 38 : 40, s.d0 * (t >= 0 ? 1 - 0.68 * Math.min(1, t) ** 0.85 : 1 + 0.08 * Math.min(1, -t)));
export const sideOf = (t: number): Side => (t < 0 ? 'mine' : 'out');
export function xy(s: Shore, { u, t }: Spot): [number, number] {
  const x = s.w / 2 + (u - 0.5) * s.w * (t > 0 ? 1 - 0.07 * t : 1);
  const line = lineAt(s, x);
  return [x, t >= 0 ? line - t * (line - s.horizon) : line - t * (s.h - line)];
}
export function spotAt(s: Shore, x: number, y: number): Spot {
  const line = lineAt(s, x);
  const t = y < line ? Math.min(1, (line - y) / (line - s.horizon)) : -Math.min(1, Math.max(1e-6, (y - line) / (s.h - line)));
  return { u: 0.5 + (x - s.w / 2) / (s.w * (t > 0 ? 1 - 0.07 * t : 1)), t };
}
/**
 * What stands on the ground below a shared place, in parts of its diameter (`how/ring.ts`): how wide the ring is to each side, how big a face is, how
 * much all of it takes below the place, and how far the place rises over it when somebody looks at it. On my own ground there is none.
 */
export const GROUND = { rx: 0.76, face: 0.2, takes: 0.38, rise: 0.4 };
/** Whether nothing may move: then a place does not rise, its ring stands open below it, and there is room for that. */
export const rings = { still: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches };
const tierOf = (s: Shore, d: number): Tier => (d >= s.d0 * 0.72 ? 'near' : d >= s.d0 * 0.5 ? 'mid' : 'far');

/** What it takes there, with its name and what else is written under it at that distance. */
export function boxOf(s: Shore, spot: Spot, state = false): Box {
  const [x, y] = xy(s, spot);
  const d = sizeAt(s, spot.t);
  const tier = tierOf(s, d);
  const w = tier === 'near' ? Math.max(s.phone ? 112 : 140 * s.f, d * (spot.t < 0 ? 1.18 : 1.45)) : tier === 'mid' ? Math.max(s.phone ? 90 : 108 * s.f, d * 1.6) : s.phone ? 88 : 122 * s.f;
  const ring = spot.t >= 0;
  // Below a ring the sentence is one line: who is there says some of it.
  const under = (ring ? d * (GROUND.takes + (rings.still ? GROUND.rise : 0)) : 0) + (tier === 'near' ? (s.phone ? 44 : ring ? 56 : 72) : tier === 'mid' ? 40 : state ? 36 : 20) * s.f + (tier === 'far' ? 4 : 7);
  const wide = Math.max(w, ring ? d * (2 * GROUND.rx + GROUND.face) : d);
  return { x, y, d, tier, w, left: x - wide / 2, right: x + wide / 2, top: y - d / 2 - 4, bottom: y + d / 2 + under };
}
const hit = (a: Rect, b: Rect): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
/** How much of the one is under the other, in px on the smaller side: 0 when they do not touch. */
export const overlap = (a: Rect, b: Rect): number => (hit(a, b) ? Math.min(a.right - b.left, b.right - a.left, a.bottom - b.top, b.bottom - a.top) : 0);

/** Where I stand on the line, and the device I am connected to beside me: the middle, and how big. */
export function meOn(s: Shore): Record<'me' | 'device', { x: number; y: number; d: number }> {
  const mid = s.w / 2;
  const y = lineAt(s, mid);
  if (s.phone) return { me: { x: mid, y, d: 62 }, device: { x: mid + 28, y: y + 20, d: 30 } };
  return { me: { x: mid, y, d: Math.min(104, Math.max(56, s.d0 * 0.66)) }, device: { x: mid + 108 * s.f, y: lineAt(s, mid + 108 * s.f), d: 42 * s.f } };
}

/** What stands in the land and is no place: the two words at the left end of the line, the buttons at its right end, me with my device, and what is said at the lower edge. */
export function fixed(s: Shore): Record<'out' | 'mine' | 'make' | 'join' | 'node' | 'door' | 'me' | 'device', Rect> {
  const [l, r] = [lineAt(s, 24), lineAt(s, s.w - 24)];
  const right = s.w - (s.phone ? 10 : 20);
  const { me, device } = meOn(s);
  const around = (at: { x: number; y: number; d: number }, half: number, below: number): Rect => ({ left: at.x - half, right: at.x + half, top: at.y - at.d / 2 - 6, bottom: at.y + below });
  return {
    me: around(me, s.phone ? 40 : 62 * s.f, me.d / 2 + 26 * s.f),
    device: s.phone ? { left: me.x - 92, right: me.x + 92, top: me.y, bottom: me.y + WORDS } : around(device, 64 * s.f, 62 * s.f),
    out: { left: 16, right: 24 + 170 * s.f, top: l - 34, bottom: l - 6 },
    mine: { left: 16, right: 24 + 110 * s.f, top: l + 6, bottom: l + 32 },
    join: { left: right - (s.phone ? 190 : 376 * s.f), right, top: r - 14 - 38 * s.f, bottom: r - 4 },
    make: { left: right - (s.phone ? 128 : 326 * s.f), right, top: r + 8, bottom: r + 16 + 38 * s.f },
    node: { left: 8, right: s.phone ? 250 : 20 + 330 * s.f, top: s.h - 14 - 34 * s.f, bottom: s.h },
    // The way to connect, at the lower right end. On a phone the node has it.
    door: s.phone ? { left: 0, right: 0, top: 0, bottom: 0 } : { left: s.w - 290, right: s.w, top: s.h - 62, bottom: s.h },
  };
}

/** Whether a place fits there: on its side of the line with all that belongs to it, in the window, and clear of what is fixed. */
function rests(s: Shore, b: Box, side: Side, still: Rect[]): boolean {
  if (b.left < 6 || b.right > s.w - 6) return false;
  const line = Math.max(lineAt(s, b.left), lineAt(s, b.right));
  if (side === 'out' ? b.bottom > Math.min(lineAt(s, b.left), lineAt(s, b.right)) - 4 || b.top < 2 : b.top < line + 6 || b.bottom > s.h - 2) return false;
  return !still.some((r) => hit(b, r));
}

/** The rows a first look gives to so many places beyond the line: from the front to the back, each as wide as it can be. */
function rowsOf(s: Shore, n: number): Spot[] {
  const out: Spot[] = [];
  const row = (t: number, many: number, from: number, to: number) => { for (let i = 0; i < many && out.length < n; i++) out.push({ u: many === 1 ? (from + to) / 2 : from + ((to - from) * i) / (many - 1), t }); };
  if (n <= 2 && !s.phone) return row(0.47, 1, 0.33, 0.33), row(0.68, 1, 0.6, 0.6), out;
  if (n <= 7 && !s.phone) return row(0.33, 2, 0.36, 0.6), row(0.58, 3, 0.2, 0.78), row(0.79, 2, 0.34, 0.64), out;
  // From the line up, as close as what is written under each allows.
  let floor = s.line - s.bow - 6;
  for (let first = true; out.length < n; first = false) {
    let t = 0.5;
    // The lowest it can stand with its lower edge at the floor.
    for (let i = 0, lo = 0.001, hi = 1; i < 24; i++) { t = (lo + hi) / 2; if (boxOf(s, { u: 0.5, t }, true).bottom > floor) lo = t; else hi = t; }
    const b = boxOf(s, { u: 0.5, t }, true);
    if (t > 0.995 || b.top < 4) break;
    // The front row keeps clear of the buttons.
    const [l, r] = first && !s.phone ? [0.17 * s.w, s.w - 380 * s.f] : [14, s.w - 14];
    const wide = s.w * (1 - 0.07 * t);
    const many = Math.max(1, Math.floor((r - l) / (b.right - b.left + (s.phone ? 2 : 10))));
    const half = (b.right - b.left) / 2;
    const u = (x: number) => 0.5 + (x - s.w / 2) / wide;
    row(t, many, many === 1 ? u((l + r) / 2) : u(l + half), many === 1 ? u((l + r) / 2) : u(r - half));
    floor = b.top - 4 - s.bow * 0.2;
  }
  return out;
}
function groundRows(s: Shore, n: number): Spot[] {
  const { first, wide, one, lower } = rowsOn(s.w, s.phone, n, s.d0, s.f);
  const at = (x: number, k: number): Spot => spotAt(s, x, lineAt(s, x) + firstRow(s.d0, s.phone) + lower + k * nextRow(s.d0, s.phone, s.f));
  if (s.phone) {
    const [from, to] = wide === 2 ? [0.27, 0.73] : [0.18, 0.82];
    return Array.from({ length: n }, (_, i) => at(s.w * (from + ((to - from) * (i % wide)) / Math.max(1, wide - 1)), Math.floor(i / wide)));
  }
  const rest = n - first.length;
  const rows = Math.ceil(rest / wide);
  return [...first.map((x) => at(x, 0)), ...Array.from({ length: rest }, (_, i) => {
    const k = Math.floor(i / wide);
    const many = k === rows - 1 ? rest - k * wide : wide;
    return at(s.w / 2 + ((i % wide) - (many - 1) / 2) * one, k + (first.length ? 1 : 0));
  })];
}

/**
 * The free spot that is next to a wish, on one side. A little to the side is better than nearer or farther: how far it is
 * was chosen. Without a free one it stays where it was let go: then the nearer one is on top.
 */
export function free(s: Shore, wish: Spot, side: Side, others: Box[], state = false): Spot {
  const still = Object.values(fixed(s));
  const good = (c: Spot): boolean => { const b = boxOf(s, c, state); return rests(s, b, side, still) && !others.some((o) => overlap(b, o) > 1); };
  const start = rest(s, wish, side, state);
  if (good(start)) return start;
  const [x0, y0] = xy(s, start);
  const [sx, sy] = [10, 7];
  let best: Spot | undefined;
  let cost = Infinity;
  const reach = Math.ceil(s.w / sx);
  const deep = Math.ceil((side === 'mine' ? s.ground : s.line) / sy);
  for (let j = 0; j <= deep; j++) {
    if (j * sy * 1.8 >= cost) break;
    for (const y of j ? [y0 - j * sy, y0 + j * sy] : [y0]) for (let i = 0; i <= reach; i++) {
      const c = i * sx + j * sy * 1.8;
      if (c >= cost) break;
      for (const x of i ? [x0 - i * sx, x0 + i * sx] : [x0]) {
        if (x < 0 || x > s.w || y < 0 || y > s.h) continue;
        const spot = spotAt(s, x, y);
        if (sideOf(spot.t) === side && c < cost && good(spot)) [best, cost] = [spot, c];
      }
    }
  }
  return best ?? start;
}
/** As near to a wish as it can stand on that side, with all that is written under it. It never stands on the line. */
export function rest(s: Shore, wish: Spot, side: Side, state = false): Spot {
  let [x, y] = xy(s, wish);
  if (sideOf(wish.t) !== side) y = lineAt(s, x) + (side === 'mine' ? 1 : -1);
  let spot = spotAt(s, x, y);
  for (let i = 0; i < 12; i++) {
    const b = boxOf(s, spot, state);
    const [half, low] = [Math.min(s.w / 2, b.x - b.left), b.bottom - b.y];
    x = Math.max(6 + half, Math.min(s.w - 6 - half, x));
    const [a, c] = [lineAt(s, x - half), lineAt(s, x + half)];
    y = side === 'out' ? Math.max(b.d / 2 + 7, Math.min(Math.min(a, c) - 5 - low, y)) : Math.min(s.h - 3 - low, Math.max(Math.max(a, c) + 11 + b.d / 2, y));
    spot = spotAt(s, x, y);
  }
  return spot;
}
/** The line has a lip: a place stops at it, and is over it only when the pointer clearly is. */
export function held(s: Shore, side: Side, x: number, y: number, pointer: number, state = false): { spot: Spot; over: boolean } {
  const line = lineAt(s, x);
  const over = side === 'mine' ? pointer < line - 10 : pointer > line + 10;
  const to: Side = over ? (side === 'mine' ? 'out' : 'mine') : side;
  return { spot: rest(s, spotAt(s, x, y), to, state), over };
}

const NEARER = 0.13;
/** One step nearer or farther on the same side, or nothing when it is at the end already. */
export function step(s: Shore, from: Spot, side: Side, way: -1 | 1, others: Box[], state = false): Spot | undefined {
  const [x, y] = xy(s, from);
  const by = (side === 'out' ? (s.line - s.horizon) * NEARER : s.ground * 0.16) * -way;
  for (let i = 1; i <= 6; i++) {
    const want = rest(s, spotAt(s, x, side === 'out' ? Math.min(lineAt(s, x) - 1, y + by * i) : Math.max(lineAt(s, x) + 1, y + by * i)), side, state);
    const to = free(s, want, side, others, state);
    if ((to.t - from.t) * way > 0.012) return to;
  }
  return undefined;
}

/** Spots for places that have none, given once: mine in rows on my ground, the others from the line to the back. */
export function settle(s: Shore, stays: Stay[], had: Map<string, Spot>): Map<string, Spot> {
  const out = new Map(had);
  const boxes = stays.filter((p) => had.has(p.id)).map((p) => boxOf(s, had.get(p.id)!, p.state));
  const fresh = stays.filter((p) => !had.has(p.id));
  const put = (p: Stay, wish: Spot) => { const spot = free(s, wish, p.side, boxes, p.state); out.set(p.id, spot); boxes.push(boxOf(s, spot, p.state)); };
  for (const side of ['mine', 'out'] as Side[]) {
    const all = stays.filter((p) => p.side === side && !p.far);
    const now = fresh.filter((p) => p.side === side && !p.far);
    // All of them are new: rows. One more later goes to the free spot at the front.
    const first = now.length === all.length;
    const rows = !first ? [] : side === 'mine' ? groundRows(s, now.length) : rowsOf(s, now.length + (stays.some((p) => p.far) && now.length > 7 ? 1 : 0));
    now.forEach((p, i) => put(p, rows[i] ?? (side === 'mine' ? { u: 0.15, t: -0.36 } : { u: 0.45, t: first ? 0.9 : 0.3 })));
  }
  for (const p of fresh.filter((x) => x.far)) put(p, { u: 0.88, t: 0.86 });
  return out;
}

/** Where a place stands in one window, and the spot somebody chose that it was made from. */
export interface Fitted { spot: Spot; of: Spot }
/** So much one may lie under another before it is put aside: a word under a place comes and goes. */
const CLOSE = 14;
/**
 * The spots somebody chose, in a window they were not chosen in: who fits stands exactly there, and who would lie on another or be
 * out of it goes to the next free spot. Nothing of it is a choice, so in the first window all is as it was. `was`: how this
 * window had them, which stays until another spot is chosen.
 */
export function fit(s: Shore, stays: Stay[], chosen: Map<string, Spot>, was: Map<string, Fitted>): Map<string, Fitted> {
  const out = new Map<string, Fitted>();
  const boxes: Box[] = [];
  const put = (p: Stay, spot: Spot): void => { out.set(p.id, { spot, of: chosen.get(p.id)! }); boxes.push(boxOf(s, spot, p.state)); };
  const mine = stays.filter((p) => chosen.has(p.id));
  const known = (p: Stay): Fitted | undefined => { const f = was.get(p.id); const c = chosen.get(p.id)!; return f && f.of.u === c.u && f.of.t === c.t ? f : undefined; };
  for (const p of mine) if (known(p)) put(p, known(p)!.spot);
  const still = Object.values(fixed(s));
  const late: Stay[] = [];
  for (const p of mine) {
    if (known(p)) continue;
    const c = chosen.get(p.id)!;
    const b = boxOf(s, c);
    const less = { ...b, left: b.left + 6, right: b.right - 6, top: b.top + 4, bottom: b.bottom - CLOSE };
    if (rests(s, less, p.side, still) && !boxes.some((o) => overlap(b, o) > CLOSE)) put(p, c);
    else late.push(p);
  }
  for (const p of late) put(p, free(s, chosen.get(p.id)!, p.side, boxes, p.state));
  return out;
}
