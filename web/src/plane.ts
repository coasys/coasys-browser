/**
 * The zoom plane: circles inside circles, one CSS transform on the plane element.
 *
 * - No UI framework here. The camera is a plain object and the transform is written once per
 *   animation frame.
 * - Every frame has the same size in the world. The one that is entered and those in it are laid out at the
 *   size they have on the screen at rest: a layer is drawn at its own size, and scaled letters are rough.
 *   A child's place and size belong to the link from its parent
 *   (`Link`), never to the child, so one frame can sit in two parents at two sizes.
 * - Frames are a flat list of elements. Their place in the world is worked out from the frame that is
 *   the root at the moment. Entering a frame makes it the root: all numbers are written again, the
 *   camera is changed by the same amount, and no pixel moves. So numbers never grow with depth.
 * - A frame is a label, a preview (content drawn, session paused) or live. Mounting happens only while
 *   the camera is still.
 */
export interface Link {
  child: string;
  /** Centre of the child, from the parent's centre, in parent diameters (-0.5 .. 0.5). */
  x: number;
  y: number;
  /** Diameter, or width, of the child in parent diameters. */
  d: number;
  /** How high it is for its width, when it is no circle. */
  r?: number;
}

/** What is written on a circle, and how it looks. `tone` is what can be done with it, `look` what it is. */
export interface Label {
  name: string;
  kind?: string;
  hue: number;
  tone?: string;
  /** Drawn in the circle, behind its name. */
  picture?: string;
  look?: string;
  /** Who is in it, as far as that is known. A name may be missing. */
  faces?: { name: string; hue: number; picture?: string }[];
  /** Something goes on in it now. */
  glow?: boolean;
  /** So many things belong to it (when that is known), whether they stand beside it on this level, and how many of them had no room there. */
  kids?: { n?: number; beside: boolean; more: number };
  /** What it is drawn as. */
  form?: 'card' | 'disc' | 'field';
  /** Its kind as a word and as a shape, how far it is, who made it and when, and its next text. */
  word?: string;
  shape?: number;
  state?: string;
  by?: { name: string; hue: number; picture?: string };
  when?: string;
  body?: string;
  /** What a place is to me, in a word or two. */
  line?: string;
  /** It came since I was here; it has no place yet; somebody put it where it is; what just happened to it. */
  fresh?: boolean;
  waits?: boolean;
  pinned?: boolean;
  said?: string;
}
/** The other side of a card. */
export interface Back { who: string; did: string; when: string; address: string; signed: string; tone: string; kind: string }

export type FrameState = 'label' | 'preview' | 'live';

export interface Content {
  setLive(live: boolean): void;
  dispose(): void;
}

export interface World {
  root: string;
  /** `tone` is a word for the style sheet: an empty circle, one that can be written, one that was refused. */
  label(id: string): Label;
  /** Lines between the children of a level, by their ids. */
  lines?(id: string): [string, string][];
  /** What belongs to a child goes beside it, or into it. */
  toggle?(level: string, id: string): void;
  /** Somebody may take a child and put it elsewhere on the level. */
  movable?(level: string, id: string): boolean;
  move?(level: string, id: string, at: [number, number]): void;
  /** The other side of what can be turned around. */
  back?(id: string): Back | undefined;
  /** A press on a circle, or on one inside it: true when it was for the circle itself and not for going in. */
  press?(path: string[]): boolean;
  /** Whether a press on it is for writing: a double click then does not go in. */
  written?(path: string[]): boolean;
  /** The children to draw now. Empty for a frame that shows its template. */
  links(id: string): Link[];
  /** Frames that draw content (a template) rather than children. */
  hasContent(id: string): boolean;
  mount(id: string, host: HTMLElement): Content;
  /** The view a thing is drawn with on its card, at so many pixels, or none: then it is its name and what is in it. */
  card?(id: string, px: number, entered: boolean): string | undefined;
  cardSide?(view: string): number;
  mountCard?(id: string, view: string, el: HTMLElement): Content;
}

export interface Motion {
  from: string;
  to: string;
  frames: number[];
  /** The frames of the 400 ms after the camera stopped: states change and content mounts there. */
  after: number[];
}

export interface PlaneOptions {
  liveCap: number;
  previewCap: number;
  /** Measurement only: keep this many content frames live, whatever their size on screen. */
  forceLive?: number;
  /** When frames own a compositor layer. */
  layers: 'always' | 'motion' | 'none';
  navHeight: number;
  /** What the host has beside the plane on the right, in pixels: circles stay clear of it, templates do not. */
  side?: (id: string) => number;
  /** The same at the bottom. */
  foot?: (id: string) => number;
}

interface Frame {
  id: string;
  picture?: string;
  /** The parent it is drawn in, and the path from the root. */
  path: string[];
  el: HTMLElement;
  rect?: HTMLElement;
  content?: Content;
  state: FrameState;
  x: number;
  y: number;
  s: number;
  /** What part of the full size it is laid out at. */
  size: number;
  usedAt: number;
  back?: HTMLElement;
  faces?: string;
  card?: { view: string; el: HTMLElement; content: Content };
}

const LABEL_BELOW = 120;
const LIVE_ABOVE = 600;
const FAR_AT_ONCE = 24;
/** How many levels above the parent keep their mounted neighbours. */
const KEEP_ABOVE = 3;
const ENTER_MS = 620;
/** To make room for what came beside the plane: short, the circles wait for it. */
const ASIDE_MS = 240;

export class Plane {
  readonly el: HTMLElement;
  private frames = new Map<string, Frame>();
  private cam = { x: 0, y: 0, k: 1 };
  private path: string[];
  private vw = 0;
  private vh = 0;
  private w = 0;
  private h = 0;
  private d = 0;
  private raf = 0;
  private anim?: { t0: number; from: { x: number; y: number; k: number }; to: { x: number; y: number; k: number }; ms: number; done: () => void };
  private wheel = { dk: 1, dx: 0, dy: 0, x: 0, y: 0, idle: 0 as unknown as ReturnType<typeof setTimeout>, on: false };
  private mountQueue: string[] = [];
  private mountTimer = 0;
  private motion?: { from: string; to: string; frames: number[]; last: number };
  readonly listeners = { path: new Set<(path: string[]) => void>(), motion: new Set<(m: Motion) => void>(), states: new Set<() => void>(), moving: new Set<(on: boolean) => void>() };
  private resize: ResizeObserver;
  /**
   * The camera's transform, held by a paused Web Animation instead of `style.transform`. A change of the
   * `style` attribute makes Chrome match the whole subtree again when any stylesheet has a rule like
   * `[style*='…'] > *`, and We's Canvas has one: about 90 ms per frame with 8,000 elements. An
   * animation's value does not touch the attribute.
   */
  private camera: Animation;
  /** Over the circles of the level one is in, in its own units: for what the host draws there. */
  readonly over = document.createElement('div');

  constructor(
    private host: HTMLElement,
    private world: World,
    private opts: PlaneOptions,
  ) {
    this.path = [world.root];
    this.el = document.createElement('div');
    this.el.className = 'plane';
    this.el.dataset.layers = opts.layers;
    host.append(this.el);
    this.string.setAttribute('viewBox', '-0.5 -0.5 1 1');
    this.string.classList.add('strings');
    this.el.append(this.string);
    this.over.className = 'over';
    this.el.append(this.over);
    this.camera = this.el.animate([{ transform: 'none' }, { transform: 'none' }], { duration: 1, fill: 'both' });
    this.camera.pause();
    this.resize = new ResizeObserver(() => this.measure());
    this.resize.observe(host);
    this.measure();
    host.addEventListener('wheel', this.onWheel, { passive: false, capture: true });
    host.addEventListener('dblclick', this.onDouble, true);
    host.addEventListener('pointerdown', this.onPan);
    host.addEventListener('click', this.onPress);
    window.addEventListener('keydown', this.onKey);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.moreTimer);
    cancelAnimationFrame(this.dealing);
    clearTimeout(this.mountTimer);
    clearTimeout(this.wheel.idle);
    this.resize.disconnect();
    this.camera.cancel();
    this.host.removeEventListener('wheel', this.onWheel, true);
    this.host.removeEventListener('dblclick', this.onDouble, true);
    this.host.removeEventListener('pointerdown', this.onPan);
    this.host.removeEventListener('click', this.onPress);
    window.removeEventListener('keydown', this.onKey);
    for (const f of this.frames.values()) this.drop(f);
    this.el.remove();
  }

  // ---- reading ----

  get current(): string {
    return this.path[this.path.length - 1];
  }
  get currentPath(): string[] {
    return [...this.path];
  }
  get moving(): boolean {
    return Boolean(this.anim) || this.wheel.on;
  }
  counts(): Record<FrameState, number> {
    const n = { label: 0, preview: 0, live: 0 };
    for (const f of this.frames.values()) n[f.state]++;
    return n;
  }
  states(): Record<string, FrameState> {
    return Object.fromEntries([...this.frames.values()].map((f) => [f.path.join('/'), f.state]));
  }
  element(path: string[]): HTMLElement | undefined {
    return this.frames.get(path.join('/'))?.el;
  }
  /** Where a child of the level one is in stands in it. */
  where(id: string): Link | undefined {
    return this.world.links(this.current).find((l) => l.child === id);
  }
  /** A point of the screen, on the level one is in: from its centre, in its diameters. Undefined beside it. */
  spot(x: number, y: number): [number, number] | undefined {
    const box = this.host.getBoundingClientRect();
    const at = (v: number, half: number, c: number) => ((v - half) / this.cam.k + c) / this.d;
    const spot: [number, number] = [at(x - box.left, this.vw / 2, this.cam.x), at(y - box.top, this.opts.navHeight + (this.vh - this.opts.navHeight) / 2, this.cam.y)];
    return Math.hypot(...spot) <= 0.5 || this.path.length === 1 ? spot : undefined;
  }
  /** Its diameter on the screen. */
  sizeOf(path: string[]): number {
    return this.d * this.place(path).s * this.cam.k;
  }
  hasInside(id: string): boolean {
    return this.world.hasContent(id) || this.world.links(id).length > 0;
  }
  settled(): boolean {
    return !this.moving && !this.more && this.mountQueue.length === 0;
  }

  // ---- geometry ----

  private measure(): void {
    const box = this.host.getBoundingClientRect();
    // The observer calls once at the start too: nothing changed then, and a flight must not end by it.
    if (!box.width || !box.height || (box.width === this.vw && box.height === this.vh)) return;
    this.vw = box.width;
    this.vh = box.height;
    // Even sizes, so a template at rest sits on whole pixels.
    this.w = Math.floor((this.vw - 48) / 2) * 2;
    this.h = Math.floor((this.vh - this.opts.navHeight - 28) / 2) * 2;
    this.d = Math.hypot(this.w, this.h) * 1.04;
    this.el.style.setProperty('--w', `${this.w}px`);
    this.el.style.setProperty('--h', `${this.h}px`);
    this.el.style.setProperty('--d', `${this.d}px`);
    this.anim = undefined;
    this.layout();
    this.cam = this.fit(this.path);
    this.write();
    this.plan();
  }

  /** The camera that shows a frame at rest. */
  private fit(path: string[]): { x: number; y: number; k: number } {
    const at = this.place(path);
    const id = path[path.length - 1];
    const foot = this.world.hasContent(id) ? 0 : (this.opts.foot?.(id) ?? 0);
    const room = this.vh - this.opts.navHeight - foot;
    const side = this.world.hasContent(id) ? 0 : (this.opts.side?.(id) ?? 0);
    if (path.length === 1) {
      // The start has no circle of its own: its children fill the screen.
      const links = this.world.links(id);
      const edge = (f: (l: Link) => number) => (links.length ? Math.max(...links.map(f)) : 0.5);
      const [l, r] = [edge((k) => k.d / 2 - k.x), edge((k) => k.d / 2 + k.x)];
      const [t, b] = [edge((k) => k.d / 2 - k.y), edge((k) => k.d / 2 + k.y)];
      const size = this.d * at.s;
      const k = Math.min(((this.vw - side) * 0.94) / ((l + r) * size), (room * 0.94) / ((t + b) * size));
      return { x: at.x + ((r - l) / 2) * size + side / 2 / k, y: at.y + ((b - t) / 2) * size + foot / 2 / k, k };
    }
    const k = this.world.hasContent(id) ? 1 / at.s : (Math.min(room, this.vw - side) * 0.97) / (this.d * at.s);
    return { x: at.x + side / 2 / k, y: at.y + foot / 2 / k, k };
  }

  /** Where a frame is, with the current frame as the root at the origin and scale 1. */
  private place(path: string[]): { x: number; y: number; s: number } {
    let i = 0;
    while (i < path.length && i < this.path.length && path[i] === this.path[i]) i++;
    // Up from the root to the last shared frame: undo each link.
    let at = { x: 0, y: 0, s: 1 };
    for (let j = this.path.length - 1; j >= i; j--) {
      const link = this.link(this.path[j - 1], this.path[j]);
      const s = at.s / link.d;
      at = { x: at.x - link.x * this.d * s, y: at.y - link.y * this.d * s, s };
    }
    for (let j = i; j < path.length; j++) {
      const link = this.link(path[j - 1], path[j]);
      at = { x: at.x + link.x * this.d * at.s, y: at.y + link.y * this.d * at.s, s: at.s * link.d };
    }
    return at;
  }

  private link(parent: string, child: string): Link {
    // The last known link is kept, so a way out exists while the parent shows another view.
    const key = `${parent}>${child}`;
    const now = this.world.links(parent).find((l) => l.child === child);
    if (now) this.known.set(key, now);
    return now ?? this.known.get(key) ?? { child, x: 0, y: 0, d: 0.3 };
  }
  private known = new Map<string, Link>();

  // ---- drawing ----

  /** The frames to have: the path, the children along it, and the children's children. */
  private wanted(): string[][] {
    const out: string[][] = [];
    const near = this.path.length - 2;
    for (let i = Math.max(0, near - KEEP_ABOVE); i < this.path.length; i++) {
      const path = this.path.slice(0, i + 1);
      out.push(path);
      for (const link of this.world.links(path[i])) {
        const child = [...path, link.child];
        // Further up only what already has its content stays: building it again would stop the way back.
        if (i < near && !this.frames.get(child.join('/'))?.content) continue;
        if (child.join('/') !== this.path.slice(0, i + 2).join('/')) out.push(child);
        // A card shows what it is by itself, not by what is in it.
        if (i === this.path.length - 1 && !this.world.card?.(link.child, 0, false))
          for (const l of this.world.links(link.child)) out.push([...child, l.child]);
      }
    }
    return out;
  }

  private layout(): void {
    const keep = new Set<string>();
    let made = 0;
    this.more = false;
    const rest = this.fit(this.path).k;
    for (const path of this.wanted()) {
      const key = path.join('/');
      keep.add(key);
      let f = this.frames.get(key);
      if (!f && path.length > this.path.length + 1 && made++ >= FAR_AT_ONCE) {
        // Many small circles: a few per frame, so that arriving does not wait for them.
        this.more = true;
        continue;
      }
      if (!f) {
        f = this.make(path);
        this.frames.set(key, f);
        // Out of what it belongs to, or out of nothing.
        const by = this.easing && path.length === this.path.length + 1 ? this.world.lines?.(this.current).find(([, b]) => b === path[path.length - 1])?.[0] : undefined;
        const from = by && this.easing!.get(by);
        if (from) {
          f.el.style.transform = `translate(${from.x * this.d}px, ${from.y * this.d}px) scale(${from.d * 0.4})`;
          void f.el.offsetWidth;
        }
      }
      const at = this.place(path);
      const near = path.length >= this.path.length && path.length <= this.path.length + 1;
      const size = near ? Math.round(this.d * at.s * rest) / this.d : 1;
      if (f.x !== at.x || f.y !== at.y || f.s !== at.s || f.size !== size || !f.el.style.transform) {
        Object.assign(f, at, { size });
        f.el.style.transform = `translate(${at.x}px, ${at.y}px) scale(${at.s / size})`;
        f.el.style.setProperty('--d', size === 1 ? null : `${this.d * size}px`);
        f.el.style.setProperty('--size', size === 1 ? null : String(size));
        this.face(f);
      }
      f.el.classList.toggle('current', path.length === this.path.length && key === this.path.join('/'));
      f.el.classList.toggle('near', path.length === this.path.length + 1);
      f.el.classList.toggle('behind', path.length < this.path.length);
      // Children's children: drawn as names, in one layer together until somebody goes nearer.
      f.el.classList.toggle('far', path.length > this.path.length + 1);
      f.el.classList.toggle('under', path.length > this.path.length + 1 && Boolean(this.frames.get(path.slice(0, -1).join('/'))?.back));
    }
    for (const [key, f] of this.frames)
      if (!keep.has(key)) {
        this.drop(f);
        this.frames.delete(key);
      }
    this.string.style.zIndex = String(2 * this.path.length + 1);
    this.strings();
    this.fill();
  }
  /** Go on making the small circles that are still missing. Waits while the camera moves. */
  private fill(): void {
    if (!this.more || this.moreTimer || this.moving) return;
    this.moreTimer = requestAnimationFrame(() => {
      this.moreTimer = 0;
      if (this.moving) return;
      this.layout();
      if (!this.more) this.plan();
    });
  }
  private more = false;
  private moreTimer = 0;

  private make(path: string[]): Frame {
    const id = path[path.length - 1];
    const el = document.createElement('div');
    el.className = 'frame';
    el.style.zIndex = String(2 * path.length);
    el.dataset.path = path.join('/');
    const disc = document.createElement('div');
    disc.className = 'disc';
    const cap = document.createElement('div');
    cap.className = 'cap';
    el.append(disc, cap);
    this.el.append(el);
    const f: Frame = { id, path, el, state: 'label', x: NaN, y: 0, s: 1, size: 1, usedAt: 0 };
    this.caption(f);
    this.shape(f);
    return f;
  }

  private caption(f: Frame): void {
    const label = this.world.label(f.id);
    f.el.style.setProperty('--hue', String(label.hue));
    if (label.tone) f.el.dataset.tone = label.tone;
    else delete f.el.dataset.tone;
    if (label.look) f.el.dataset.look = label.look;
    f.el.toggleAttribute('data-glow', Boolean(label.glow));
    this.faces(f, label.faces ?? []);
    if (label.look === 'card' && this.world.back && !f.el.querySelector(':scope > .turn')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'turn';
      b.title = 'Turn it around';
      b.setAttribute('aria-label', `Turn ${label.name} around`);
      b.onclick = () => this.turn(f.path);
      f.el.append(b);
    }
    if (f.back) this.behind(f);
    let kids = f.el.querySelector<HTMLButtonElement>(':scope > .kids');
    if (!label.kids) kids?.remove();
    else {
      if (!kids) {
        kids = document.createElement('button');
        kids.type = 'button';
        kids.className = 'kids';
        kids.onclick = () => this.ease(() => this.world.toggle?.(this.current, f.id));
        f.el.append(kids);
      }
      const { n, beside } = label.kids;
      kids.textContent = `${beside ? '−' : '+'} ${n}`;
      kids.title = beside ? 'Put them inside' : 'Show them beside it';
      kids.setAttribute('aria-expanded', String(beside));
    }
    if (f.picture !== label.picture) {
      f.picture = label.picture;
      f.el.toggleAttribute('data-picture', Boolean(label.picture));
      f.el.style.setProperty('--picture', label.picture ? `url(${JSON.stringify(label.picture)})` : '');
    }
    const text = `${label.name}\n${label.kind ?? ''}`;
    const cap = f.el.children[1] as HTMLElement;
    if (cap.dataset.text === text) return;
    cap.dataset.text = text;
    const name = document.createElement('b');
    name.textContent = label.name;
    const kind = document.createElement('span');
    kind.textContent = label.kind ?? '';
    // A long name gets smaller letters rather than fewer.
    const longest = Math.max(...label.name.split(/\s/).map((w) => w.length));
    cap.style.setProperty('--fit', String(Math.min(1, (26 / Math.max(1, label.name.length)) ** 0.6, Math.max(0.72, 11.5 / longest))));
    cap.replaceChildren(name, kind);
  }

  /** The people of a place, on its ring. As many as there is room for. */
  private faces(f: Frame, all: { name: string; hue: number; picture?: string }[]): void {
    const now = JSON.stringify(all);
    if ((f.faces ?? '[]') === now) return;
    f.faces = now;
    f.el.querySelector(':scope > .faces')?.remove();
    if (!all.length) return;
    const box = document.createElement('div');
    box.className = 'faces';
    const some = all.slice(0, all.length > 9 ? 8 : 9);
    const spots = [...some.map((p) => ({ text: [...p.name][0]?.toUpperCase() ?? '', title: p.name || 'a member', hue: p.hue, picture: p.picture })), ...(all.length > some.length ? [{ text: `+${all.length - some.length}`, title: `${all.length - some.length} more`, hue: 277, picture: undefined }] : [])];
    spots.forEach((p, i) => {
      const e = document.createElement('span');
      e.textContent = p.text;
      e.title = p.title;
      const a = Math.PI / 2 + (i - (spots.length - 1) / 2) * 0.24;
      e.style.cssText = `--x:${(Math.cos(a) / 2).toFixed(4)};--y:${(Math.sin(a) / 2).toFixed(4)};--of:${p.hue}`;
      if (p.picture) (e.style.backgroundImage = `url(${JSON.stringify(p.picture)})`), (e.textContent = '');
      box.append(e);
    });
    f.el.append(box);
  }

  /** A change of where things stand, as one movement: whoever is new comes out of what it belongs to. */
  ease(change: () => void): void {
    if (this.moving) return change();
    this.easing = new Map(this.world.links(this.current).map((l) => [l.child, l]));
    this.el.classList.add('easing');
    clearTimeout(this.easeEnd);
    change();
    this.sync();
    this.easing = undefined;
    this.easeEnd = window.setTimeout(() => this.el.classList.remove('easing'), 420);
  }
  private easing?: Map<string, Link>;
  private easeEnd = 0;
  /** Lines from what something belongs to. They are drawn once per change, under the circles. */
  private strings(): void {
    const lines = this.world.lines?.(this.current) ?? [];
    const at = new Map(this.world.links(this.current).map((l) => [l.child, l]));
    const d = lines.map(([a, b]) => [at.get(a), at.get(b)]).filter((p): p is [Link, Link] => Boolean(p[0] && p[1])).map(([a, b]) => `M${a.x.toFixed(4)} ${a.y.toFixed(4)}L${b.x.toFixed(4)} ${b.y.toFixed(4)}`).join('');
    const now = this.path.join('/') + d;
    if (now === this.string.dataset.now) return;
    this.string.dataset.now = now;
    this.string.innerHTML = d ? `<path d="${d}"/>` : '';
  }
  private string = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

  // ---- the other side ----

  /** Turn something one holds. What one is in is not turned. */
  turn(path: string[]): void {
    const f = this.frames.get(path.join('/'));
    if (!f || path.length <= this.path.length) return;
    // What is in it is on the front.
    for (const [key, g] of this.frames) if (key.startsWith(`${path.join('/')}/`)) g.el.classList.toggle('under', !f.back);
    if (f.back) {
      const gone = f.back;
      f.back = undefined;
      f.el.classList.remove('turned');
      setTimeout(() => gone.remove(), 400);
      return;
    }
    f.back = document.createElement('div');
    f.back.className = 'back';
    f.el.append(f.back);
    this.behind(f);
    void f.back.offsetWidth;
    f.el.classList.add('turned');
  }
  private behind(f: Frame): void {
    const b = this.world.back?.(f.id);
    if (!b || !f.back) return;
    const row = (what: string, text: string, tone = '') => {
      const e = document.createElement('p');
      const [k, v] = [document.createElement('span'), document.createElement('b')];
      k.textContent = what;
      v.textContent = text;
      if (tone) v.dataset.signed = tone;
      e.append(k, v);
      return e;
    };
    f.back.replaceChildren(row('who', b.who), ...(b.did ? [row('', b.did)] : []), row('when', b.when), row('signature', b.signed, b.tone || 'none'), row('what', b.kind), row('address', b.address));
  }

  /** Content, children or neither decide where the caption goes. */
  private shape(f: Frame): void {
    f.el.dataset.shape = this.world.hasContent(f.id) ? 'content' : this.world.links(f.id).length ? 'plane' : 'leaf';
  }

  private drop(f: Frame): void {
    f.content?.dispose();
    f.card?.content.dispose();
    f.el.remove();
  }

  private write(): void {
    const { x, y, k } = this.cam;
    let tx = this.vw / 2 - x * k;
    let ty = this.opts.navHeight + (this.vh - this.opts.navHeight) / 2 - y * k;
    if (!this.moving) [tx, ty] = [Math.round(tx), Math.round(ty)];
    const transform = `translate(${tx}px, ${ty}px) scale(${k})`;
    (this.camera.effect as KeyframeEffect).setKeyframes([{ transform }, { transform }]);
  }

  // ---- states ----

  /** Decide label, preview or live for every frame, then mount what is missing, one per idle slot. */
  private plan(): void {
    const now = performance.now();
    const content: { f: Frame; px: number }[] = [];
    for (const f of this.frames.values()) {
      this.shape(f);
      if (this.world.hasContent(f.id)) content.push({ f, px: this.w * f.s * this.cam.k });
      else if (f.content) this.unmount(f);
    }
    const currentKey = this.path.join('/');
    const rank = (e: { f: Frame; px: number }) =>
      (e.f.path.join('/') === currentKey ? 1e9 : 0) + (this.visible(e.f) ? 1e6 : 0) + Math.min(e.px, 1e5);
    content.sort((a, b) => rank(b) - rank(a));
    let live = 0;
    let shown = 0;
    this.mountQueue = [];
    for (const { f, px } of content) {
      const visible = this.visible(f);
      const wantsLive = this.opts.forceLive !== undefined ? live < this.opts.forceLive : visible && px >= LIVE_ABOVE;
      let next: FrameState = 'label';
      if (wantsLive && live < this.opts.liveCap) {
        next = 'live';
        live++;
        shown++;
      } else if ((px >= LABEL_BELOW || f.content) && shown < this.opts.previewCap + this.opts.liveCap) {
        next = 'preview';
        shown++;
      }
      if (next !== 'label') f.usedAt = now;
      if (next === 'label' && f.content) this.unmount(f);
      if (next !== 'label' && !f.content) this.mountQueue.push(f.path.join('/'));
      this.setState(f, next);
    }
    this.pump();
    this.fill();
    this.deal();
    for (const fn of this.listeners.states) fn();
  }

  private dealing = 0;
  /** Draw what is missing on cards, or in another size, a few at a time while the camera is still. */
  private deal(): void {
    if (!this.world.card || this.dealing || this.moving) return;
    const t0 = performance.now();
    for (const f of this.frames.values()) {
      if (f.path.length !== this.path.length && f.path.length !== this.path.length + 1) continue;
      const entered = f.path.join('/') === this.path.join('/');
      const view = this.world.card(f.id, this.d * f.s * this.cam.k * 0.9, entered);
      if (view === f.card?.view) continue;
      f.card?.content.dispose();
      f.card?.el.remove();
      f.card = undefined;
      f.el.toggleAttribute('data-card', Boolean(view));
      if (!view) continue;
      const el = document.createElement('div');
      el.className = 'face';
      const side = this.world.cardSide!(view);
      el.style.cssText = `width:${side}px;height:${side}px;--side:${side}`;
      f.el.append(el);
      f.card = { view, el, content: this.world.mountCard!(f.id, view, el) };
      f.card.content.setLive(true);
      this.face(f);
      if (performance.now() - t0 > 6) {
        this.dealing = requestAnimationFrame(() => ((this.dealing = 0), this.deal()));
        return;
      }
    }
  }
  /** As big as its card is laid out. */
  private face(f: Frame): void {
    if (f.card) f.card.el.style.transform = `translate(-50%, -50%) scale(${(this.d * f.size * 0.9) / Number(f.card.el.style.getPropertyValue('--side'))})`;
  }

  private visible(f: Frame): boolean {
    const r = (this.d / 2) * f.s * this.cam.k;
    const sx = (f.x - this.cam.x) * this.cam.k;
    const sy = (f.y - this.cam.y) * this.cam.k;
    return Math.abs(sx) < this.vw / 2 + r && Math.abs(sy) < this.vh / 2 + r;
  }

  private setState(f: Frame, state: FrameState): void {
    f.state = state;
    f.el.dataset.state = state;
    if (f.rect) f.rect.inert = f.path.join('/') !== this.path.join('/');
    f.content?.setLive(state === 'live');
  }

  private pump(): void {
    clearTimeout(this.mountTimer);
    if (!this.mountQueue.length || this.moving) return;
    this.mountTimer = window.setTimeout(() => {
      if (this.moving) return;
      const f = this.frames.get(this.mountQueue.shift()!);
      if (f && !f.content) {
        f.rect = document.createElement('div');
        f.rect.className = 'rect';
        f.el.append(f.rect);
        f.content = this.world.mount(f.id, f.rect);
        this.setState(f, f.state);
      }
      this.pump();
      for (const fn of this.listeners.states) fn();
    }, 30);
  }

  private unmount(f: Frame): void {
    f.content?.dispose();
    f.rect?.remove();
    f.content = f.rect = undefined;
  }

  /** The data changed: other children or other names, and the camera stays. */
  sync(): void {
    if (this.moving) return;
    for (const f of this.frames.values()) this.caption(f);
    this.layout();
    this.plan();
  }

  /** What is beside the plane is wider or narrower now. */
  settle(): void {
    const to = this.fit(this.path);
    if (Math.abs(to.x - this.cam.x) * to.k > 1 || Math.abs(to.y - this.cam.y) * to.k > 1 || Math.abs(to.k / this.cam.k - 1) > 0.002) this.fly(to, this.current, this.current, undefined, ASIDE_MS);
  }

  /** The world changed: a frame switched between its template and its data. */
  refresh(): void {
    const now = this.frames.get(this.path.join('/'));
    if (now?.content) this.unmount(now);
    this.layout();
    this.plan();
    this.fly(this.fit(this.path), this.current, this.current);
  }

  // ---- moving ----

  enter(id: string): Promise<void> {
    if (!this.world.links(this.current).some((l) => l.child === id)) return Promise.resolve();
    return this.go([...this.path, id]);
  }
  out(): Promise<void> {
    return this.path.length > 1 ? this.go(this.path.slice(0, -1)) : this.go(this.path);
  }

  /** Fly to a frame, then make it the root of the world. */
  go(path: string[]): Promise<void> {
    const from = this.current;
    const to = path[path.length - 1];
    // Where it is now. The data may put it elsewhere while the camera is on its way to here.
    const at = this.place(path);
    return new Promise((resolve) => {
      this.fly(this.fit(path), from, to, () => {
        this.reroot(path, at);
        resolve();
      });
    });
  }

  private reroot(path: string[], at: { x: number; y: number; s: number }): void {
    if (path.join('/') !== this.path.join('/')) {
      this.path = path;
      this.cam = { x: (this.cam.x - at.x) / at.s, y: (this.cam.y - at.y) / at.s, k: this.cam.k * at.s };
      this.layout();
      this.write();
      for (const fn of this.listeners.path) fn(this.currentPath);
      // What is said on a thing depends on the level it is seen from.
      for (const f of this.frames.values()) if (f.path.length === this.path.length + 1) this.caption(f);
      this.layout();
    }
    this.plan();
  }

  private fly(to: { x: number; y: number; k: number }, fromId: string, toId: string, done?: () => void, ms = ENTER_MS): void {
    clearTimeout(this.mountTimer);
    this.motion ??= { from: fromId, to: toId, frames: [], last: 0 };
    this.motion.to = toId;
    performance.mark('zoom-start');
    this.setMoving(true);
    this.anim = { t0: 0, from: { ...this.cam }, to, ms, done: done ?? (() => this.plan()) };
    this.kick();
  }

  private kick(): void {
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (t: number): void => {
    this.raf = 0;
    if (this.motion) {
      if (this.motion.last) this.motion.frames.push(t - this.motion.last);
      this.motion.last = t;
    }
    if (this.wheel.on) {
      this.applyWheel();
      this.write();
    } else if (this.anim) {
      const a = this.anim;
      a.t0 ||= t;
      const p = Math.min(1, (t - a.t0) / a.ms);
      const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      const k = a.from.k * (a.to.k / a.from.k) ** e;
      // The centre moves so that the world point both cameras share stays still on the screen.
      const same = Math.abs(a.to.k / a.from.k - 1) < 1e-4;
      const q = same ? e : (1 - a.from.k / k) / (1 - a.from.k / a.to.k);
      this.cam = { x: a.from.x + (a.to.x - a.from.x) * q, y: a.from.y + (a.to.y - a.from.y) * q, k };
      if (p === 1) this.cam = { ...a.to };
      this.write();
      if (p === 1) {
        this.anim = undefined;
        this.endMotion();
        a.done();
      }
    }
    if (this.moving) this.kick();
  };

  private setMoving(on: boolean): void {
    if (this.el.classList.contains('moving') === on) return;
    this.el.classList.toggle('moving', on);
    for (const fn of this.listeners.moving) fn(on);
  }

  private endMotion(): void {
    this.setMoving(false);
    performance.mark('zoom-end');
    const m = this.motion;
    this.motion = undefined;
    if (!m || m.frames.length <= 5) return;
    const after: number[] = [];
    const stop = m.last + 400;
    let last = m.last;
    const tail = (t: number) => {
      after.push(t - last);
      last = t;
      if (t < stop && !this.moving) requestAnimationFrame(tail);
      else for (const fn of this.listeners.motion) fn({ from: m.from, to: m.to, frames: m.frames, after });
    };
    requestAnimationFrame(tail);
  }

  // ---- input ----

  private onWheel = (e: WheelEvent): void => {
    const pinch = e.ctrlKey || e.metaKey;
    // A plain wheel belongs to the entered frame where something under the pointer can use it.
    if (!pinch && !this.wheel.on && this.usesWheel(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const unit = e.deltaMode === 1 ? 16 : 1;
    const box = this.host.getBoundingClientRect();
    this.wheel.x = e.clientX - box.left;
    this.wheel.y = e.clientY - box.top;
    this.wheel.dk *= Math.exp(-Math.max(-150, Math.min(150, e.deltaY * unit)) * (pinch && Math.abs(e.deltaY) < 40 ? 0.01 : 0.0022));
    if (!this.wheel.on) {
      this.wheel.on = true;
      this.anim = undefined;
      clearTimeout(this.mountTimer);
      this.setMoving(true);
      this.motion = { from: this.current, to: 'wheel', frames: [], last: 0 };
    }
    clearTimeout(this.wheel.idle);
    this.wheel.idle = setTimeout(this.wheelEnd, 170);
    this.kick();
  };

  private usesWheel(e: WheelEvent): boolean {
    const f = this.frames.get(this.path.join('/'));
    if (!f?.rect || f.state !== 'live') return false;
    for (const n of e.composedPath()) {
      if (n === f.rect) return false;
      if (!(n instanceof HTMLElement)) continue;
      if (n.classList.contains('we-graph')) return true;
      if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true;
    }
    return false;
  }

  private applyWheel(): void {
    const { dk, x, y } = this.wheel;
    this.wheel.dk = 1;
    const px = x - this.vw / 2;
    const py = y - this.opts.navHeight - (this.vh - this.opts.navHeight) / 2;
    const k0 = this.cam.k;
    const rest = this.fit(this.path).k;
    const k = Math.max(this.path.length > 1 ? rest * 0.04 : rest * 0.5, Math.min(rest * 60, k0 * dk));
    this.cam = { x: this.cam.x + px / k0 - px / k, y: this.cam.y + py / k0 - py / k, k };
  }

  /** The wheel stopped: enter what fills the screen, leave what has become small, or stay. */
  private wheelEnd = (): void => {
    this.wheel.on = false;
    const rest = this.fit(this.path).k;
    if (this.cam.k < rest * 0.72 && this.path.length > 1) {
      // Out as many levels as the camera has passed.
      let path = this.path.slice(0, -1);
      while (path.length > 1 && this.cam.k < this.fit(path).k * 0.72) path = path.slice(0, -1);
      void this.go(path);
      return;
    }
    let path = this.path;
    for (;;) {
      const next = this.world.links(path[path.length - 1]).find((l) => {
        const at = this.place([...path, l.child]);
        const r = (this.d / 2) * at.s * this.cam.k;
        const far = Math.hypot(at.x - this.cam.x, at.y - this.cam.y) * this.cam.k;
        return r > Math.min(this.vw, this.vh) * 0.4 && far < r;
      });
      if (!next) break;
      path = [...path, next.child];
    }
    if (path !== this.path) {
      void this.go(path);
      return;
    }
    if (this.world.hasContent(this.current)) {
      // A template is only used at scale 1.
      void this.go(this.path);
      return;
    }
    this.endMotion();
    this.plan();
  };

  /** What the host drew into a circle to be used: an editor, the actions on the rim. */
  private inHands = (e: Event): boolean => e.target instanceof Element && Boolean(e.target.closest('.edit, .over, .turn, .kids'));

  private onPress = (e: MouseEvent): void => {
    if (this.moving || this.panned || this.inHands(e)) return;
    const f = this.frameAt(e);
    const key = this.path.join('/');
    if (!f || !(f.path.join('/') === key || (f.path.length === this.path.length + 1 && f.path.join('/').startsWith(`${key}/`)))) return;
    this.world.press?.(f.path);
  };

  private frameAt(e: Event): Frame | undefined {
    for (const n of e.composedPath()) if (n instanceof HTMLElement && n.classList.contains('frame')) return this.frames.get(n.dataset.path!);
    return undefined;
  }

  private onDouble = (e: MouseEvent): void => {
    if (this.moving || this.inHands(e)) return;
    const f = this.frameAt(e);
    const key = this.path.join('/');
    // The first of the two presses opened it for writing.
    if (f && f.path.length === this.path.length + 1 && this.world.written?.(f.path)) return;
    if (f && f.path.join('/') === key) {
      // Inside the entered template a double click belongs to the template; beside it, it leaves.
      if (f.rect && e.composedPath().includes(f.rect)) return;
      e.preventDefault();
      void this.out();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    // One level at a time, also when the press lands on a circle inside the circle.
    if (f && f.path.join('/').startsWith(`${key}/`)) void this.go(f.path.slice(0, this.path.length + 1));
    else void this.out();
  };

  private onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    // An open popover or dialog takes Esc first.
    if (document.querySelector('dialog[open], :popover-open')) return;
    void this.out();
  };

  /** The press that ends a drag is not one on a circle. */
  private panned = false;
  /** Take a thing and put it elsewhere: what is in it comes along. */
  private drag(e: PointerEvent, f: Frame): void {
    const start = { x: e.clientX, y: e.clientY };
    const all = [...this.frames.values()].filter((g) => g === f || g.path.join('/').startsWith(`${f.path.join('/')}/`)).map((g) => ({ g, x: g.x, y: g.y }));
    let moved = false;
    const move = (m: PointerEvent) => {
      const [dx, dy] = [m.clientX - start.x, m.clientY - start.y];
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) f.el.classList.add('held');
      moved = this.panned = true;
      for (const { g, x, y } of all) {
        [g.x, g.y] = [x + dx / this.cam.k, y + dy / this.cam.k];
        g.el.style.transform = `translate(${g.x}px, ${g.y}px) scale(${g.s / g.size})`;
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (!moved) return;
      f.el.classList.remove('held');
      const at: [number, number] = [f.x / this.d, f.y / this.d];
      const far = Math.hypot(...at);
      // Not out of the circle it is in.
      if (this.path.length > 1 && far > 0.44) at[0] *= 0.44 / far, at[1] *= 0.44 / far;
      this.ease(() => this.world.move?.(this.current, f.id, at));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  /** Drag the background to pan. */
  private onPan = (e: PointerEvent): void => {
    this.panned = false;
    if (e.button !== 0 || this.moving || this.inHands(e)) return;
    const cur = this.frames.get(this.path.join('/'));
    if (cur?.rect && e.composedPath().includes(cur.rect)) return;
    if (this.world.hasContent(this.current)) return;
    const f = this.frameAt(e);
    if (f && f.path.length === this.path.length + 1 && this.world.movable?.(this.current, f.id)) return this.drag(e, f);
    const start = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y };
    let moved = false;
    const move = (m: PointerEvent) => {
      const dx = m.clientX - start.x;
      const dy = m.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = this.panned = true;
      this.cam.x = start.cx - dx / this.cam.k;
      this.cam.y = start.cy - dy / this.cam.k;
      this.write();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (moved) this.plan();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
}
