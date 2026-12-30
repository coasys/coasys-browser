/**
 * The bent lines between two things. The map holds one of these and asks it.
 * Each line that was drawn, and which one is open, live here.
 */
import type { Drawing } from '../workspace/levels';
import { tieOfMap } from './connect';

/** A point of a bent line: from one end over its bend to the other. */
const onCurve = ([a, b, c, d, e, f]: [number, number, number, number, number, number], t: number): [number, number] => [(1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * e, (1 - t) ** 2 * b + 2 * t * (1 - t) * d + t * t * f];

type Drawn = { k: number; pts: [number, number, number, number, number, number]; box?: [number, number, number, number] };
type Cover = { x: number; y: number; w: number; h: number; round: boolean };
type Ink = { flow: string; ground: string; text: string; font: string };

export class Curves {
  /** The line that is open, by its key. */
  line?: string;
  /** Of each line that is drawn: its two ends and the bend, and where its words stand. */
  private lines_: Drawn[] = [];

  constructor(private need: {
    /** The map that is drawn now. */
    map(): Drawing | undefined;
    on(): boolean;
    moving(): boolean;
  }) {}

  /** A line was drawn. */
  get some(): boolean { return this.lines_.length > 0; }
  /** Where the words of a line stand. */
  wordBoxes(): [number, number, number, number][] { return this.lines_.flatMap((l) => (l.box ? [l.box] : [])); }

  private keyOf = (m: Drawing, k: number): string => tieOfMap(m, m.named[k]!).key;
  /** Which line is at a point of the window: its words, or itself. */
  at(x: number, y: number): string | undefined {
    const m = this.need.map();
    if (!m || !this.need.on() || this.need.moving()) return undefined;
    const said = this.lines_.find(({ box }) => box && x > box[0] - 3 && x < box[2] + 3 && y > box[1] - 3 && y < box[3] + 3);
    if (said) return this.keyOf(m, said.k);
    let [best, far] = [-1, 7];
    for (const { k, pts } of this.lines_) for (let i = 1; i < 24; i++) { const [px, py] = onCurve(pts, i / 24); const d = Math.hypot(px - x, py - y); if (d < far) [best, far] = [k, d]; }
    return best < 0 ? undefined : this.keyOf(m, best);
  }
  middle(key: string): [number, number] | undefined {
    const m = this.need.map();
    const it = m && this.lines_.find((l) => this.keyOf(m, l.k) === key);
    return it && (it.box ? [(it.box[0] + it.box[2]) / 2, (it.box[1] + it.box[3]) / 2] : onCurve(it.pts, 0.5));
  }
  /**
   * What a thing names without hanging on it: of the one that is pointed at or chosen, and in a small part of all of them, softly. What somebody drew has its words near it, always.
   */
  paint(m: Drawing, of: number[], c: Ink, picture: { ctx: CanvasRenderingContext2D; sx: Float64Array; sy: Float64Array; al: Float32Array; w: number; h: number; lies: [number, number, number, number][]; extent(m: Drawing, i: number): Cover }): void {
    const { ctx, sx, sy, al, lies, extent } = picture;
    const [wide, high] = [picture.w, picture.h];
    this.lines_ = [];
    if (!m.named.length) return;
    const few = m.inside && m.things.length < 160 && of.length;
    const mine = new Set(of.filter((i) => i >= 0 && !(m.inside && i === m.tops[0])));
    /** Two between the same things lie beside each other. */
    const pairs = new Map<string, number>();
    const words: { text: string; at: number; box: [number, number, number, number]; a: number; strong: boolean; open: boolean }[] = [];
    m.named.forEach(({ a, b, drawn, also, word }, k) => {
      const pair = a < b ? `${a} ${b}` : `${b} ${a}`;
      const nth = pairs.get(pair) ?? 0;
      pairs.set(pair, nth + 1);
      const open = this.line !== undefined && this.line === this.keyOf(m, k);
      const strong = open || mine.has(a) || mine.has(b);
      if (!strong && !few && !drawn && !also) return;
      const [dx, dy] = [sx[b]! - sx[a]!, sy[b]! - sy[a]!];
      const bend = 0.16 * (nth % 2 ? -1 : 1) * (1 + Math.floor(nth / 2)) * (a < b ? 1 : -1);
      const pts: [number, number, number, number, number, number] = [sx[a]!, sy[a]!, (sx[a]! + sx[b]!) / 2 - dy * bend, (sy[a]! + sy[b]!) / 2 + dx * bend, sx[b]!, sy[b]!];
      if (Math.max(pts[0], pts[2], pts[4]) < 0 || Math.min(pts[0], pts[2], pts[4]) > wide || Math.max(pts[1], pts[3], pts[5]) < 0 || Math.min(pts[1], pts[3], pts[5]) > high) return;
      const alpha = Math.min(al[a]!, al[b]!) * (strong ? 0.95 : drawn || also ? 0.6 : 0.2);
      ctx.strokeStyle = ctx.fillStyle = c.flow;
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = open ? 3 : strong ? 1.9 : drawn ? 1.5 : 1;
      ctx.stroke();
      const it: Drawn = { k, pts };
      this.lines_.push(it);
      if (!drawn && !strong) return;
      // Which way it goes: a tip where it comes to the other one.
      const end = extent(m, b);
      let t = 0.97;
      while (t > 0.5) { const [px, py] = onCurve(pts, t); if (end.round ? Math.hypot(px - end.x, py - end.y) > end.w / 2 + 3 : Math.abs(px - end.x) > end.w / 2 + 3 || Math.abs(py - end.y) > end.h / 2 + 3) break; t -= 0.015; }
      const [[tx, ty], [ux, uy]] = [onCurve(pts, t), onCurve(pts, t - 0.05)];
      const turn = Math.atan2(ty - uy, tx - ux);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      for (const s of [1, -1]) ctx.lineTo(tx - 9 * Math.cos(turn + s * 0.42), ty - 9 * Math.sin(turn + s * 0.42));
      ctx.closePath();
      ctx.fill();
      const far = Math.hypot(dx, dy);
      if (!word || (far < 70 && !strong) || (!strong && words.length > 120)) return;
      const text = word.length > 34 ? `${word.slice(0, 33)}…` : word;
      ctx.font = `600 11.5px ${c.font}`;
      const w = ctx.measureText(text).width + 14;
      // Where neither a card nor other words are, as near to the middle as can be.
      const spot = (q: number): [number, number, number, number] => { const [x, y] = onCurve(pts, q); return [x - w / 2, y - 10, x + w / 2, y + 10]; };
      const hits = (p: number[]): boolean => [...lies, ...words.map((o) => o.box)].some((o) => p[0]! < o[2]! + 2 && p[2]! > o[0]! - 2 && p[1]! < o[3]! + 2 && p[3]! > o[1]! - 2) || [a, b].some((i) => { const e = extent(m, i); return Math.abs((p[0]! + p[2]!) / 2 - e.x) < (e.w + w) / 2 && Math.abs((p[1]! + p[3]!) / 2 - e.y) < e.h / 2 + 10; });
      const box = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74].map(spot).find((p) => !hits(p)) ?? spot(0.5);
      it.box = box;
      words.push({ text, at: k, box, a: Math.min(al[a]!, al[b]!), strong, open });
    });
    ctx.font = `600 11.5px ${c.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const { text, box, a, strong, open } of words) {
      const [x, y] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.roundRect(box[0], box[1], box[2] - box[0], box[3] - box[1], 10);
      ctx.fillStyle = c.ground;
      ctx.fill();
      ctx.strokeStyle = c.flow;
      ctx.lineWidth = open ? 2.4 : strong ? 1.6 : 1;
      ctx.stroke();
      ctx.fillStyle = c.text;
      ctx.fillText(text, x, y + 0.5);
    }
    ctx.globalAlpha = 1;
  }
}
