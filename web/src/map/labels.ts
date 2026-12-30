/**
 * The names on the map. The map holds one of these and asks it.
 * Where a name stood, and how wide its words were measured, live here.
 */
import type { Drawing } from '../workspace/levels';
import { cutWords, roomFor } from './who';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const soft = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** An orb of this radius has its words in it. */
const ORB = 42;
/** So small may the letters of a name become, so that no word of it is cut. */
const SMALLEST = 8.5;
/** In a circle they stay this large, and the name may be this wide. */
const [SMALL, WIDEST] = [11, 190];
/** Where no more than so many are in the window each has its name, as far as there is room. */
const ALL = 64;
/** So wide, in pixels, is a field of what is looked up by its place. */
const CELL = 56;

type Ink = { text: string; dim: string; ground: string; font: string };
type Screen = {
  ctx: CanvasRenderingContext2D;
  sx: Float64Array; sy: Float64Array; sr: Float64Array;
  ex: Float64Array; ey: Float64Array; er: Float64Array;
  al: Float32Array;
  w: number; h: number;
  covers: DOMRect[];
  /** Where the cards of the last picture are. */
  lies: [number, number, number, number][];
  /** The ways out, when they are on the page. */
  doors: DOMRect[];
  /** Where the words of a bent line stand. */
  lines: [number, number, number, number][];
  moving: boolean;
  boxed: boolean;
  isBox(m: Drawing, i: number): boolean;
  boxOf(m: Drawing, i: number): [number, number];
  faceAt(m: Drawing, i: number): [number, number, number] | undefined;
  hasCard(i: number): boolean;
  cardly(m: Drawing, i: number): number;
};

export class Labels {
  /** And which names stand on the canvas, and where, by the thing they are of. */
  readonly said = new Map<string, [number, number, number, number]>();
  /** Where words stand in the picture that was drawn last. */
  private boxes: [number, number, number, number][] = [];
  private wrapped = new Map<string, string[]>();
  private blocks = new Map<string, { lines: string[]; w: number }>();
  private wides = new Map<string, number>();
  /** What is looked up by its place: of each field the first in it, and of each of these the next one and which thing it is. */
  private first_ = new Int32Array(0);
  private next_ = new Int32Array(4096);
  private of_ = new Int32Array(4096);
  /** On which side of a thing its name stood last: it stays there as long as it can. */
  private side = new Map<string, number>();

  constructor(private need: {
    ink(): CanvasRenderingContext2D;
    /** The face the letters are drawn in. */
    font(): string;
  }) {}

  get named(): [number, number, number, number][] { return this.boxes; }
  /** The letters changed: a card's name is measured again. A wrapped line stays, for its key has the face in it. */
  forget(): void {
    this.blocks.clear();
    this.wides.clear();
  }
  halo(text: string, x: number, y: number, c: Ink): void {
    const ctx = this.need.ink();
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = c.ground;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }
  wrap(text: string, font: string, wide: number, most: number): string[] {
    const w = Math.max(40, Math.round(wide / 12) * 12);
    const key = `${font} ${w} ${most} ${text}`;
    let out = this.wrapped.get(key);
    if (out) return out;
    if (this.wrapped.size > 4000) this.wrapped.clear();
    this.need.ink().font = font;
    out = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (!line || this.need.ink().measureText(next).width <= w) line = next;
      else out.push(line), (line = word);
    }
    out.push(line);
    if (out.length > most) {
      out = out.slice(0, most);
      const last = out[most - 1]!;
      // Said that there is more. Where there is no room for that, the last whole word makes way.
      out[most - 1] = cutWords(`${last}…`, (z) => this.need.ink().measureText(z).width, w) || last;
    }
    this.wrapped.set(key, out);
    return out;
  }
  /** The same, with how wide it is: to measure is what takes the time. */
  private block(text: string, font: string, wide: number, most: number): { lines: string[]; w: number } {
    const key = `${font} ${Math.round(wide / 12)} ${most} ${text}`;
    let out = this.blocks.get(key);
    if (out) return out;
    if (this.blocks.size > 4000) this.blocks.clear();
    const lines = this.wrap(text, font, wide, most);
    this.need.ink().font = font;
    this.blocks.set(key, (out = { lines, w: Math.max(...lines.map((l) => this.need.ink().measureText(l).width)) }));
    return out;
  }
  /** What stands in an orb that is no piece of the page. */
  words(text: string, x: number, y: number, r: number, c: Ink, a: number): void {
    if (a < 0.02) return;
    const size = clamp(r * 0.2, 11, 20);
    const font = `700 ${size}px ${c.font}`;
    // A fourth line where the circle is high enough for it: rather the whole name than three lines of it.
    const lines = this.wrap(text, font, Math.max(74, r * 1.55), size * 4.8 <= r * 1.6 ? 4 : 3);
    const ctx = this.need.ink();
    ctx.globalAlpha = a;
    ctx.fillStyle = c.text;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, k) => this.halo(l, x, y + (k - (lines.length - 1) / 2) * size * 1.2, c));
  }
  /** How wide the longest word of a name is, for each pixel of its letters. Measured once: a card is made to fit again with every picture while one goes nearer. */
  private widest(name: string): number {
    let w = this.wides.get(name);
    if (w !== undefined) return w;
    if (this.wides.size > 4000) this.wides.clear();
    this.need.ink().font = `700 100px ${this.need.font()}`;
    this.wides.set(name, (w = (Math.max(0, ...name.split(/[\s-]+/).map((x) => this.need.ink().measureText(x).width)) * 1.04) / 100));
    return w;
  }
  /**
   * The name on a card or in a circle: where its longest word is wider than there is room, its letters are smaller. A circle has no
   * edge that cuts: there the name is wider than the circle before its letters are too small to read.
   */
  fit(e: HTMLElement, name: string, base: number, room: number, orb: boolean): void {
    const b = e.querySelector('b');
    if (!b) return;
    const widest = this.widest(name) * base;
    const size = Math.max(orb ? Math.min(base, SMALL) : SMALLEST, Math.min(base, (base * room) / (widest || 1)));
    const needs = (widest * size) / base;
    // What is wider still is no word to read: an address is one, and it is cut.
    const whole = needs <= (orb ? Math.max(room, WIDEST) : room + 0.5);
    b.style.fontSize = whole && size < base ? `${size.toFixed(1)}px` : '';
    b.style.overflowWrap = whole ? 'normal' : '';
    b.style.minWidth = whole && orb && needs > room ? `${Math.ceil(needs)}px` : '';
    e.toggleAttribute('data-wide', Boolean(b.style.minWidth));
  }
  /**
   * The names of those one is near enough to. Each looks for a place round its thing: beyond all that hangs on it, or right at it, first on
   * the side away from what it hangs on. None lies on another one, on a card, on another thing or under what lies over the canvas. The
   * great ones choose first: what something hangs on before what hangs on it. Where few are in the window all of them have theirs.
   */
  lay(m: Drawing, middle: { x: number; y: number } | undefined, c: Ink, into: number, ke: number, picture: Screen): void {
    const { ctx, sx, sy, sr, ex, ey, er, al } = picture;
    this.said.clear();
    // Not under what lies over the canvas, nor under a way out.
    const taken = [...picture.covers, ...picture.doors].map((q): [number, number, number, number] => [q.x, q.y, q.right, q.bottom]).concat(picture.lies, picture.lines);
    for (let i = 0; i < m.things.length; i++) { const f = picture.faceAt(m, i); if (f) taken.push([f[0] - f[2] / 2, f[1] - f[2] / 2, f[0] + f[2] / 2, f[1] + f[2] / 2]); }
    const [size, line] = [12, 14.5];
    const one = m.middle ? -1 : m.tops[0]!;
    const ring = m.middle ? m.tops : m.kids[one]!;
    // All that is in the window and has some size: a name keeps clear of it.
    const seen: number[] = [];
    for (let i = 0; i < m.things.length; i++) if (al[i]! > 0.3 && sr[i]! > 3.5 && !picture.isBox(m, i) && sx[i]! + sr[i]! > 0 && sx[i]! - sr[i]! < picture.w && sy[i]! + sr[i]! > 0 && sy[i]! - sr[i]! < picture.h) seen.push(i);
    // The boxes of the tree are drawn by themselves: those near to a name keep it off.
    if (picture.boxed && seen.length) {
      const from = Math.min(...seen.map((i) => sx[i]!)) - 190;
      for (let i = 0; i < m.things.length; i++) if (picture.isBox(m, i)) { const [w, h] = picture.boxOf(m, i); if (sx[i]! + w / 2 > from && sx[i]! - w / 2 < picture.w && sy[i]! + h / 2 > 0 && sy[i]! - h / 2 < picture.h) taken.push([sx[i]! - w / 2, sy[i]! - h / 2, sx[i]! + w / 2, sy[i]! + h / 2]); }
    }
    const few = seen.length <= ALL;
    const big = seen.length > ALL && seen.filter((i) => sr[i]! > 11).length <= 40;
    const first = (i: number): boolean => m.by[i]! < 0 || m.by[i] === one;
    /** How much of it is to be seen. */
    const shows = (i: number): number => {
      const p = m.by[i]!;
      if (first(i)) return ring.length <= 20 || m.below[i] ? (ring.length > 24 ? soft(22, 34, er[i]!) : 1) : 0;
      if (few) return m.slip?.[i] ? soft(5, 7, sr[i]!) : soft(3.5, 5, sr[i]!);
      return Math.max(big ? soft(11, 15, sr[i]!) : 0, p === into && ke > 0.6 ? 1 : m.below[i] || sr[i]! > 4 ? soft(190, 270, p >= 0 ? er[p]! : picture.h) * (m.below[i] || ring.length <= 20 && first(i) ? 1 : 0) : 0);
    };
    const list = seen.filter((i) => i !== one && i !== into && sr[i]! < (m.below[i] ? ORB : Infinity) && (m.below[i] || picture.moving || !picture.cardly(m, i)) && sy[i]! > 40).map((i) => ({ i, a: shows(i) })).filter((x) => x.a > 0.05)
      .sort((p, q) => Number(first(q.i)) - Number(first(p.i)) || Number(m.below[q.i]! > 0) - Number(m.below[p.i]! > 0) || Number(m.slip?.[p.i] ?? 0) - Number(m.slip?.[q.i] ?? 0) || sr[q.i]! - sr[p.i]! || p.i - q.i).slice(0, 90);
    const on = (b: number[], over: number[][]): boolean => over.some((q) => b[0]! < q[2]! && b[2]! > q[0]! && b[1]! < q[3]! && b[3]! > q[1]!);
    /** On another thing than its own, or on the sign that stands over each. */
    const near = (j: number, i: number, b: number[]): boolean => { if (sr[j]! >= 5 && b[0]! < sx[j]! + 6 && b[2]! > sx[j]! - 6 && b[1]! < sy[j]! - sr[j]! - 2 && b[3]! > sy[j]! - sr[j]! - 14) return true; if (j === i) return false; const [dx, dy] = [Math.max(b[0]! - sx[j]!, 0, sx[j]! - b[2]!), Math.max(b[1]! - sy[j]!, 0, sy[j]! - b[3]!)]; return dx * dx + dy * dy < (sr[j]! + 1.5) ** 2; };
    // Looked up by where they are: among thousands not each is asked for each name. The same room is used for every picture.
    const [across, down] = [Math.ceil(picture.w / CELL) + 1, Math.ceil(picture.h / CELL) + 1];
    const cell = (v: number, most: number): number => clamp(Math.floor(v / CELL), 0, most - 1);
    if (this.first_.length < across * down) this.first_ = new Int32Array(across * down);
    this.first_.fill(-1);
    let used = 0;
    if (list.length) for (const j of seen) for (let u = cell(sx[j]! - sr[j]! - 6, across); u <= cell(sx[j]! + sr[j]! + 6, across); u++) for (let v = cell(sy[j]! - sr[j]! - 14, down); v <= cell(sy[j]! + sr[j]! + 2, down); v++) {
      if (used >= this.next_.length) { const [n, of] = [new Int32Array(used * 2), new Int32Array(used * 2)]; n.set(this.next_); of.set(this.of_); (this.next_ = n), (this.of_ = of); }
      (this.of_[used] = j), (this.next_[used] = this.first_[u * down + v]!), (this.first_[u * down + v] = used++);
    }
    const hits = (b: number[], i: number): boolean => {
      for (let u = cell(b[0]!, across); u <= cell(b[2]!, across); u++) for (let v = cell(b[1]!, down); v <= cell(b[3]!, down); v++) for (let k = this.first_[u * down + v]!; k >= 0; k = this.next_[k]!) if (near(this.of_[k]!, i, b)) return true;
      return false;
    };
    const off = (b: number[], j: number): number => Math.hypot(Math.max(b[0]! - sx[j]!, 0, sx[j]! - b[2]!), Math.max(b[1]! - sy[j]!, 0, sy[j]! - b[3]!)) - sr[j]!;
    /** Another point is nearer to it than its own: it would be read as that one's. */
    const others = (b: number[], i: number): boolean => {
      const own = off(b, i);
      for (let u = cell(b[0]! - own, across); u <= cell(b[2]! + own, across); u++) for (let v = cell(b[1]! - own, down); v <= cell(b[3]! + own, down); v++) for (let k = this.first_[u * down + v]!; k >= 0; k = this.next_[k]!) { const j = this.of_[k]!; if (j !== i && off(b, j) < own) return true; }
      return false;
    };
    const phone = picture.w < 700;
    // What one is in, or what all hangs on, has its name in it: also where it is too small to be a piece of the page.
    if (one >= 0 && !picture.isBox(m, one) && !picture.hasCard(one) && into !== one && ke < 0.1 && sr[one]! > 14) this.words(m.things[one]!.name, sx[one]!, sy[one]!, sr[one]!, c, al[one]!), this.said.set(m.things[one]!.id, [sx[one]! - 37, sy[one]! - 20, sx[one]! + 37, sy[one]! + 20]);
    for (const { i, a } of list) {
      const p = m.by[i]!;
      const [ox, oy] = p >= 0 ? [sx[p]!, sy[p]!] : middle ? [middle.x, middle.y] : one >= 0 ? [sx[one]!, sy[one]!] : [picture.w / 2, picture.h / 2];
      const d = Math.hypot(sx[i]! - ox, sy[i]! - oy) || 1;
      const [dx, dy] = [(sx[i]! - ox) / d, (sy[i]! - oy) / d];
      const main = first(i);
      const font = `${main ? 700 : 600} ${main ? 13 : size}px ${c.font}`;
      const g = Math.max(3, sr[i]!) + 7;
      /** A point, and to which side of it the name stands. */
      const sides: [number, number, number, number][] = ([[1, 0], [-1, 0], [0, 1], [0, -1], [0.74, 0.74], [-0.74, 0.74], [0.74, -0.74], [-0.74, -0.74]] as [number, number][]).sort((u, v) => v[0] * dx + v[1] * dy - u[0] * dx - u[1] * dy).map(([u, v]) => [sx[i]! + u * g, sy[i]! + v * (v < 0 ? g + 9 : g), u, v]);
      // Beyond all that hangs on it, as long as that is not somewhere else.
      const beyond = m.below[i] && er[i]! < 210 && i !== m.heap ? ([[dx, dy], [dx > 0 ? 1 : -1, 0], [0, dy > 0 ? 1 : -1]] as [number, number][]).map(([u, v]): [number, number, number, number] => [ex[i]! + u * (er[i]! + 5), ey[i]! + v * (er[i]! + 5), u, v]) : [];
      // A little farther off when there is no room right at it.
      const off = few ? sides.map(([x, y, u, v]): [number, number, number, number] => [x + u * 13, y + v * 13, u, v]) : [];
      const spots = [...(m.below[i] && er[i]! < 90 ? [...beyond, ...sides] : [...sides, ...beyond]), ...off];
      const wides = phone ? [118, 84, 66] : main ? [150, 104] : [138, 96];
      // No word is cut as long as there is a place for whole ones.
      const each = wides.length * spots.length;
      const had = this.side.get(m.things[i]!.id) ?? -1;
      let put: { box: [number, number, number, number]; x: number; y: number; align: CanvasTextAlign; lines: string[]; no: number } | undefined;
      // Where another point is nearer than its own it would be read as that one's: taken only when there is no other place.
      let else_: typeof put;
      // The one it had is tried first, and then all of them in their order.
      for (let t = had >= 0 && had < each * (phone ? 2 : 1) ? -1 : 0; t < each * (phone ? 2 : 1); t++) {
        const no = t < 0 ? had : t;
        const cut = no >= each;
        const most = wides[Math.floor((no % each) / spots.length)]!;
        const [x, y, u, v] = spots[(no % each) % spots.length]!;
        const align: CanvasTextAlign = Math.abs(u) < 0.35 ? 'center' : u > 0 ? 'left' : 'right';
        // SEAM(map-m4): on a phone a name stops at the edge.
        let wide = most;
        if (phone) { wide = Math.min(wide, roomFor({ x, align, screen: picture.w, y0: y, y1: y, taken: [] })); if (wide < 44) continue; }
        let { lines, w } = this.block(m.things[i]!.name, font, wide, phone ? 5 : 4);
        if (phone && !cut && (w > wide || lines.at(-1)!.endsWith('…'))) continue;
        if (phone && w > wide) { ctx.font = font; lines = lines.flatMap((l) => { const t = cutWords(l, (z) => ctx.measureText(z).width, wide); return t ? [t] : []; }); if (!lines.length) continue; w = Math.max(...lines.map((l) => ctx.measureText(l).width)); }
        const high = lines.length * line;
        const [x0, y0] = [align === 'center' ? x - w / 2 : align === 'left' ? x : x - w, Math.abs(v) < 0.5 ? y - high / 2 : v > 0 ? y : y - high];
        const box: [number, number, number, number] = [x0 - 3, y0 - 2, x0 + w + 3, y0 + high + 2];
        // One that is in the window has its name in there too.
        if (sx[i]! > 0 && sx[i]! < picture.w && (box[0] < 2 || box[2] > picture.w - 2) || sy[i]! < picture.h && box[3] > picture.h - 2) continue;
        if (on(box, taken) || hits(box, i)) continue;
        const here = { box, x, y: y0, align, lines, no };
        // On a phone there is no room to choose: a name moved elsewhere takes the only place of another.
        if (!picture.boxed && !phone && others(box, i)) { else_ ??= here; continue; }
        put = here;
        break;
      }
      put ??= else_;
      if (!put) { this.side.delete(m.things[i]!.id); continue; }
      this.side.set(m.things[i]!.id, put.no);
      taken.push(put.box);
      this.said.set(m.things[i]!.id, put.box);
      ctx.globalAlpha = al[i]! * a;
      ctx.font = font;
      ctx.fillStyle = main ? c.text : c.dim;
      ctx.textAlign = put.align;
      ctx.textBaseline = 'top';
      put.lines.forEach((l, k) => this.halo(l, put!.x, put!.y + k * line, c));
    }
    if (this.side.size > 4000) this.side.clear();
    // For those who put something else on the map: the ways out and the cards they know themselves.
    this.boxes = [...this.said.values()];
  }

}
