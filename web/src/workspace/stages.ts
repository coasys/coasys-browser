/**
 * Where a level sits on the screen at rest, and the last place that still showed all of it.
 * The plane holds one of these and asks it.
 * The cache lives here.
 */
import type { Link } from './known';

interface Edges { left: number; right: number; top: number; bottom: number }

export class Stages {
  private stages = new Map<string, { key: string; x: number; y: number; k: number }>();

  constructor(
    private world: {
      hasContent(id: string): boolean;
      scrolled?(id: string): number;
      links(id: string): Link[];
      paper?(id: string): { x: number; y: number; w: number; h: number } | undefined;
      extent?(id: string): { w: number; h: number; near: number } | undefined;
    },
    private need: {
      edges(): Edges;
      said(id: string): number;
      left(id: string): number;
      side(id: string): number;
      top(id: string): number;
      foot(id: string): number;
      nav(): number;
      vw(): number;
      vh(): number;
      d(): number;
      sides(): string;
    },
  ) {}

  /**
   * Where a level is on the screen at rest: its middle, and how big. Without a panel it is as big as it was worked out. With one all of
   * its things go into the part that is free: moved as little as can be, and smaller when they have to be.
   */
  stage(id: string): { x: number; y: number; k: number } {
    const e = this.need.edges();
    const said = this.need.said(id);
    const [left, side, top] = [this.need.left(id), this.need.side(id), this.need.top(id) + said];
    const under = this.need.nav() + top;
    if (this.world.hasContent(id)) return { x: (this.need.vw() + left - side) / 2, y: under + (this.need.vh() - under - this.need.foot(id)) / 2 + (this.world.scrolled?.(id) ?? 0), k: 1 };
    const base = { x: (this.need.vw() + e.left - e.right) / 2, y: (this.need.vh() + this.need.nav() + e.top - e.bottom) / 2 + (this.world.scrolled?.(id) ?? 0), k: 1 };
    if (!left && !side && !top) return base;
    const d = this.need.d();
    const boxes = this.world.links(id).map((l) => [l.x - l.d / 2, l.y - (l.d * (l.r ?? 1)) / 2, l.x + l.d / 2, l.y + (l.d * (l.r ?? 1)) / 2].map((v) => v * d));
    const paper = this.world.paper?.(id);
    if (paper) boxes.push([paper.x - paper.w / 2, paper.y - paper.h / 2, paper.x + paper.w / 2, paper.y + paper.h / 2 + 50 / d].map((v) => v * d));
    const map = this.world.extent?.(id);
    if (map) boxes.push([-map.w / 2, -map.h / 2, map.w / 2, map.h / 2].map((v) => v * d));
    // The card of a thing one is in stands in the middle, and is as wide as it is made.
    if (!boxes.length) return { x: (this.need.vw() + left - side) / 2, y: under + (this.need.vh() - under) / 2, k: 1 };
    const all = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...boxes.map((b) => b[i])));
    // With the handles at their corners. Above and below there is room for these already.
    const [x0, y0, x1, y1] = [all[0] - 8, all[1], all[2] + 24, all[3]];
    const [west, east, north, south] = [left + e.left, this.need.vw() - (side ? side + 16 : e.right), under + (said ? 16 : e.top), this.need.vh() - e.bottom];
    // What comes or goes while somebody looks does not move the picture, as long as all of it can be seen.
    const key = `${this.need.sides()} ${said} ${d}`;
    const had = this.stages.get(id);
    if (had?.key === key && had.x + x0 * had.k >= west - 1 && had.x + x1 * had.k <= east + 1 && had.y + y0 * had.k >= north - 1 && had.y + y1 * had.k <= south + 1) return had;
    const k = Math.max(0.35, Math.min(1, (east - west) / (x1 - x0), (south - north) / (y1 - y0)));
    const hold = (v: number, from: number, to: number) => (from > to ? (from + to) / 2 : Math.max(from, Math.min(to, v)));
    const now = { key, x: hold(base.x, west - x0 * k, east - x1 * k), y: hold(base.y, north - y0 * k, south - y1 * k), k };
    this.stages.set(id, now);
    return now;
  }

  forget(id: string): void {
    this.stages.delete(id);
  }
}
