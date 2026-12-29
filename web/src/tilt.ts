/**
 * The ground of a map, tipped so that height can be seen. The click dummy lays this in `fieldOf`: a grid, blurred,
 * then contour lines, and a tilt about the horizontal through the middle of the window. Screen x does not change.
 * It stays tipped on the way into a thing that is a map too, and only a page lies flat. What the height means is chosen
 * from the data.
 */
import type { Drawing, Levels } from './levels';
import { coded, split } from './levels';
import { part, textOf, type Tree } from './tree';
import { ease } from './treeplace';

/** How far the ground tips, at the whole. The dummy uses 56 degrees. */
export const TILT = 56 * Math.PI / 180;
/** Of the field's size, how high the tallest place stands, before the sine. The dummy's `HZ`. */
export const RISE = 0.15;
/** The contour lines, as fractions of the tallest place. The dummy's `LEVELS`. */
export const LEVELS = [0.07, 0.16, 0.27, 0.39, 0.52, 0.66, 0.8, 0.92];
/** Cells on a side. The dummy uses 140; this is enough, and it is built once. */
const GRID = 96;

/** How long the ground takes to tip, in ms. */
export const TIP = 700;
const span = (): number => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : TIP);

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** One way the height can mean something. The words come from the data when a number has a unit. */
export interface Measure {
  id: string;
  label: string;
  unit?: string;
}

/**
 * The angle of the ground. `tipped` is how far it has tipped by now, from 0 to 1. On the way into another map it stays.
 * On the way into a page it eases off: `crossing` is 0 outside and 1 arrived.
 */
export function tiltAngle(tipped: number, map: boolean, crossing: number): number {
  if (!(tipped > 0)) return 0;
  if (map) return TILT * Math.min(1, tipped);
  const k = Number.isFinite(crossing) ? clamp(crossing, 0, 1) : 0;
  return TILT * Math.min(1, tipped) * (1 - k);
}

/**
 * Where a point stands once the ground has tipped about the horizontal through `cy`.
 * `x` is left as it is. `height` and `ground` are 0..1; `lift` is pixels at height 1 when the sine is 1.
 * `damp` scales only the rise, the way the dummy does once one is closer than the map fits.
 */
export function tiltPoint(x: number, y: number, height: number, angle: number, cy: number, lift: number, ground = 0, damp = 1): { x: number; y: number } {
  const ct = Math.cos(angle);
  const st = Math.sin(angle) * damp;
  return { x, y: cy + (y - cy) * ct - (height - ground) * lift * st };
}

/** Less rise once the field is taller on the screen than the window: things stay in the picture. */
export function heightDamp(spanPx: number, viewPx: number): number {
  if (!(spanPx > viewPx) || !(viewPx > 0)) return 1;
  return Math.pow(viewPx / spanPx, 0.62);
}

/** What hangs below, rolled into what it hangs on. `order` is parents first. Missing numbers are left out of a max. */
export function rollUp(by: ArrayLike<number>, order: ArrayLike<number>, own: ArrayLike<number>, how: 'sum' | 'max'): Float64Array {
  const n = own.length;
  const out = new Float64Array(n);
  if (how === 'sum') {
    for (let i = 0; i < n; i++) out[i] = Number.isFinite(own[i]) ? own[i]! : 0;
    for (let q = order.length - 1; q >= 0; q--) {
      const i = order[q]!;
      const p = by[i] ?? -1;
      if (p >= 0) out[p] = (out[p] ?? 0) + (out[i] ?? 0);
    }
    return out;
  }
  for (let i = 0; i < n; i++) out[i] = Number.isFinite(own[i]) ? own[i]! : Number.NaN;
  for (let q = order.length - 1; q >= 0; q--) {
    const i = order[q]!;
    const p = by[i] ?? -1;
    if (p < 0 || !Number.isFinite(out[i])) continue;
    if (!Number.isFinite(out[p]) || out[i]! > out[p]!) out[p] = out[i]!;
  }
  return out;
}

/** Stretch finite values to 0..1. A flat span, and anything that is not a number, is 0. */
export function unitRange(values: ArrayLike<number>): Float64Array {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!;
    if (!Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const out = new Float64Array(values.length);
  const span = hi - lo;
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!;
    out[i] = Number.isFinite(v) && span > 0 ? (v - lo) / span : 0;
  }
  return out;
}

/** What the height can mean here. A number is offered only when its field says a unit. */
export function measures(hasChange: boolean, hasWho: boolean, numbers: { id: string; label: string; unit: string }[]): Measure[] {
  const list: Measure[] = [{ id: 'much', label: 'how much is there' }];
  if (hasChange) list.push({ id: 'changed', label: 'what changed' });
  if (hasWho) list.push({ id: 'who', label: 'who is here' });
  for (const n of numbers) if (n.unit) list.push({ id: n.id, label: `${n.label} (${n.unit})`, unit: n.unit });
  return list;
}

/** How many people stand on each thing. `paths` are the addresses, the last one the place. None, when nobody is on the map. */
export function hereCounts(source: string, at: Map<string, number>, n: number, paths: string[][]): Float64Array | undefined {
  const own = new Float64Array(n);
  let any = 0;
  for (const path of paths) {
    const last = path.at(-1);
    if (!last) continue;
    const i = at.get(`${source}|${coded(last)}`);
    if (i === undefined) continue;
    own[i] = (own[i] ?? 0) + 1;
    any++;
  }
  return any ? own : undefined;
}

/** A height at every cell of a square, 0..1, and the world square it covers. */
export interface HeightField {
  x0: number;
  y0: number;
  cell: number;
  cols: number;
  z: Float32Array;
  any: boolean;
  /** The side of the square, in the same units as the samples. */
  size: number;
}

const blur = (s: Float32Array, g: number, rad: number, passes: number): Float32Array => {
  const t = new Float32Array(g * g);
  const wide = 2 * rad + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < g; y++) {
      let acc = 0;
      const row = y * g;
      for (let x = -rad; x < g; x++) {
        if (x + rad < g) acc += s[row + x + rad]!;
        if (x - rad - 1 >= 0) acc -= s[row + x - rad - 1]!;
        if (x >= 0) t[row + x] = acc / wide;
      }
    }
    for (let x = 0; x < g; x++) {
      let acc = 0;
      for (let y = -rad; y < g; y++) {
        if (y + rad < g) acc += t[(y + rad) * g + x]!;
        if (y - rad - 1 >= 0) acc -= t[(y - rad - 1) * g + x]!;
        if (y >= 0) s[y * g + x] = acc / wide;
      }
    }
  }
  return s;
};

/**
 * A height field from places and weights. Each weight is shared with the four cells around it, then blurred
 * the way the dummy blurs: a wide pass and a fine one, mixed, and divided by the tallest.
 */
export function heightField(samples: { x: number; y: number; v: number }[], cols = GRID): HeightField {
  const g = Math.max(8, cols);
  const empty = (): HeightField => ({ x0: 0, y0: 0, cell: 1, cols: g, z: new Float32Array(g * g), any: false, size: g });
  let xLo = Infinity;
  let yLo = Infinity;
  let xHi = -Infinity;
  let yHi = -Infinity;
  let any = false;
  for (const s of samples) {
    if (!(s.v > 0) || !Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
    any = true;
    if (s.x < xLo) xLo = s.x;
    if (s.y < yLo) yLo = s.y;
    if (s.x > xHi) xHi = s.x;
    if (s.y > yHi) yHi = s.y;
  }
  if (!any) return empty();
  const span = Math.max(xHi - xLo, yHi - yLo, 1e-6);
  const size = span * 1.16;
  const x0 = (xLo + xHi) / 2 - size / 2;
  const y0 = (yLo + yHi) / 2 - size / 2;
  const cell = size / g;
  const a = new Float32Array(g * g);
  for (const s of samples) {
    if (!(s.v > 0)) continue;
    const fx = (s.x - x0) / cell - 0.5;
    const fy = (s.y - y0) / cell - 0.5;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    if (ix < 0 || iy < 0 || ix >= g - 1 || iy >= g - 1) continue;
    const tx = fx - ix;
    const ty = fy - iy;
    const w = s.v;
    a[iy * g + ix] += w * (1 - tx) * (1 - ty);
    a[iy * g + ix + 1] += w * tx * (1 - ty);
    a[(iy + 1) * g + ix] += w * (1 - tx) * ty;
    a[(iy + 1) * g + ix + 1] += w * tx * ty;
  }
  const wide = blur(a.slice(), g, Math.max(1, Math.round(g / 16)), 3);
  const fine = blur(a.slice(), g, Math.max(1, Math.round(g / 42)), 3);
  let mw = 0;
  let mf = 0;
  for (let i = 0; i < g * g; i++) {
    if (wide[i]! > mw) mw = wide[i]!;
    if (fine[i]! > mf) mf = fine[i]!;
  }
  const z = new Float32Array(g * g);
  let m = 0;
  for (let i = 0; i < g * g; i++) {
    z[i] = 0.62 * wide[i]! / (mw || 1) + 0.38 * fine[i]! / (mf || 1);
    if (z[i]! > m) m = z[i]!;
  }
  if (m > 0) for (let i = 0; i < g * g; i++) z[i] = z[i]! / m;
  return { x0, y0, cell, cols: g, z, any: true, size };
}

/** The height at a place, between the cells. Outside the square it is the edge, as the dummy clamps. */
export function sampleAt(field: HeightField, x: number, y: number): number {
  if (!field.any) return 0;
  const g = field.cols;
  const fx = clamp((x - field.x0) / field.cell - 0.5, 0, g - 1.001);
  const fy = clamp((y - field.y0) / field.cell - 0.5, 0, g - 1.001);
  const ix = fx | 0;
  const iy = fy | 0;
  const tx = fx - ix;
  const ty = fy - iy;
  const i = iy * g + ix;
  const z = field.z;
  return (z[i]! * (1 - tx) + z[i + 1]! * tx) * (1 - ty) + (z[i + g]! * (1 - tx) + z[i + g + 1]! * tx) * ty;
}

/** One contour: the level it is, and segments as x,y,x,y in the same units as the field. */
export interface Contour {
  level: number;
  seg: Float32Array;
}

/**
 * Contour lines by marching squares, in the dummy's order of corners: top-left, top-right, bottom-right, bottom-left.
 * A vertex of a segment lies on the level.
 */
export function contours(field: HeightField, levels: readonly number[] = LEVELS): Contour[] {
  if (!field.any) return [];
  const g = field.cols;
  const z = field.z;
  const { x0, y0, cell } = field;
  const out: Contour[] = [];
  for (const lv of levels) {
    const seg: number[] = [];
    const ip = (v0: number, v1: number) => (lv - v0) / (v1 - v0);
    for (let y = 0; y < g - 1; y++) for (let x = 0; x < g - 1; x++) {
      const i = y * g + x;
      const v0 = z[i]!;
      const v1 = z[i + 1]!;
      const v2 = z[i + g + 1]!;
      const v3 = z[i + g]!;
      const c = (v0 > lv ? 1 : 0) | (v1 > lv ? 2 : 0) | (v2 > lv ? 4 : 0) | (v3 > lv ? 8 : 0);
      if (c === 0 || c === 15) continue;
      const X = x0 + (x + 0.5) * cell;
      const Y = y0 + (y + 0.5) * cell;
      const top = (): [number, number] => [X + ip(v0, v1) * cell, Y];
      const right = (): [number, number] => [X + cell, Y + ip(v1, v2) * cell];
      const bottom = (): [number, number] => [X + ip(v3, v2) * cell, Y + cell];
      const left = (): [number, number] => [X, Y + ip(v0, v3) * cell];
      const add = (p: [number, number], q: [number, number]) => { seg.push(p[0], p[1], q[0], q[1]); };
      switch (c) {
        case 1: case 14: add(left(), top()); break;
        case 2: case 13: add(top(), right()); break;
        case 3: case 12: add(left(), right()); break;
        case 4: case 11: add(right(), bottom()); break;
        case 6: case 9: add(top(), bottom()); break;
        case 7: case 8: add(left(), bottom()); break;
        case 5: add(left(), top()); add(right(), bottom()); break;
        case 10: add(top(), right()); add(left(), bottom()); break;
        default: break;
      }
    }
    if (seg.length) out.push({ level: lv, seg: Float32Array.from(seg) });
  }
  return out;
}

/** A place on the ground, and where in the window it is seen. */
export interface Grip { mx: number; my: number; x: number; y: number }
/** Where `f` is nought, nearest to `from`, looked for so far to both sides. */
function nought(f: (v: number) => number, from: number, far: number): number | undefined {
  const N = 48;
  let [up, down] = [f(from), f(from)];
  if (!up) return from;
  for (let i = 1; i <= N; i++) for (const side of [1, -1]) {
    const v = from + (side * far * i) / N;
    const now = f(v);
    const was = side > 0 ? up : down;
    if (side > 0) up = now; else down = now;
    if (was > 0 === now > 0) continue;
    let [a, b] = [v - (side * far) / N, v];
    for (let k = 0; k < 24; k++) { const c = (a + b) / 2; if (f(c) > 0 === was > 0) a = c; else b = c; }
    return (a + b) / 2;
  }
  return undefined;
}
/** Where the middle of a map has to be, so that a place on the tipped ground is seen where it is held. Undefined, when it can't be. */
export function keepAt(field: HeightField, angle: number, w: number, h: number, scale: number, grip: Grip, oy: number): { x: number; y: number } | undefined {
  const ox = grip.x - grip.mx * scale;
  const lift = field.size * scale * RISE;
  const damp = heightDamp(field.size * scale, Math.min(w, h) * 0.72);
  const top = sampleAt(field, grip.mx, grip.my);
  const seen = (o: number) => tiltPoint(0, o + grip.my * scale, top, angle, h / 2, lift, sampleAt(field, (w / 2 - ox) / scale, (h / 2 - o) / scale), damp).y - grip.y;
  const y = nought(seen, oy, h * 2);
  return y === undefined ? undefined : { x: ox, y };
}

/** What one frame needs, already in pixels, apart from the places the map worked out. */
export interface TiltView {
  w: number;
  h: number;
  ox: number;
  oy: number;
  scale: number;
  /** How far one is on the way into a thing, and the map in there, when there is one. */
  crossing: number;
  next?: { m: Drawing; ox: number; oy: number; scale: number };
  show: boolean;
  sx: Float64Array;
  sy: Float64Array;
  ey: Float64Array;
  middle?: { x: number; y: number; r: number };
  colour: string;
}

const pathsOf = (t: Tree | null): string[][] => {
  const out: string[][] = [];
  for (const w of t?.[3] ?? []) {
    if (w[0] !== 'WHO') continue;
    const path = (part(w, 'PATH')?.[3] ?? []).map((v) => String(v[1]));
    if (path.length) out.push(path);
  }
  return out;
};

/**
 * The button, the key, and the ground drawn under the things. The wish to be tilted is kept here, for every map
 * one goes into. It is not written into a tree.
 */
export class Tilt {
  private box: HTMLElement;
  private wanted = false;
  /** The movement of the ground: from how far tipped, and since when. */
  private from = 0;
  private since = -Infinity;
  /** Which height is showing. `T` from flat always comes back to how much is there. */
  private measure = 'much';
  private painted = '';
  private offered?: { m: Drawing; hasChange: boolean; numbers: { id: string; label: string; unit: string }[] };
  /** Whether somebody was at a thing of the map when it was drawn last. */
  private peopled = false;
  /** The grounds that are built: of the map one is in, and of the one that one goes to. */
  private made: { m: Drawing; measure: string; places: number; field: HeightField; lines: Contour[] }[] = [];

  /** The ground as it was last drawn, while it is tipped. */
  private last?: { m: Drawing; view: TiltView; field: HeightField; angle: number };

  constructor(host: HTMLElement, private plane: { current: string; currentPath: string[]; chosen?: string; moving: boolean; where(id: string): unknown; turn(path: string[]): void }, private world: Levels, private redraw: () => void) {
    this.box = document.createElement('div');
    this.box.className = 'map-tilt';
    this.box.hidden = true;
    host.append(this.box);
    const stop = (e: Event) => e.stopPropagation();
    this.box.addEventListener('pointerdown', stop);
    this.box.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      if (!b || !this.box.contains(b)) return;
      if (b.dataset.tilt) this.toggle();
      else if (b.dataset.measure) { this.measure = b.dataset.measure; this.tip(true); }
    });
    addEventListener('wheel', (e) => { if (e.target instanceof Element && e.target.closest('.map-tilt')) e.stopImmediatePropagation(); }, { capture: true });
    addEventListener('keydown', this.onKey, true);
    addEventListener('pointerover', (e) => {
      const t = e.target instanceof Element ? e.target.closest('button') : null;
      if (t?.title.includes('(T)')) t.title = t.title.replace('(T)', '(Y)');
    });
  }

  /** The control goes away with the map. The wish to be tilted stays. */
  hide(): void {
    this.box.hidden = true;
  }

  /**
   * Draw the ground, then stand the things on it by rewriting their screen y. Screen x is not written.
   * While the ground is flat this does no work beyond noticing the button, and the button is written
   * only when it changes, so a map of thousands stays as fast.
   */
  lay(ctx: CanvasRenderingContext2D, m: Drawing, view: TiltView): void {
    const tipped = this.tipped();
    if (tipped !== (this.wanted ? 1 : 0)) this.redraw();
    const angle = tiltAngle(tipped, Boolean(view.next), view.crossing);
    let offers: Measure[] | undefined;
    if (this.wanted && (angle > 0.01 || view.show)) {
      offers = this.offersFor(m);
      if (angle > 0.01 && !offers.some((o) => o.id === this.measure)) this.measure = 'much';
    }
    if (view.show) {
      if (this.box.hidden) this.box.hidden = false;
      this.paint(offers);
    } else if (!this.box.hidden) this.box.hidden = true;
    this.last = undefined;
    if (angle < 0.001 || !(view.scale > 0)) return;
    const next = view.next && view.next.scale > 0 ? view.next : undefined;
    const built = this.built(m, next?.m);
    this.drawLines(ctx, view, built.field, built.lines, angle, next ? 1 - view.crossing : 1);
    const inner = next && this.built(next.m, m);
    if (next && inner) this.drawLines(ctx, { ...view, ...next }, inner.field, inner.lines, angle, view.crossing);
    this.stand(m, view, built.field, angle, next && inner ? { m: next.m, view: { ...view, ...next }, field: inner.field } : undefined);
    this.last = { m, view, field: built.field, angle };
  }

  /** Whether the ground is tipped now. */
  get tips(): boolean { return this.last !== undefined; }
  /** What the pointer is on: a thing, or else the ground there. Undefined while the ground is flat. */
  grip(x: number, y: number): Grip | undefined {
    if (!this.last) return undefined;
    const { m, view, field, angle } = this.last;
    let [best, far] = [-1, Infinity];
    for (let i = 0; i < m.things.length; i++) {
      const r = m.r[i]! * view.scale;
      const d = Math.hypot(view.sx[i]! - x, view.sy[i]! - y);
      if (r < view.h / 2 && d < Math.max(12, r) && d < far) [best, far] = [i, d];
    }
    if (best >= 0) return { mx: m.x[best]!, my: m.y[best]!, x: view.sx[best]!, y: view.sy[best]! };
    const mx = (x - view.ox) / view.scale;
    const onto = this.onto(view, field, angle);
    const my = nought((v) => onto(view.oy + v * view.scale, mx, v) - y, (y - view.oy) / view.scale, (view.h * 2) / view.scale);
    return my === undefined ? undefined : { mx, my, x, y };
  }
  /** Where the middle of the map has to be at another scale, so that what is held stays where it is in the window. */
  keep(grip: Grip, scale: number, oy: number): { x: number; y: number } | undefined {
    return this.last && keepAt(this.last.field, this.last.angle, this.last.view.w, this.last.view.h, scale, grip, oy);
  }

  private toggle(): void {
    if (!this.wanted) this.measure = 'much';
    this.tip(!this.wanted);
  }
  /** Tip it or lay it flat, from where it is by now. */
  private tip(on: boolean): void {
    if (on !== this.wanted) (this.from = this.tipped()), (this.since = performance.now()), (this.wanted = on);
    this.redraw();
  }
  private tipped(): number {
    const to = this.wanted ? 1 : 0;
    return this.from + (to - this.from) * ease((performance.now() - this.since) / span());
  }

  private onKey = (e: KeyboardEvent): void => {
    if (!e.key || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const k = e.key.toLowerCase();
    if (k !== 't' && k !== 'y') return;
    const typing = e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable || n.getAttribute('role') === 'tree'));
    if (typing || document.querySelector('dialog[open], :popover-open')) return;
    if (k === 't') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (this.world.map(this.plane.current)) this.toggle();
      return;
    }
    if (this.plane.moving || !this.plane.chosen || !this.plane.where(this.plane.chosen)) return;
    if (this.world.label(this.plane.chosen).look !== 'card') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.plane.turn([...this.plane.currentPath, this.plane.chosen]);
  };

  private paint(offers: Measure[] | undefined): void {
    const key = `${this.wanted}|${this.measure}|${offers?.map((o) => o.id).join('\n') ?? ''}`;
    if (key === this.painted) return;
    this.painted = key;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'tilt';
    toggle.dataset.tilt = '1';
    toggle.textContent = 'Tilt';
    toggle.title = 'Tilt the ground (T)';
    toggle.setAttribute('aria-pressed', String(this.wanted));
    toggle.setAttribute('aria-keyshortcuts', 'T');
    const kids: Node[] = [toggle];
    if (offers && this.wanted) {
      const group = document.createElement('div');
      group.setAttribute('role', 'radiogroup');
      group.setAttribute('aria-label', 'What the height means');
      for (const o of offers) {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.measure = o.id;
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(o.id === this.measure));
        b.textContent = o.label;
        if (o.id === this.measure) b.className = 'on';
        group.append(b);
      }
      kids.push(group);
    }
    // The one that was pressed by a key is made anew: the keys stay on it.
    const had = this.box.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset : undefined;
    this.box.replaceChildren(...kids);
    if (had) [...this.box.querySelectorAll('button')].find((b) => b.dataset.tilt === had.tilt && b.dataset.measure === had.measure)?.focus({ preventScroll: true });
  }

  private source(m: Drawing): string | undefined {
    const id = m.things[0]?.id;
    return id ? split(id).source : undefined;
  }

  private offersFor(m: Drawing): Measure[] {
    const source = this.source(m);
    // Of thousands of things these are asked for once. Who is here is asked each time: somebody may come while one looks.
    if (this.offered?.m !== m) this.offered = { m, hasChange: this.anyAt(m), numbers: source ? this.numbers(source) : [] };
    this.peopled = this.anyHere(m);
    return measures(this.offered.hasChange, this.peopled, this.offered.numbers);
  }
  private anyHere(m: Drawing): boolean {
    const source = this.source(m);
    return source !== undefined && pathsOf(this.world.tree(`${source}|around:`)).some((path) => m.at.has(`${source}|${coded(path.at(-1)!)}`));
  }
  /** Somebody came, moved or went. The map is drawn again only when that is another choice. */
  around(): void {
    const m = this.wanted ? this.offered?.m : undefined;
    if (m && this.anyHere(m) !== this.peopled) this.redraw();
  }

  /** The first time something was written is enough to offer “what changed”. */
  private anyAt(m: Drawing): boolean {
    for (let i = 0; i < m.things.length; i++) {
      const at = textOf(this.world.tree(m.things[i]!.id) ?? ['', null, false, []], 'AT');
      if (at && Number.isFinite(Date.parse(at))) return true;
    }
    return false;
  }

  /** A number of a kind, one for each field the data says has a unit. No kind is named here. */
  private numbers(source: string): { id: string; label: string; unit: string }[] {
    const space = this.world.about(source, '');
    const out: { id: string; label: string; unit: string }[] = [];
    for (const g of space?.inside ?? []) {
      const d = this.world.about(source, g.name);
      const fields = d?.each?.fields ?? d?.fields ?? [];
      for (const f of fields) if (f.type === 'number' && f.unit) out.push({ id: `${g.name}\t${f.name}`, label: `${g.label} ${f.label}`, unit: f.unit });
    }
    return out;
  }

  private placesOf(m: Drawing): number {
    let s = m.things.length | 0;
    for (let i = 0; i < m.x.length; i++) s = Math.imul(s, 16777619) ^ (Math.round(m.x[i]! * 1000) + Math.imul(Math.round(m.y[i]! * 1000), 13));
    return s;
  }

  private built(m: Drawing, other?: Drawing): { field: HeightField; lines: Contour[] } {
    const places = this.placesOf(m);
    const had = this.made.find((g) => g.m === m && g.measure === this.measure && g.places === places);
    if (had) return had;
    const field = heightField(this.samples(m));
    const lines = contours(field);
    const ground = { m, measure: this.measure, places, field, lines };
    this.made = [ground, ...this.made.filter((g) => g.m !== m && g.m === other)];
    return ground;
  }

  private samples(m: Drawing): { x: number; y: number; v: number }[] {
    const n = m.things.length;
    const w = new Float64Array(n);
    if (this.measure === 'changed') {
      const times = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const at = textOf(this.world.tree(m.things[i]!.id) ?? ['', null, false, []], 'AT');
        const t = at ? Date.parse(at) : Number.NaN;
        times[i] = Number.isFinite(t) ? t : Number.NaN;
      }
      const u = unitRange(rollUp(m.by, m.order, times, 'max'));
      for (let i = 0; i < n; i++) w[i] = u[i]!;
    } else if (this.measure === 'who') {
      const source = this.source(m);
      const own = source ? hereCounts(source, m.at, n, pathsOf(this.world.tree(`${source}|around:`))) : undefined;
      if (own) {
        const u = rollUp(m.by, m.order, own, 'sum');
        for (let i = 0; i < n; i++) w[i] = u[i]!;
      }
    } else if (this.measure.includes('\t')) {
      const [kind, field] = this.measure.split('\t');
      for (let i = 0; i < n; i++) w[i] = this.amount(m.things[i]!.id, kind!, field!);
    } else {
      w.fill(1);
    }
    const out: { x: number; y: number; v: number }[] = [];
    for (let i = 0; i < n; i++) if (w[i]! > 0) out.push({ x: m.x[i]!, y: m.y[i]!, v: w[i]! });
    return out;
  }

  private amount(id: string, kind: string, field: string): number {
    const t = this.world.tree(id);
    if (!t || textOf(t, 'OF') !== kind) return 0;
    const v = Number(textOf(t, field));
    return Number.isFinite(v) ? Math.max(0, v) : 0;
  }

  private drawLines(ctx: CanvasRenderingContext2D, view: TiltView, field: HeightField, lines: Contour[], angle: number, strength: number): void {
    if (!lines.length || strength < 0.02) return;
    const { ox, oy, scale, w, h, colour } = view;
    const cy = h / 2;
    const lift = field.size * scale * RISE;
    const damp = heightDamp(field.size * scale, Math.min(w, h) * 0.72);
    const ground = sampleAt(field, (w / 2 - ox) / scale, (h / 2 - oy) / scale);
    const fade = (Math.sin(angle) / Math.sin(TILT)) * strength;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = colour;
    for (const line of lines) {
      ctx.beginPath();
      const seg = line.seg;
      for (let i = 0; i < seg.length; i += 4) {
        const a = tiltPoint(ox + seg[i]! * scale, oy + seg[i + 1]! * scale, line.level, angle, cy, lift, ground, damp);
        const b = tiltPoint(ox + seg[i + 2]! * scale, oy + seg[i + 3]! * scale, line.level, angle, cy, lift, ground, damp);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.globalAlpha = fade * 0.06;
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.globalAlpha = fade * (0.22 + 0.5 * line.level);
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Where a point of the map stands on its ground, from where it would be on the flat one. */
  private onto(view: TiltView, field: HeightField, angle: number): (y: number, mx: number, my: number) => number {
    const { ox, oy, scale, w, h } = view;
    const lift = field.size * scale * RISE;
    const damp = heightDamp(field.size * scale, Math.min(w, h) * 0.72);
    const ground = sampleAt(field, (w / 2 - ox) / scale, (h / 2 - oy) / scale);
    return (y, mx, my) => tiltPoint(0, y, sampleAt(field, mx, my), angle, h / 2, lift, ground, damp).y;
  }
  /** Stand each thing on the ground under it. Only y is written. What is in both maps goes over from one ground to the other. */
  private stand(m: Drawing, view: TiltView, field: HeightField, angle: number, next?: { m: Drawing; view: TiltView; field: HeightField }): void {
    const { sy, ey, crossing: k } = view;
    const here = this.onto(view, field, angle);
    const there = next && this.onto(next.view, next.field, angle);
    for (let i = 0; i < m.things.length; i++) {
      const j = next?.m.at.get(m.things[i]!.id);
      const [s, e] = [sy[i]!, ey[i]!];
      sy[i] = here(s, m.x[i]!, m.y[i]!);
      ey[i] = here(e, m.cx[i]!, m.cy[i]!);
      if (j === undefined) continue;
      sy[i]! += (there!(s, next!.m.x[j]!, next!.m.y[j]!) - sy[i]!) * k;
      ey[i]! += (there!(e, next!.m.cx[j]!, next!.m.cy[j]!) - ey[i]!) * k;
    }
    if (view.middle && m.middle) view.middle.y = here(view.middle.y, m.middle.x, m.middle.y);
  }
}
