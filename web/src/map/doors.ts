/**
 * The ways out of a thing one is in. The map holds one of these and asks it.
 * The buttons, where they stand, and which way is up, live here.
 */
import type { Door, Drawing } from '../workspace/levels';
import { el } from '../panels/panel';

const TAU = Math.PI * 2;
/** So many ways out are named at the edge. */
const DOORS = 6;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

type Ink = { line: string; flow: string; ground: string };

export class Doors {
  readonly el = el('div', 'map-doors');
  private doorsOf = '';
  /** In which direction the one is that one came from. */
  private wayUp = -Math.PI / 2;
  private boxes: DOMRect[] = [];
  private leading: { angle: number; by: number[]; up: boolean }[] = [];

  constructor(private need: {
    soon(): void;
    /** A view lies over the map. */
    whole(): boolean;
    current(): string;
    currentPath(): string[];
    towards(): number | undefined;
    label(id: string): { name: string };
    out(): void;
    /** The map this one sits in, when one is inside a thing. */
    insideOf(): string | undefined;
    go(path: string[]): Promise<unknown>;
    leaves(): void;
    choose(id?: string): void;
    show(id: string): void;
  }) {}

  /** Where the ways stand, for what must keep clear of them. */
  rects(): DOMRect[] { return this.boxes; }
  /** In which direction the one is that one came from. */
  get up(): number { return this.wayUp; }

  paint(m: Drawing, title: number, on: boolean, c: Ink, picture: { ctx: CanvasRenderingContext2D; sx: Float64Array; sy: Float64Array; sr: Float64Array; al: Float32Array; w: number; h: number; covers: DOMRect[] }): void {
    const { ctx, sx, sy, sr, al, covers } = picture;
    const [wide, high] = [picture.w, picture.h];
    // Over a view that is open they would be in the way of who reads or writes there.
    this.el.hidden = !on || title < 0 || this.need.whole();
    if (this.el.hidden) return;
    const up = this.need.currentPath().at(-2)!;
    const doors = m.inside!.doors;
    const place = (a: number): [number, number] => [wide / 2 + (wide / 2 - 26) * Math.cos(a), high / 2 + 26 + (high / 2 - 56) * Math.sin(a)];
    const now = JSON.stringify([this.need.current(), wide, high, covers.map((q) => Math.round(q.x + q.width)), doors.length]);
    if (now !== this.doorsOf) {
      this.doorsOf = now;
      // The way up first: where what it hangs on is, seen from the whole. The others keep clear of it, and of each other.
      const want: { angle: number; door?: Door }[] = [{ angle: this.need.towards() ?? -Math.PI / 2 }, ...doors.slice(0, DOORS).map((door) => ({ angle: door.angle, door }))];
      const set: { angle: number; door?: Door; box: DOMRect; e: HTMLElement }[] = [];
      this.el.replaceChildren();
      for (const { angle, door } of want) {
        const e = el('button', door ? 'way' : 'way up');
        e.type = 'button';
        const text = door ? (door.from ? `${door.name} · ${door.word}` : `${door.word} · ${door.name}`) : `out to ${this.need.label(up).name}`;
        e.append(el('span', '', text));
        e.title = text;
        e.onclick = () => (door ? void this.leave(door.id) : void this.need.out());
        this.el.append(e);
        const [w, h] = [e.offsetWidth, e.offsetHeight];
        let found: { angle: number; box: DOMRect } | undefined;
        // Clear of every orb too, where there is such a place.
        const orbs = Array.from(m.below.keys()).filter((i) => m.below[i]! > 0 || sr[i]! > 9);
        for (let k = 0; k < 160 && !found; k++) {
          const a = angle + (k % 2 ? 1 : -1) * Math.ceil((k % 80) / 2) * 0.08;
          const [x, y] = place(a);
          const box = new DOMRect(clamp(x - Math.cos(a) * (w / 2 + 14) - w / 2, 10, wide - w - 10), clamp(y - Math.sin(a) * (h / 2 + 10) - h / 2, 70, high - h - 12), w, h);
          const hits = (q: DOMRect, g: number) => box.x < q.right + g && box.right > q.x - g && box.y < q.bottom + g && box.bottom > q.y - g;
          if (!covers.some((q) => hits(q, 6)) && !set.some((s) => hits(s.box, 6)) && (k >= 80 || !orbs.some((i) => hits(new DOMRect(sx[i]! - sr[i]!, sy[i]! - sr[i]!, sr[i]! * 2, sr[i]! * 2), 4)))) found = { angle: a, box };
        }
        if (!found) { e.remove(); continue; }
        e.style.transform = `translate(${found.box.x}px, ${found.box.y}px)`;
        set.push({ ...found, door, e });
      }
      this.wayUp = set.find((s) => !s.door)?.angle ?? -Math.PI / 2;
      this.boxes = set.map((s) => s.box);
      this.leading = set.map(({ angle, door }) => ({ angle, by: door?.by ?? [], up: !door }));
      const more = doors.length - set.filter((s) => s.door).length;
      if (more > 0) { const e = el('p', 'more', `and ${more} more way${more > 1 ? 's' : ''} out: choose a thing to see where it leads`); this.el.append(e); }
      this.need.soon();
    }
    for (const { angle, by, up: out } of this.leading) {
      const [x, y] = place(angle);
      ctx.strokeStyle = out ? c.line : c.flow;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.4;
      for (const i of by.slice(0, 12)) if (al[i]! > 0.3) { ctx.beginPath(); ctx.moveTo(sx[i]!, sy[i]!); ctx.quadraticCurveTo((sx[i]! + x) / 2 + (wide / 2 - x) * 0.08, (sy[i]! + y) / 2 + (high / 2 - y) * 0.08, x, y); ctx.stroke(); }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, TAU);
      ctx.fillStyle = c.ground;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  /** Out of here, and to a thing that is somewhere else on the whole map. */
  private async leave(id: string): Promise<void> {
    const of = this.need.insideOf();
    const path = this.need.currentPath();
    if (!of) return;
    await this.need.go(path.slice(0, path.indexOf(of) + 1));
    this.need.leaves();
    this.need.choose(id);
    this.need.show(id);
  }
}
