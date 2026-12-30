/**
 * What is in a hand on the map. The map holds one of these and asks it.
 * What is held, and which things are drawn away from where they hang, live here.
 */
import type { Drawing } from '../workspace/levels';
import { branch } from './byhand';
import { DONE } from './map';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const soft = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** So long it goes from the hand to its place, and so long it waits at most. */
const [LETS, WAITS] = [260, 2500];

/** A thing in a hand, with all that hangs on it: where it is held, in diameters of the level. */
export interface Held { id: string; x: number; y: number; /** Where it stood. */ x0: number; y0: number; /** What it would go below, if it were let go now. */ onto?: string; /** It was let go then: from there it goes to its place. */ over?: number; /** It is not at its place before it hangs on this one. */ until?: string; /** The hand of somebody else: where it is drawn follows what they say. */ to?: { x: number; y: number }; late?: number }

export class InHand {
  private helds: Held[] = [];
  /** Those that are drawn away from what they hang on: their line goes there, wherever they are. */
  private loose = new Set<number>();

  constructor(private need: {
    soon(): void;
    hideTip(): void;
    /** The map that is drawn now. */
    map(): Drawing | undefined;
  }) {}

  /** Something is in a hand. */
  get some(): boolean { return this.helds.length > 0; }
  /** It is drawn away from where it hangs. */
  held(i: number): boolean { return this.loose.has(i); }
  /** A hand holds something over this one. */
  over(m: Drawing, i: number): boolean { return this.loose.has(i) && this.helds.some((h) => h.onto && m.at.get(h.id) === i); }

  take(id: string): Held | undefined {
    const m = this.need.map();
    const i = m?.at.get(id);
    return m && i !== undefined ? { id, x: m.x[i]!, y: m.y[i]!, x0: m.x[i]!, y0: m.y[i]! } : undefined;
  }
  hold(h: Held): void { this.helds = [...this.helds.filter((x) => x.id !== h.id), h]; this.need.hideTip(); this.need.soon(); }
  /** It goes to where the map has it, at once or as soon as it hangs on `until`. */
  letGo(h: Held, until?: string): void { h.onto = undefined; if (until) (h.until = until), (h.late = performance.now() + WAITS); else h.over = performance.now(); this.need.soon(); }
  /** What somebody else has in the hand, by the thing. */
  theirs(now: Map<string, { x: number; y: number }>): void {
    for (const [id, to] of now) {
      const had = this.helds.find((h) => h.id === id);
      if (had && !had.to) continue;
      if (had) (had.to = to), (had.over = had.late = undefined);
      else { const h = this.take(id); if (h) (h.to = to), this.hold(h); }
    }
    // They let it go: their word where it stands is on its way.
    for (const h of this.helds) if (h.to && !now.has(h.id)) h.late ??= performance.now() + 900;
    if (this.helds.length) this.need.soon();
  }
  /** What is in a hand is drawn there. `S`: how big the level is drawn. */
  place(m: Drawing, S: number, sx: Float64Array, sy: Float64Array, ex: Float64Array, ey: Float64Array): void {
    this.loose.clear();
    if (!this.helds.length) return;
    const now = performance.now();
    this.helds = this.helds.filter((h) => {
      const i = m.at.get(h.id);
      if (i === undefined) return false;
      if (h.to) {
        // From one word of theirs to the next it goes smoothly.
        (h.x += (h.to.x - h.x) * 0.3), (h.y += (h.to.y - h.y) * 0.3);
        if (h.late && now > h.late) (h.to = undefined), (h.over = now);
      } else if (h.until && (m.things[m.by[i]!]?.id === h.until || now > h.late!)) (h.until = undefined), (h.over = now);
      const u = h.over === undefined ? 0 : soft(0, 1, (now - h.over) / LETS);
      if (u >= 1) return false;
      const [dx, dy] = [(h.x - m.x[i]!) * S * (1 - u), (h.y - m.y[i]!) * S * (1 - u)];
      for (const k of branch(m, i)) (sx[k]! += dx), (sy[k]! += dy), (ex[k]! += dx), (ey[k]! += dy);
      this.loose.add(i);
      if (h.to || h.until || h.over !== undefined) this.need.soon();
      return true;
    });
  }
  /** Where it would hang if it were let go now: a line to that one. */
  aim(m: Drawing, c: { bands: string[] }, ctx: CanvasRenderingContext2D, sx: Float64Array, sy: Float64Array, isBox: (m: Drawing, i: number) => boolean): void {
    for (const h of this.helds) {
      const [i, t] = [m.at.get(h.id), h.onto === undefined ? undefined : m.at.get(h.onto)];
      if (i === undefined || t === undefined) continue;
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle = c.bands[DONE]!;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      if (!isBox(m, t)) { ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.moveTo(sx[t]!, sy[t]!); ctx.lineTo(sx[i]!, sy[i]!); ctx.stroke(); }
      ctx.restore();
    }
  }
}
