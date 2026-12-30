/**
 * The lines between things, and the sheet a record stands on.
 * The plane holds one of these and asks it.
 * The picture of the lines and the sheet live here.
 */
import { icon } from '../appearance/icon';
import { tintOf } from '../appearance/look';
import type { Link } from './known';

interface Held { own: Set<string>; x: number; y: number }
interface Paper { x: number; y: number; w: number; h: number }

/** A line along corners, each a bit round. */
function corners(way: [number, number, number?][], round: number): string {
  const p = (n: number) => n.toFixed(4);
  const pts = way.filter((q, i) => !i || Math.hypot(q[0] - way[i - 1]![0], q[1] - way[i - 1]![1]) > 1e-6);
  let d = `M${p(pts[0]![0])} ${p(pts[0]![1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [a, b, c] = [pts[i - 1]!, pts[i]!, pts[i + 1]];
    const [la, lc] = [Math.hypot(b[0] - a[0], b[1] - a[1]), c ? Math.hypot(c[0] - b[0], c[1] - b[1]) : 0];
    const r = c ? Math.min(round, la / 2, lc / 2) : 0;
    d += `L${p(b[0] - ((b[0] - a[0]) / la) * r)} ${p(b[1] - ((b[1] - a[1]) / la) * r)}`;
    if (c && r) d += `Q${p(b[0])} ${p(b[1])} ${p(b[0] + ((c[0] - b[0]) / lc) * r)} ${p(b[1] + ((c[1] - b[1]) / lc) * r)}`;
  }
  return d;
}

export class Lines {
  private sheet = document.createElement('div');
  private string = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

  constructor(
    el: HTMLElement,
    private world: {
      lines?(id: string): [string, string][];
      links(id: string): Link[];
      elbows?(id: string): boolean;
      under?(id: string): Set<string>;
      ways?(id: string): Map<string, [number, number, number?][]> | undefined;
      label(id: string): { hue: number; name: string; word?: string; kind?: string; state?: string; icon?: string };
      ghosts?(id: string): { from?: Link; to: Link }[];
      paper?(id: string): Paper | undefined;
    },
    private need: {
      current(): string;
      d(): number;
      rest(): number;
      pathKey(): string;
      level(): number;
      held(): Held | undefined;
    },
  ) {
    this.string.setAttribute('viewBox', '-0.5 -0.5 1 1');
    this.string.classList.add('strings');
    this.sheet.className = 'paper';
    el.append(this.string, this.sheet);
  }

  raise(z: number): void {
    this.string.style.zIndex = String(z);
  }

  /** Lines from what something belongs to, in its colour. They are drawn once per change, under the cards. */
  strings(): void {
    const lines = this.world.lines?.(this.need.current()) ?? [];
    const by = new Map<string, string>();
    const held = this.need.held();
    const at = new Map(this.world.links(this.need.current()).map((l) => [l.child, held?.own.has(l.child) ? { ...l, x: l.x + held.x, y: l.y + held.y } : l]));
    const p = (n: number) => n.toFixed(4);
    const elbows = this.world.elbows?.(this.need.current());
    const under = this.world.under?.(this.need.current());
    const ways = this.world.ways?.(this.need.current());
    for (const [a, b] of lines) {
      const [from, to] = [at.get(a), at.get(b)];
      if (!from || !to) continue;
      const way = held?.own.has(a) || held?.own.has(b) ? undefined : ways?.get(b);
      if (way) { by.set(a, `${by.get(a) ?? ''}${corners(way, 7 / this.need.d())}`); continue; }
      if (under?.has(b) && to.y - (to.d * (to.r ?? 1)) / 2 > from.y + (from.d * (from.r ?? 1)) / 2) {
        // One rail down the left edge of the branch, along each row, and into every card.
        const q = (to.scale ?? 1) / this.need.d();
        const [x0, y0, y1, x1] = [from.x - from.d / 2 + 9 * q, from.y + (from.d * (from.r ?? 1)) / 2, to.y - (to.d * (to.r ?? 1)) / 2, to.x - to.d / 2 + 16 * q];
        by.set(a, `${by.get(a) ?? ''}M${p(x0)} ${p(y0)}V${p(y1 - 6 * q)}H${p(x1)}V${p(y1)}`);
        continue;
      }
      // Out of the side that looks at it, and into the side that looks back.
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const [hf, ht] = [(from.d * (from.r ?? 1)) / 2, (to.d * (to.r ?? 1)) / 2];
      const across = Math.abs(dy) < hf + ht + 14 / this.need.d();
      const [x0, y0, x1, y1] = across ? [from.x + (Math.sign(dx) * from.d) / 2, from.y, to.x - (Math.sign(dx) * to.d) / 2, to.y] : [from.x, from.y + Math.sign(dy) * hf, to.x, to.y - Math.sign(dy) * ht];
      const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
      if (elbows && !across) {
        // Down from the parent, along the same rail for all of its row, and down to each.
        const rail = from.y + Math.sign(dy) * (hf + 22 / this.need.d());
        const turn = Math.min(8 / this.need.d(), Math.abs(x1 - x0) / 2, Math.abs(y1 - rail)) || 0;
        const [sx, sy] = [Math.sign(x1 - x0), Math.sign(dy)];
        by.set(a, `${by.get(a) ?? ''}M${p(x0)} ${p(y0)}V${p(rail)}${turn ? `H${p(x1 - sx * turn)}Q${p(x1)} ${p(rail)} ${p(x1)} ${p(rail + sy * turn)}` : ''}V${p(y1)}`);
        continue;
      }
      by.set(a, `${by.get(a) ?? ''}M${p(x0)} ${p(y0)}C${across ? `${p(mx)} ${p(y0)} ${p(mx)} ${p(y1)}` : `${p(x0)} ${p(my)} ${p(x1)} ${p(my)}`} ${p(x1)} ${p(y1)}`);
    }
    const paths = [...by].map(([a, d]) => `<path data-tint="${tintOf(this.world.label(a).hue)}" d="${d}"/>`);
    for (const { from, to } of this.world.ghosts?.(this.need.current()) ?? []) {
      const h = to.d * (to.r ?? 1);
      if (from) paths.push(`<path class="plan" d="M${p(from.x)} ${p(from.y)}L${p(to.x)} ${p(to.y)}"/>`);
      paths.push(`<rect class="plan" x="${p(to.x - to.d / 2)}" y="${p(to.y - h / 2)}" width="${p(to.d)}" height="${p(h)}" rx="${p(12 / this.need.d())}"/>`);
    }
    const now = this.need.pathKey() + this.need.d() + this.need.rest() + paths.join('');
    if (now === this.string.dataset.now) return;
    this.string.dataset.now = now;
    this.string.style.setProperty('--px', String(1 / (this.need.d() * this.need.rest())));
    this.string.innerHTML = paths.join('');
  }
  /** What a level has under its things: the sheet a record's fields stand on. */
  ground(): void {
    const sheet = this.world.paper?.(this.need.current());
    this.sheet.hidden = !sheet;
    this.sheet.style.zIndex = String(2 * this.need.level() + 1);
    if (sheet) {
      const label = this.world.label(this.need.current());
      const now = JSON.stringify([sheet, label.name, label.word, label.state, label.icon, this.need.d()]);
      if (now !== this.sheet.dataset.now) {
        this.sheet.dataset.now = now;
        this.sheet.dataset.tint = tintOf(label.hue);
        this.sheet.style.cssText += `;left:${sheet.x * this.need.d()}px;top:${sheet.y * this.need.d()}px;width:${sheet.w * this.need.d()}px;height:${sheet.h * this.need.d()}px`;
        this.sheet.innerHTML = '<span class="k"><em></em><span class="st"></span></span><b></b>';
        this.sheet.querySelector('em')!.textContent = label.word ?? label.kind ?? '';
        this.sheet.querySelector('b')!.textContent = label.name;
        this.sheet.querySelector('.k')!.prepend(icon(label.icon));
        const state = this.sheet.querySelector<HTMLElement>('.st')!;
        state.textContent = label.state ?? '';
        state.hidden = !label.state;
      }
    }
  }
}
