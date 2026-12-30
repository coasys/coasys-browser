/**
 * What is in the hand, and how far. The plane holds one of these and asks it.
 * The shift lives here: its lines go with it.
 */

/** Enough of a frame for the hand to move it. The frames stay with the plane. */
interface Piece {
  id: string;
  path: string[];
  el: HTMLElement;
  x: number;
  y: number;
  s: number;
  size: number;
}

export class Drag {
  /** What is in the hand now, and how far: its lines go with it. */
  private shift?: { own: Set<string>; x: number; y: number };

  constructor(
    private world: {
      hangs?(level: string, id: string): Set<string>;
      move?(level: string, id: string, at: [number, number]): void;
    },
    private need: {
      path(): string[];
      current(): string;
      frames(): Iterable<Piece>;
      k(): number;
      d(): number;
      /** The press that ends a drag is not one on a circle. */
      markPanned(): boolean;
      strings(): void;
      drawn(): Iterable<() => void>;
      ease(change: () => void): void;
    },
  ) {}

  held(): { own: Set<string>; x: number; y: number } | undefined {
    return this.shift;
  }

  /** Take a thing and put it elsewhere: what is in it comes along. */
  drag(e: PointerEvent, f: Piece): void {
    const start = { x: e.clientX, y: e.clientY };
    const level = this.need.path().length;
    const own = new Set([f.id, ...(this.world.hangs?.(this.need.current(), f.id) ?? [])]);
    const here = this.need.path().join('/');
    const all = [...this.need.frames()].filter((g) => g.path.length > level && own.has(g.path[level]) && g.path.slice(0, level).join('/') === here).map((g) => ({ g, x: g.x, y: g.y }));
    let moved = false;
    const move = (m: PointerEvent) => {
      const [dx, dy] = [m.clientX - start.x, m.clientY - start.y];
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) f.el.classList.add('held');
      moved = this.need.markPanned();
      for (const { g, x, y } of all) {
        [g.x, g.y] = [x + dx / this.need.k(), y + dy / this.need.k()];
        g.el.style.transform = `translate(${g.x}px, ${g.y}px) scale(${g.s / g.size})`;
      }
      this.shift = { own, x: dx / this.need.k() / this.need.d(), y: dy / this.need.k() / this.need.d() };
      this.need.strings();
      for (const fn of this.need.drawn()) fn();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      this.shift = undefined;
      if (!moved) return;
      f.el.classList.remove('held');
      const at: [number, number] = [f.x / this.need.d(), f.y / this.need.d()];
      for (const { g } of all) g.x = NaN;
      this.need.ease(() => this.world.move?.(this.need.current(), f.id, at));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
}
