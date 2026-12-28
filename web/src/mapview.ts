/**
 * Draws a level that is a map (`map.ts`): the points, orbs and lines on one canvas under the page, in what the camera of the plane sees.
 * A few hundred things as pieces of the page can be moved smoothly, thousands can not; a canvas draws them all in a few ms. Those one is
 * near to are pieces of the page: they can be read, pressed and reached by whoever does not see the canvas. They stand in pixels of
 * the window and not in the plane, which is drawn hundreds of times bigger here, so that their letters are as sharp as ever.
 *
 * Going in: the body one goes into grows until it is the window, the ring of its flow opens to the edge, and what is outside goes past.
 * Then the level that is in it is there, the same as from any other arrangement.
 */
import { icon } from './icon';
import type { Drawing, Levels } from './levels';
import { tintOf } from './look';
import { BANDS } from './map';
import { el } from './panel';
import type { Plane } from './plane';

const TAU = Math.PI * 2;
/** From so many pixels between two of them a point is a card, and an orb of this radius has its words in it. */
const CARD = 96;
const ORB = 42;
/** So many are pieces of the page at once. */
const NEAR = 48;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const soft = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface Colours { bands: string[]; tints: Map<string, string>; text: string; dim: string; line: string; ground: string; flow: string; font: string }

export class MapView {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private near = el('div', 'map-near');
  private tip = el('div', 'map-tip');
  /** What moves by the keys is said here. */
  private told = el('div', 'map-told');
  private cards = new Map<number, HTMLElement>();
  private w = 0;
  private h = 0;
  private colours?: Colours;
  private level?: { path: string[]; map: Drawing };
  /** The way the camera is on. */
  private bound?: string[];
  private hover = -1;
  private due = 0;
  /** Of each thing where it is on the screen, and how much of it is still there. */
  private sx = new Float64Array(0);
  private sy = new Float64Array(0);
  private al = new Float32Array(0);
  /** How long the last pictures took to draw, for who measures it. */
  readonly took: number[] = [];

  constructor(private host: HTMLElement, private plane: Plane, private world: Levels, private choose: (id?: string) => void) {
    this.canvas.className = 'map';
    this.canvas.setAttribute('aria-hidden', 'true');
    host.prepend(this.canvas);
    host.append(this.near, this.tip, this.told);
    this.told.setAttribute('role', 'status');
    this.near.setAttribute('role', 'group');
    this.near.tabIndex = 0;
    this.tip.hidden = this.near.hidden = true;
    new ResizeObserver(() => { this.size(); this.draw(); }).observe(host);
    this.size();
    plane.listeners.camera.add(() => this.draw());
    plane.listeners.drawn.add(() => this.soon());
    plane.listeners.path.add(() => { this.bound = undefined; if (this.on) this.world.board(this.plane.current).heard.add(this.again); this.draw(); });
    plane.listeners.bound.add((path) => { this.bound = path; this.tip.hidden = true; });
    plane.listeners.moving.add((on) => { if (!on) this.soon(); });
    host.addEventListener('pointermove', this.move);
    host.addEventListener('pointerleave', () => { this.hover = -1; this.tip.hidden = true; });
    addEventListener('keydown', this.key);
    const fresh = () => { this.colours = undefined; this.soon(); };
    new MutationObserver(fresh).observe(document.documentElement, { attributes: true });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', fresh);
    void document.fonts?.ready.then(fresh);
  }
  private again = (): void => this.soon();
  /** Something else is chosen, or filtered: once, with the next picture. */
  soon(): void {
    this.due ||= requestAnimationFrame(() => { this.due = 0; this.draw(); });
  }
  /** Whether the level one is at is a map. */
  get on(): boolean {
    return Boolean(this.world.map(this.plane.current));
  }
  /** What is drawn at a point of the window, for a press. */
  idAt(x: number, y: number): string | undefined {
    if (!this.on || this.plane.moving) return undefined;
    const i = this.pick(x, y);
    return i < 0 ? undefined : this.level!.map.things[i]!.id;
  }

  private size(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    const dpr = Math.min(2, devicePixelRatio || 1);
    [this.w, this.h] = [w, h];
    [this.canvas.width, this.canvas.height] = [w * dpr, h * dpr];
  }
  /** The colours are those of the theme: a canvas has to be told. */
  private look(): Colours {
    if (this.colours) return this.colours;
    const probe = el('i');
    this.host.append(probe);
    const of = (value: string, tint?: string) => { if (tint) probe.dataset.tint = tint; probe.style.color = value; return getComputedStyle(probe).color; };
    const tints = new Map(['moss', 'gold', 'clay', 'water', 'lilac', 'rose'].map((t) => [t, of('var(--h)', t)]));
    delete probe.dataset.tint;
    const ground = of('var(--we-role-ground)');
    const colours = {
      tints, ground, text: of('var(--we-role-text)'), dim: of('var(--dim)'), line: of('var(--we-role-text-faint)'), flow: of('var(--we-role-place-lilac)'), font: getComputedStyle(this.host).fontFamily,
      bands: ['var(--map-done)', 'var(--map-nearly)', 'var(--map-way)', 'var(--map-not)', 'var(--we-role-text-faint)'].map((v) => of(v)),
    };
    probe.remove();
    return (this.colours = colours);
  }

  /** The circle the plane has for a level, with its name, is not in the picture while the map is. */
  private cover(on: boolean): void {
    if (this.plane.el.classList.contains('mapped') !== on) this.plane.el.classList.toggle('mapped', on);
  }

  // ---- drawing ----

  /** The map one is in, or goes to, or has just left: the deepest one on the way. */
  private find(): { path: string[]; map: Drawing } | undefined {
    for (const path of [this.plane.currentPath, ...(this.bound && this.plane.moving ? [this.bound] : [])]) for (let n = path.length; n > 1; n--) {
      const map = this.world.map(path[n - 1]!);
      if (map) return { path: path.slice(0, n), map };
    }
    return undefined;
  }
  private draw(): void {
    const t0 = performance.now();
    const { ctx } = this;
    const it = this.find();
    const here = it && it.path.at(-1) === this.plane.current;
    if (!it || (!here && !this.plane.moving)) {
      // The one who has just gone in sees the edge a moment longer, while the level comes.
      if (this.level) this.canvas.classList.add('gone'), (this.level = undefined), this.clear();
      this.cover(false);
      return;
    }
    if (this.canvas.classList.contains('gone')) this.canvas.classList.remove('gone');
    this.level = it;
    const m = it.map;
    this.cover(Boolean(here) && this.plane.seen(it.path).k > 0.8);
    const n = m.things.length;
    if (this.sx.length < n) (this.sx = new Float64Array(n)), (this.sy = new Float64Array(n)), (this.al = new Float32Array(n));
    const [{ sx, sy, al }, c] = [this, this.look()];
    const at = this.plane.seen(it.path);
    const S = this.plane.span * at.k;
    // On the way to it or away from it, as a level among others.
    const rest = this.plane.span;
    const whole = here ? 1 : it.path.length > this.plane.currentPath.length || (this.bound && it.path.length > this.bound.length) ? soft(0.35, 0.85, (S / rest)) : 1;
    // Which one is gone into, and how far.
    const longer = this.plane.currentPath.length > it.path.length ? this.plane.currentPath : this.bound && this.bound.length > it.path.length ? this.bound : undefined;
    const into = longer && longer.slice(0, it.path.length).join('/') === it.path.join('/') ? (m.at.get(longer[it.path.length]!) ?? -1) : -1;
    const half = (this.world.field.h * this.world.field.px) / 2;
    const ke = into >= 0 ? soft(0.42, 0.97, (this.world.bodyOf(m, into) * S) / half) : 0;
    const [ix, iy] = into >= 0 ? [at.x + m.x[into]! * S, at.y + m.y[into]! * S] : [0, 0];
    const out = this.world.siftedOut(it.path.at(-1)!);
    for (let i = 0; i < n; i++) {
      let [x, y] = [at.x + m.x[i]! * S, at.y + m.y[i]! * S];
      let a = whole;
      if (ke > 0 && i !== into) (x = ix + (x - ix) * (1 + 1.3 * ke)), (y = iy + (y - iy) * (1 + 1.3 * ke)), (a *= 1 - ke);
      if (out?.[i]) a *= 0.13;
      (sx[i] = x), (sy[i] = y), (al[i] = a);
    }
    const dpr = this.canvas.width / Math.max(1, this.w);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    const inside = (i: number, r: number) => sx[i]! + r > 0 && sx[i]! - r < this.w && sy[i]! + r > 0 && sy[i]! - r < this.h;
    this.lines(m, S, at, whole * (1 - ke), c);
    if (m.middle) this.middle(m, S, at, whole * (1 - ke), c);
    // Points first, many of one colour at once; then the orbs over the lines that lead to them.
    const slot = m.unit * 7.6 * S;
    const point = Math.min(m.unit * 2.6 * S, slot * 0.4);
    const orbs: number[] = [];
    const cardly = soft(CARD, CARD * 1.35, slot);
    if (cardly < 1) {
      const by = new Map<string, number[]>();
      for (let i = 0; i < n; i++) {
        if (m.below[i]) continue;
        if (al[i]! < 0.02 || !inside(i, point)) continue;
        const key = `${m.things[i]!.band} ${al[i]!.toFixed(2)}`;
        const had = by.get(key);
        if (had) had.push(i); else by.set(key, [i]);
      }
      const r = Math.max(0.9, point);
      for (const [key, list] of by) {
        const [band, a] = key.split(' ').map(Number) as [number, number];
        ctx.beginPath();
        for (const i of list) ctx.moveTo(sx[i]! + r, sy[i]!), ctx.arc(sx[i]!, sy[i]!, r, 0, TAU);
        ctx.fillStyle = c.bands[band]!;
        ctx.globalAlpha = a * (1 - cardly);
        ctx.fill();
        // Nearer one sees of which kind it is.
        if (r > 4.5) for (const i of list) { ctx.beginPath(); ctx.arc(sx[i]!, sy[i]!, r + 1.6, 0, TAU); ctx.strokeStyle = c.tints.get(tintOf(m.things[i]!.tint))!; ctx.lineWidth = 1.4; ctx.globalAlpha = a * soft(4.5, 9, r) * (1 - cardly); ctx.stroke(); }
      }
    }
    for (let i = 0; i < n; i++) if (m.below[i] && al[i]! > 0.02) orbs.push(i);
    for (const i of orbs) if (inside(i, Math.max(m.reach[i]! * S, m.r[i]! * S) + 40) || i === into) this.orb(m, i, S, c, i === into ? ke : 0);
    ctx.globalAlpha = 1;
    const chosen = this.plane.chosen === undefined ? undefined : m.at.get(this.plane.chosen);
    for (const [i, colour, wide] of [[this.hover, c.text, 1.4], [chosen ?? -1, c.bands[0]!, 2.4]] as [number, string, number][]) if (i >= 0 && i < n && al[i]! > 0.4 && ke === 0 && !this.cards.has(i)) {
      ctx.beginPath();
      ctx.arc(sx[i]!, sy[i]!, Math.max(3, m.below[i] ? m.r[i]! * S : point) + 5, 0, TAU);
      ctx.strokeStyle = colour; ctx.lineWidth = wide; ctx.stroke();
    }
    this.names(m, orbs, S, at, c, ke);
    this.pieces(m, S, slot, here && ke === 0 ? chosen : undefined, Boolean(here) && whole === 1);
    ctx.globalAlpha = 1;
    this.took.push(performance.now() - t0);
    if (this.took.length > 600) this.took.shift();
  }
  private lines(m: Drawing, S: number, at: { x: number; y: number }, a: number, c: Colours): void {
    if (a < 0.02) return;
    const { ctx, sx, sy, al } = this;
    ctx.beginPath();
    const [mx, my] = m.middle ? [at.x + m.middle.x * S, at.y + m.middle.y * S] : [0, 0];
    const slot = m.unit * 7.6 * S;
    for (let i = 0; i < m.things.length; i++) {
      const p = m.by[i]!;
      // A point stands close to its own: a line to each would only make it grey. Near by one sees them.
      if ((!m.below[i] && slot < 34) || (p < 0 && !m.middle)) continue;
      const [x, y] = p < 0 ? [mx, my] : [sx[p]!, sy[p]!];
      if (al[i]! < 0.4 || Math.max(x, sx[i]!) < 0 || Math.min(x, sx[i]!) > this.w || Math.max(y, sy[i]!) < 0 || Math.min(y, sy[i]!) > this.h) continue;
      ctx.moveTo(x, y);
      ctx.lineTo(sx[i]!, sy[i]!);
    }
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.34 * a;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  /** What everything here hangs on: the level itself. */
  private middle(m: Drawing, S: number, at: { x: number; y: number }, a: number, c: Colours): void {
    const { ctx } = this;
    const [x, y, r] = [at.x + m.middle!.x * S, at.y + m.middle!.y * S, m.middle!.r * S];
    if (a < 0.02 || x + r < 0 || x - r > this.w || y + r < 0 || y - r > this.h) return;
    ctx.globalAlpha = a;
    this.ball(x, y, r, c, c.tints.get('water')!);
    const sum = [0, 0, 0, 0, 0];
    for (const i of m.tops) for (let b = 0; b < 5; b++) sum[b]! += m.sums[i * 5 + b]!;
    this.share(x, y, r, sum, c, a * (1 - soft(120, 260, r)));
    this.words(`${m.name.charAt(0).toUpperCase()}${m.name.slice(1)}`, x, y, r, c, a * (r > 16 ? 1 : 0));
  }
  /** Canvas has no way to mix a colour with the ground: it is painted over it, a little. */
  private ball(x: number, y: number, r: number, c: Colours, colour: string): void {
    const { ctx } = this;
    const a = ctx.globalAlpha;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = c.ground;
    ctx.fill();
    ctx.globalAlpha = a * mix(0.42, 0.13, soft(40, 260, r));
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.globalAlpha = a;
  }
  /** How all that hangs below stands: so the one above and those below never say different things. */
  private share(x: number, y: number, r: number, sum: number[], c: Colours, a: number): void {
    const all = sum.reduce((p, q) => p + q, 0);
    if (!all || a < 0.02 || r < 3.5) return;
    const { ctx } = this;
    const wide = clamp(r * 0.13, 1.6, 5.5);
    ctx.lineWidth = wide;
    ctx.globalAlpha = a;
    let from = -Math.PI / 2;
    sum.forEach((k, b) => {
      if (!k) return;
      const turn = (TAU * k) / all;
      ctx.beginPath();
      ctx.arc(x, y, r + wide / 2, from, from + Math.max(0.02, turn - (r > 9 && turn < TAU ? 0.05 : 0)));
      ctx.strokeStyle = c.bands[b]!;
      ctx.stroke();
      from += turn;
    });
  }
  private orb(m: Drawing, i: number, S: number, c: Colours, ke: number): void {
    const { ctx } = this;
    const [x, y, a, r, it] = [this.sx[i]!, this.sy[i]!, this.al[i]!, m.r[i]! * S, m.things[i]!];
    if (r < 0.8) return;
    ctx.globalAlpha = a * (1 - ke);
    this.ball(x, y, r, c, c.tints.get(tintOf(it.tint))!);
    this.share(x, y, r, Array.from(m.sums.subarray(i * 5, i * 5 + 5)), c, a * (1 - soft(130, 240, r)) * (1 - ke));
    // The ring of its flow: close round it from far, round all that hangs on it from near, and at the edge of the window when one is in.
    if (!it.run) return;
    const reach = m.reach[i]! * S;
    const seen = it.run.agreed ? 1 : soft(170, 260, reach);
    if (seen < 0.02 && ke === 0) return;
    const k = soft(110, 260, reach);
    const tight = r + clamp(r * 0.35, 4, 11);
    const R = mix(tight, reach, k);
    const p = m.by[i]!;
    const [px, py] = p >= 0 ? [m.x[p]!, m.y[p]!] : m.middle ? [m.middle.x, m.middle.y] : [m.x[i]!, m.y[i]! - 1];
    // Its middle goes from itself to the middle of all that hangs on it.
    const [rx, ry] = [mix(x, x + (m.cx[i]! - m.x[i]!) * S, k), mix(y, y + (m.cy[i]! - m.y[i]!) * S, k)];
    this.flow(mix(rx, this.w / 2, ke), mix(ry, this.h / 2 + 26, ke), mix(R, this.w / 2 - 26, ke), mix(R, this.h / 2 - 56, ke), it.run, Math.atan2(py - m.cy[i]!, px - m.cx[i]!), a * Math.max(seen, ke) * (1 - 0.35 * k * (1 - ke)), c);
  }
  /**
   * A flow as a ring: a dot for each step, what is behind is a whole line and what is ahead a dashed one, with a gate before the last.
   * Who has agreed stands at the gate. It is open to the side of what it hangs on.
   */
  private flow(x: number, y: number, R: number, ry: number, run: NonNullable<Drawing['things'][number]['run']>, to: number, a: number, c: Colours): void {
    const { ctx } = this;
    const n = run.steps.length;
    const open = 0.055 * TAU;
    const wide = clamp(R * 0.05, 1.6, R > 260 ? 3 : 4.6);
    const angle = (u: number) => to + open + (TAU - 2 * open) * u;
    const spot = (u: number): [number, number] => [x + R * Math.cos(angle(u)), y + ry * Math.sin(angle(u))];
    const arc = (u: number, v: number) => { ctx.beginPath(); ctx.ellipse(x, y, R, ry, 0, angle(u), angle(v)); ctx.stroke(); };
    const now = (run.at + 0.5) / n;
    const small = R < 24;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = c.flow;
    ctx.globalAlpha = a * (small ? 0.35 : 0.6);
    ctx.lineWidth = wide * 0.6;
    if (!small) ctx.setLineDash([wide, wide * 2]);
    arc(now, 1);
    ctx.setLineDash([]);
    ctx.globalAlpha = a * 0.16;
    ctx.lineWidth = wide * 3;
    arc(0, now);
    ctx.globalAlpha = a;
    ctx.lineWidth = wide;
    arc(0, now);
    if (!small) {
      const g = (n - 1) / n - Math.min(0.035, 0.16 / n);
      const [gx, gy] = spot(g);
      const [nx, ny] = [Math.cos(angle(g)), Math.sin(angle(g))];
      ctx.strokeStyle = c.text;
      ctx.lineWidth = wide * 0.85;
      ctx.beginPath();
      ctx.moveTo(gx - nx * wide * 2.4, gy - ny * wide * 2.4);
      ctx.lineTo(gx + nx * wide * 2.4, gy + ny * wide * 2.4);
      ctx.stroke();
      for (let k = 0; k < n; k++) {
        const [qx, qy] = spot(k / n);
        ctx.beginPath();
        ctx.arc(qx, qy, wide * (k === run.at ? 1.45 : 1.15), 0, TAU);
        ctx.fillStyle = k < run.at ? c.flow : c.ground;
        ctx.fill();
        ctx.strokeStyle = k === run.at ? c.text : c.flow;
        ctx.lineWidth = wide * 0.45;
        ctx.stroke();
      }
      const face = clamp(wide * 1.5, 3.2, 8);
      if (run.needs > 1) for (let k = 0; k < Math.min(5, run.needs); k++) {
        const far = wide * 2.4 + 3 + face + k * face * 2.3;
        ctx.beginPath();
        ctx.arc(gx + nx * far, gy + ny * far, face, 0, TAU);
        ctx.fillStyle = k < run.agreed ? c.flow : c.ground;
        ctx.fill();
        ctx.strokeStyle = c.flow;
        ctx.lineWidth = 1.4;
        ctx.setLineDash(k < run.agreed ? [] : [2.5, 2.5]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const named = soft(120, 170, Math.min(R, ry));
      if (named > 0) run.steps.forEach((s, k) => {
        const [cs, sn] = [Math.cos(angle(k / n)), Math.sin(angle(k / n))];
        const [qx, qy] = spot(k / n);
        const side = R > this.w * 0.42 ? -1 : 1;
        ctx.globalAlpha = a * named;
        ctx.fillStyle = k === run.at ? c.text : c.dim;
        ctx.font = `${k === run.at ? 700 : 600} 12px ${c.font}`;
        ctx.textAlign = Math.abs(cs) < 0.3 ? 'center' : cs * side > 0 ? 'left' : 'right';
        ctx.textBaseline = Math.abs(sn) < 0.3 ? 'middle' : sn * side > 0 ? 'top' : 'bottom';
        this.halo(s, qx + cs * side * 13, qy + sn * side * 13, c);
      });
    }
    ctx.restore();
  }
  private halo(text: string, x: number, y: number, c: Colours): void {
    const { ctx } = this;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = c.ground;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }
  private wrapped = new Map<string, string[]>();
  private wrap(text: string, font: string, wide: number, most: number): string[] {
    const w = Math.max(40, Math.round(wide / 12) * 12);
    const key = `${font} ${w} ${most} ${text}`;
    let out = this.wrapped.get(key);
    if (out) return out;
    if (this.wrapped.size > 4000) this.wrapped.clear();
    this.ctx.font = font;
    out = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (!line || this.ctx.measureText(next).width <= w) line = next;
      else out.push(line), (line = word);
    }
    out.push(line);
    if (out.length > most) (out = out.slice(0, most)), (out[most - 1] = `${out[most - 1]!.replace(/\s*\S{0,3}$/, '')}…`);
    this.wrapped.set(key, out);
    return out;
  }
  /** What stands in an orb that is no piece of the page. */
  private words(text: string, x: number, y: number, r: number, c: Colours, a: number): void {
    if (a < 0.02) return;
    const size = clamp(r * 0.2, 11, 20);
    const font = `700 ${size}px ${c.font}`;
    const lines = this.wrap(text, font, Math.max(74, r * 1.55), 3);
    const { ctx } = this;
    ctx.globalAlpha = a;
    ctx.fillStyle = c.text;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, k) => this.halo(l, x, y + (k - (lines.length - 1) / 2) * size * 1.2, c));
  }
  /** The names of those one is near enough to: outward from what they hang on, and none over another one. */
  private names(m: Drawing, orbs: number[], S: number, at: { x: number; y: number }, c: Colours, ke: number): void {
    if (ke > 0.6) return;
    const { ctx } = this;
    const taken: [number, number, number, number][] = [];
    const [size, line] = [12, 14.5];
    // The big ones first: when there is room for one name only it is theirs.
    const list = orbs.filter((i) => m.r[i]! * S < ORB && m.r[i]! * S > 4 && this.sx[i]! > -150 && this.sx[i]! < this.w + 150 && this.sy[i]! > 40 && this.sy[i]! < this.h + 40).sort((a, b) => m.r[b]! - m.r[a]! || a - b).slice(0, 90);
    for (const i of list) {
      const p = m.by[i]!;
      const first = p < 0 || (!m.middle && p === m.tops[0]);
      let seen = first ? 1 : soft(190, 270, (p >= 0 ? m.reach[p]! : 1) * S);
      if (seen < 0.05) continue;
      const [ox, oy] = p >= 0 ? [m.x[p]!, m.y[p]!] : [m.middle?.x ?? 0, m.middle?.y ?? 0];
      const d = Math.hypot(m.x[i]! - ox, m.y[i]! - oy) || 1;
      let [dx, dy] = [(m.x[i]! - ox) / d, (m.y[i]! - oy) / d];
      // From far beyond all that hangs on it. From near that is somewhere else: then right at it, on the side where nothing hangs.
      const out = m.reach[i]! * S;
      const close = first ? 1 - soft(230, 300, out) : 1 - soft(110, 170, out);
      seen *= Math.abs(close * 2 - 1);
      const beyond = close > 0.5;
      const [x, y] = beyond ? [at.x + (m.cx[i]! * S) + dx * (out + 7), at.y + m.cy[i]! * S + dy * (out + 7)] : [this.sx[i]! - dx * (m.r[i]! * S + 9), this.sy[i]! - dy * (m.r[i]! * S + 9)];
      if (!beyond) [dx, dy] = [-dx, -dy];
      const font = `${first ? 700 : 600} ${first ? 13 : size}px ${c.font}`;
      const lines = this.wrap(m.things[i]!.name, font, first ? 150 : 138, first ? 3 : 2);
      ctx.font = font;
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const align = Math.abs(dx) < 0.35 ? 'center' : dx > 0 ? 'left' : 'right';
      const high = lines.length * line;
      const [x0, y0] = [align === 'center' ? x - w / 2 : align === 'left' ? x : x - w, Math.abs(dy) < 0.5 ? y - high / 2 : dy > 0 ? y : y - high];
      const box: [number, number, number, number] = [x0 - 3, y0 - 2, x0 + w + 3, y0 + high + 2];
      if (taken.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
      taken.push(box);
      ctx.globalAlpha = this.al[i]! * seen * (1 - ke);
      ctx.fillStyle = first ? c.text : c.dim;
      ctx.textAlign = align;
      ctx.textBaseline = 'top';
      lines.forEach((l, k) => this.halo(l, x, y0 + k * line, c));
    }
  }

  // ---- those one is near to ----

  private clear(): void {
    for (const e of this.cards.values()) e.remove();
    this.cards.clear();
    this.near.hidden = this.tip.hidden = true;
  }
  private pieces(m: Drawing, S: number, slot: number, chosen: number | undefined, on: boolean): void {
    this.near.hidden = !on;
    if (!on) return void (this.cards.size && this.clear());
    this.near.setAttribute('aria-label', `A map of ${m.things.length} things. The arrow keys go from one to the next, Enter goes in. The outline (O) has all of them as a tree.`);
    const list: { i: number; far: number; w: number; h: number }[] = [];
    const [cx, cy] = [this.w / 2, this.h / 2];
    const card = slot >= CARD;
    const w = clamp(slot * 0.9, 78, 250);
    const h = clamp(w * 0.6, 50, 128);
    for (let i = 0; i < m.things.length; i++) {
      const orb = m.below[i]! > 0;
      const r = m.r[i]! * S;
      if (orb ? r < ORB || r > this.h : !card) continue;
      const [a, b] = orb ? [r * 1.5, r * 1.4] : [w, h];
      if (this.sx[i]! + a / 2 < 0 || this.sx[i]! - a / 2 > this.w || this.sy[i]! + b / 2 < 50 || this.sy[i]! - b / 2 > this.h) continue;
      list.push({ i, far: Math.hypot(this.sx[i]! - cx, this.sy[i]! - cy), w: orb ? Math.min(a, 330) : w, h: orb ? Math.min(b, 260) : h });
    }
    list.sort((p, q) => p.far - q.far || p.i - q.i);
    const keep = new Set<number>();
    for (const { i, w, h } of list.slice(0, NEAR)) {
      keep.add(i);
      let e = this.cards.get(i);
      if (!e || e.dataset.id !== m.things[i]!.id) { e?.remove(); e = this.make(m, i); this.cards.set(i, e); this.near.append(e); }
      const size = `${Math.round(w)}x${Math.round(h)}`;
      if (e.dataset.size !== size) (e.dataset.size = size), (e.style.width = `${Math.round(w)}px`), (e.style.height = `${Math.round(h)}px`), e.toggleAttribute('data-small', h < (m.below[i] ? 112 : 74));
      e.style.transform = `translate(${(this.sx[i]! - w / 2).toFixed(1)}px, ${(this.sy[i]! - h / 2).toFixed(1)}px)`;
      const a = this.al[i]! * (m.below[i] ? 1 : soft(CARD, CARD * 1.35, slot));
      e.style.opacity = a > 0.99 ? '' : a.toFixed(2);
      e.toggleAttribute('data-chosen', i === chosen);
    }
    for (const [i, e] of this.cards) if (!keep.has(i)) e.remove(), this.cards.delete(i);
  }
  private make(m: Drawing, i: number): HTMLElement {
    const it = m.things[i]!;
    const label = this.world.label(it.id);
    const e = el('button', m.below[i] ? 'map-orb' : 'map-card');
    e.type = 'button';
    // The arrows go through them: one stop for the whole map is enough.
    e.tabIndex = -1;
    e.dataset.id = it.id;
    e.dataset.tint = tintOf(it.tint);
    e.dataset.band = String(it.band);
    const kind = el('span', 'k');
    kind.append(icon(label.icon), el('em', '', label.word ?? ''));
    const foot = el('span', 'm');
    if (label.state) foot.append(el('span', 'st', label.state));
    if (m.below[i]) foot.append(el('span', 'in', `${m.below[i]} inside`));
    else if (label.by) foot.append(el('span', 'in', label.by.name));
    e.append(kind, el('b', '', it.name), ...(label.body && m.below[i] ? [el('span', 'body', label.body)] : []), foot);
    e.setAttribute('aria-label', [label.word, it.name, label.state, m.below[i] ? `${m.below[i]} inside` : ''].filter(Boolean).join(', '));
    return e;
  }

  // ---- hands ----

  private pick(x: number, y: number): number {
    const m = this.level?.map;
    if (!m) return -1;
    const S = this.plane.span * this.plane.seen(this.level!.path).k;
    const point = Math.max(6, Math.min(m.unit * 2.6 * S, m.unit * 7.6 * S * 0.4) + 3);
    let [best, far] = [-1, Infinity];
    for (let i = 0; i < m.things.length; i++) {
      if (this.al[i]! < 0.3) continue;
      const d = Math.hypot(this.sx[i]! - x, this.sy[i]! - y);
      if (d < (m.below[i] ? Math.max(7, m.r[i]! * S + 3) : point) && d < far) [best, far] = [i, d];
    }
    return best;
  }
  private move = (e: PointerEvent): void => {
    if (!this.on || this.plane.moving || e.buttons) return void (this.tip.hidden = true);
    const box = this.host.getBoundingClientRect();
    const over = (e.target as Element).closest?.('.map-near button') || !(e.target as Element).closest?.('.stage');
    const i = over ? -1 : this.pick(e.clientX - box.left, e.clientY - box.top);
    if (i !== this.hover) {
      this.hover = i;
      this.host.style.cursor = i < 0 ? '' : 'pointer';
      this.soon();
      if (i >= 0) {
        const it = this.level!.map.things[i]!;
        const n = this.level!.map.below[i]!;
        const label = this.world.label(it.id);
        this.tip.replaceChildren(el('span', 'k', label.word ?? ''), el('b', '', it.name), el('span', 'in', [label.state, n ? `${n} inside` : label.by?.name].filter(Boolean).join(' · ')));
        this.tip.dataset.tint = tintOf(it.tint);
      }
    }
    this.tip.hidden = i < 0;
    if (i >= 0) this.tip.style.transform = `translate(${Math.min(e.clientX - box.left + 16, this.w - 290)}px, ${Math.min(e.clientY - box.top + 14, this.h - 110)}px)`;
  };
  /** From one to the next: beside it, to what it hangs on, and to what hangs on it. */
  private key = (e: KeyboardEvent): void => {
    if (!this.on || this.plane.moving || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable || (n.getAttribute('role') === 'tree')))) return;
    if (document.querySelector('dialog[open], :popover-open')) return;
    if (e.key === '+' || e.key === '=' || e.key === '-') return void this.plane.zoomBy(e.key === '-' ? 1 / 1.6 : 1.6);
    const way = ({ ArrowRight: 1, ArrowLeft: -1, ArrowUp: 'up', ArrowDown: 'down' } as const)[e.key as 'ArrowUp'];
    if (way === undefined) return;
    e.preventDefault();
    const m = this.world.map(this.plane.current)!;
    const at = this.plane.chosen === undefined ? undefined : m.at.get(this.plane.chosen);
    const beside = at === undefined || m.by[at]! < 0 ? m.tops : m.kids[m.by[at]!]!;
    const next = at === undefined ? m.tops[0] : way === 'up' ? (m.by[at]! < 0 ? at : m.by[at]!) : way === 'down' ? (m.kids[at]![0] ?? at) : beside[(beside.indexOf(at) + (way as number) + beside.length) % beside.length];
    if (next !== undefined) this.go(next);
  };
  private go(i: number): void {
    const m = this.world.map(this.plane.current)!;
    const it = m.things[i]!;
    this.choose(it.id);
    this.show(it.id);
    const label = this.world.label(it.id);
    const list = m.by[i]! < 0 ? m.tops : m.kids[m.by[i]!]!;
    this.told.textContent = [label.word, it.name, label.state, m.below[i] ? `${m.below[i]} inside` : '', `${list.indexOf(i) + 1} of ${list.length}`].filter(Boolean).join(', ');
  }
  /** Go as near to a thing as one has to be to read it, and to see what it hangs on where that is possible. */
  show(id: string): void {
    const m = this.world.map(this.plane.current);
    const i = m?.at.get(id);
    if (!m || i === undefined) return;
    const { px, h } = this.world.field;
    // A card for a point; for an orb all that hangs on it.
    const k = m.below[i] ? (h * 0.44) / m.reach[i]! : (CARD * 1.5) / (m.unit * 7.6 * px);
    this.plane.toward(m.below[i] ? m.cx[i]! : m.x[i]!, m.below[i] ? m.cy[i]! : m.y[i]!, Math.max(1, k));
  }
}
