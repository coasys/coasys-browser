/**
 * The zoom plane: places inside places, one CSS transform on the plane element. The level one is in fills the window; seen
 * from outside it is a circle or a card.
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
import { botMark } from '../kinds/botof';
import type { Grip } from '../map/tilt';
import { type Field, fieldOf, WORDS_FROM } from '../map/arrange';
import { icon } from '../appearance/icon';
import { tintOf } from '../appearance/look';

export interface Link {
  child: string;
  /** Centre of the child, from the parent's centre, in parent diameters (-0.5 .. 0.5). */
  x: number;
  y: number;
  /** Diameter, or width, of the child in parent diameters. */
  d: number;
  /** How high it is for its width, when it is no circle. */
  r?: number;
  /** Its words are so much smaller. */
  scale?: number;
}

/** What is written on a circle, and how it looks. `tone` is what can be done with it, `look` what it is. */
export interface Label {
  name: string;
  kind?: string;
  hue: number;
  tone?: string;
  /** Drawn in the circle, behind its name. */
  picture?: string;
  /** What its orb is drawn from, when that is not its id. */
  face?: string;
  look?: string;
  /** Who is in it, as far as that is known. A name may be missing. */
  faces?: { did?: string; name: string; hue: number; picture?: string; ofName?: string }[];
  /** Something goes on in it now. */
  glow?: boolean;
  /** Something new was said there. */
  news?: boolean;
  /** So many things belong to it (when that is known), whether they stand beside it on this level, and how many of them had no room there. */
  kids?: { n?: number; beside: boolean; more: number };
  /** What it is drawn as. */
  form?: 'card' | 'disc' | 'field';
  /** Its kind as a word and as an icon, how far it is, who made it and when, and its next text. */
  word?: string;
  icon?: string;
  state?: string;
  by?: { name: string; hue: number; picture?: string; /** The person, when who wrote it is a bot of them. */ ofName?: string };
  when?: string;
  body?: string;
  /** What a place is to me, in a word or two. */
  line?: string;
  /** It came since I was here; it has no place yet; somebody put it where it is; what just happened to it. */
  fresh?: boolean;
  waits?: boolean;
  pinned?: boolean;
  said?: string;
  /** A model suggests it, and nobody has kept it yet; how much was said about it. */
  suggested?: boolean;
  /** Where it goes when it is kept. */
  goes?: string;
  talk?: string;
}
/** The other side of a card. */
export interface Back { who: string; did: string; when: string; address: string; signed: string; tone: string; kind: string; /** The person, when who said this is a bot of them. */ ofName?: string }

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
  /** They go down and across. */
  elbows?(id: string): boolean;
  /** Those that stand in rows under what was opened: one rail goes down beside them, and to each. */
  under?(id: string): Set<string>;
  /** Lines that have a way of their own, by the child they go to, corner by corner. */
  ways?(id: string): Map<string, [number, number, number?][]> | undefined;
  /** The way there may be another one than was asked for. */
  along?(path: string[]): string[];
  /** Of a level that is drawn as a map: where a child is that has no frame there, which one fills the window, and what the map takes. */
  spot?(id: string, child: string): Link | undefined;
  crosses?(id: string, x: number, y: number, span: number): string | undefined;
  extent?(id: string): { w: number; h: number; near: number } | undefined;
  /** The camera never leaves its rest there: nothing gets nearer or further. */
  stays?(id: string): boolean;
  /** What hangs on a child stands at its right, and not below it. */
  rightward?(id: string): boolean;
  /** The next of what hangs on a child, where not all of it is there. */
  next?(level: string, id: string): boolean;
  /** What belongs to a child goes beside it, or into it. */
  toggle?(level: string, id: string): void;
  /** What hangs on a child, and goes where it goes. */
  hangs?(level: string, id: string): Set<string>;
  /** Somebody may take a child and put it elsewhere on the level. */
  movable?(level: string, id: string): boolean;
  move?(level: string, id: string, at: [number, number]): void;
  /** The other side of what can be turned around. */
  back?(id: string): Back | undefined;
  /** What fits, and how big, goes by the free part of the window. True when that made a difference. */
  setField?(f: Field): boolean;
  /** Whether what is in it can be seen from outside, as small shapes. */
  inside?(id: string): boolean;
  /** So far, in px, a level that is higher than the window is scrolled down from its lower end. */
  scrolled?(id: string): number;
  /** The sheet the fields of a record stand on. */
  paper?(id: string): { x: number; y: number; w: number; h: number } | undefined;
  /** Somebody is on the way to it: what it shows then is worked out now. */
  heading?(id: string | undefined): void;
  /** Where things would go, while somebody thinks about it. */
  ghosts?(id: string): { child: string; from?: Link; to: Link }[];
  /** Yes or no to what a model suggests. */
  judge?(id: string, keep: boolean): void;
  /** Another place for it, before that. */
  goesElse?: (id: string) => void;
  /** Somebody looked at a thing: it is not new any more. */
  touch?(id: string): void;
  /** A press on a circle, or on one inside it: true when it was for the circle itself and not for going in. */
  press?(path: string[]): boolean;
  /** Whether a press on it is for writing: a double click then does not go in. */
  written?(path: string[]): boolean;
  /** The children to draw now. Empty for a frame that shows its template. */
  links(id: string): Link[];
  /** Frames that draw content (a template) rather than children. */
  hasContent(id: string): boolean;
  mount(id: string, host: HTMLElement): Content;
  /** What is drawn there, by a name: another one is drawn anew. */
  contentOf?(id: string): string;
  /** The view a thing is drawn with on its card, at so many pixels, or none: then it is its name and what is in it. */
  card?(id: string, px: number, entered: boolean): string | undefined;
  mountCard?(id: string, view: string, el: HTMLElement): Content;
}

export interface Motion {
  from: string;
  to: string;
  frames: number[];
  /** The frames of the 400 ms after the camera stopped: states change and content mounts there. */
  after: number[];
}

/** What the host has at the sides of the window, in pixels: a level keeps clear of it. */
export interface Edges { left: number; right: number; top: number; bottom: number }
export interface PlaneOptions {
  liveCap: number;
  previewCap: number;
  /** Measurement only: keep this many content frames live, whatever their size on screen. */
  forceLive?: number;
  /** When frames own a compositor layer. */
  layers: 'always' | 'motion' | 'none';
  /** The bar at the top. */
  nav: () => number;
  /** What the host has beside the plane on the right at a level. */
  side?: (id: string) => number;
  /** And on the left. */
  left?: (id: string) => number;
  /** And under the bar. */
  top?: (id: string) => number;
  /** What stands at the lower edge: a page that fills the level ends above it. On a map it only lies over the ground. */
  foot?: (id: string) => number;
  /** Something said for a while above the things of a level: they stand below it, and nothing is measured anew for it. */
  said?: (id: string) => number;
  /** What is kept free around the things of a level, the same on every one: the tray, the rail, what is said at the top. */
  edges: () => Edges;
}

interface Frame {
  id: string;
  picture?: string;
  /** The parent it is drawn in, and the path from the root. */
  path: string[];
  el: HTMLElement;
  rect?: HTMLElement;
  content?: Content;
  /** Which one it is. */
  drawn?: string;
  state: FrameState;
  x: number;
  y: number;
  s: number;
  /** What part of the full size it is laid out at. */
  size: number;
  usedAt: number;
  back?: HTMLElement;
  faces?: string;
  card?: { view: string; el: HTMLElement; content: Content; /** Its kind and its name, on the one somebody is in. */ top?: HTMLElement };
  form?: string;
  /** How high it is drawn at rest. */
  high0?: number;
  /** Two levels up and more, and whether it is hidden for that. */
  high?: boolean;
  huge?: boolean;
}

const LABEL_BELOW = 100;
const LIVE_ABOVE = 600;
const FAR_AT_ONCE = 24;
/** How many levels above the parent keep their mounted neighbours. */
const KEEP_ABOVE = 3;
const ENTER_MS = 460;
const HUGE = 8;
/** To make room for what came beside the plane: short, the circles wait for it. */
const ASIDE_MS = 240;
/** So wide the card of a thing is when one is in it. */
const LARGE = 620;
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
/** On a map a double press so many pixels beside a thing is for it. */
const BESIDE = 14;

/** A change of places is one movement of 460 ms. */
const SETTLED = 500;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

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
  private anim?: { t0: number; from: { x: number; y: number; k: number }; to: { x: number; y: number; k: number }; ms: number; done: () => void; /** To another level, and not only to make room on this one. */ way?: string[] };
  private wheel = { dk: 1, dx: 0, dy: 0, x: 0, y: 0, idle: 0 as unknown as ReturnType<typeof setTimeout>, on: false };
  private mountQueue: string[] = [];
  private mountTimer = 0;
  private motion?: { from: string; to: string; frames: number[]; last: number };
  readonly listeners = { /** The camera moved: once per frame. */ camera: new Set<() => void>(), path: new Set<(path: string[]) => void>(), motion: new Set<(m: Motion) => void>(), states: new Set<() => void>(), moving: new Set<(on: boolean) => void>(), /** The way the camera starts to. */ bound: new Set<(path: string[]) => void>(), /** Things were laid out, or moved in the hand. */ drawn: new Set<() => void>() };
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
    const pane = document.createElement('div');
    pane.className = 'pane';
    host.append(this.el, pane);
    this.string.setAttribute('viewBox', '-0.5 -0.5 1 1');
    this.string.classList.add('strings');
    this.sheet.className = 'paper';
    this.el.append(this.string, this.sheet);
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
    window.addEventListener('click', this.onFirst, true);
    window.addEventListener('dblclick', this.onSecond, true);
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
    window.removeEventListener('click', this.onFirst, true);
    window.removeEventListener('dblclick', this.onSecond, true);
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
  /** The level the camera flies to, for as long as it does: a flight that was cut off leads nowhere. */
  get bound(): string[] | undefined {
    return this.anim?.way;
  }
  /** One may come to another level by this. When a level only makes room for something beside it, one does not. */
  get between(): boolean {
    return Boolean(this.bound) || this.wheel.on;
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
  /** What stands on the level one is in, with what is in the hand where it is now. */
  placed(): Link[] {
    const held = this.shift;
    return this.world.links(this.current).map((l) => (held?.own.has(l.child) ? { ...l, x: l.x + held.x, y: l.y + held.y } : l));
  }
  /** The level's diameter in pixels at rest, its free part in these, and the layer right under its things. */
  get span(): number {
    return this.d;
  }
  free: Field = { w: 1, h: 1, px: 1 };
  get under(): number {
    return 2 * this.path.length + 1;
  }
  /** Which thing of the level a piece of the page is on. */
  idAt(n: Element): string | undefined {
    const f = this.frames.get(n.closest<HTMLElement>('.frame')?.dataset.path ?? '');
    return f && f.path.length === this.path.length + 1 ? f.id : undefined;
  }
  /** Where a child of the level one is in stands in it. */
  where(id: string): Link | undefined {
    return this.world.links(this.current).find((l) => l.child === id) ?? this.world.spot?.(this.current, id);
  }
  /** A point of the screen, on the level one is in: from its centre, in its diameters. Undefined beside it. */
  spot(x: number, y: number): [number, number] | undefined {
    const box = this.host.getBoundingClientRect();
    const at = (v: number, half: number, c: number) => ((v - half) / this.cam.k + c) / this.d;
    const spot: [number, number] = [at(x - box.left, this.vw / 2, this.cam.x), at(y - box.top, this.nav + (this.vh - this.nav) / 2, this.cam.y)];
    return Math.hypot(...spot) <= 0.6 ? spot : undefined;
  }
  /** Where the middle of a frame is on the screen now, and how big it is by its size at rest: for what the host draws behind it. */
  seen(path: string[]): { x: number; y: number; k: number } {
    const at = this.place(path);
    return { x: this.vw / 2 + (at.x - this.cam.x) * this.cam.k, y: this.nav + (this.vh - this.nav) / 2 + (at.y - this.cam.y) * this.cam.k, k: at.s * this.cam.k };
  }
  /** Where that is when one is there. */
  resting(id: string): { x: number; y: number } {
    const e = this.opts.edges();
    const [side, content] = [this.side(id), this.world.hasContent(id)];
    return { x: this.vw / 2 - (side + (content ? 0 : e.right - e.left)) / 2, y: this.nav + (this.vh - this.nav) / 2 - (content ? this.foot(id) : e.bottom - e.top) / 2 };
  }
  /** The host drew a frame elsewhere: it is put where it belongs with the next change. */
  loose(path: string[]): void {
    const f = this.frames.get(path.join('/'));
    if (f) f.x = NaN;
  }
  /** Go at once to where the level one is in is at rest: it was scrolled. */
  still(): void {
    if (this.moving) return;
    this.cam = this.fit(this.path);
    this.write();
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

  private get nav(): number {
    return this.opts.nav();
  }
  private side(id = this.current): number {
    return this.opts.side?.(id) ?? 0;
  }
  private left(id = this.current): number {
    return this.opts.left?.(id) ?? 0;
  }
  /** Both sides, as one thing that can change. */
  private sides = (): string => `${this.left()} ${this.side()} ${this.top()} ${this.foot()}`;
  private top(id = this.current): number {
    return this.opts.top?.(id) ?? 0;
  }
  private foot(id = this.current): number {
    return this.opts.foot?.(id) ?? 0;
  }
  /** The window, or what stands beside the plane, is another. A level is worked out again in the room it has now. */
  private measure(): void {
    const box = this.host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const side = this.side() + this.left();
    // The observer calls once at the start too: nothing changed then, and a flight must not end by it.
    const same = () => box.width === this.vw && box.height === this.vh && this.sides() === this.aside;
    if (same()) return;
    // A flight ends where it was going, and is not dropped on the way: then one would be nowhere, and the plane would go on as if it moved.
    if (this.anim) {
      this.land(this.anim);
      if (same()) return;
    }
    this.vw = box.width;
    this.vh = box.height;
    this.aside = this.sides();
    // Even sizes, so a template at rest sits on whole pixels.
    this.w = Math.floor((this.vw - side) / 2) * 2;
    this.h = Math.floor((this.vh - this.nav - this.top() - this.foot()) / 2) * 2;
    const e = this.opts.edges();
    // A level is worked out for the window. What opens at its sides makes the stage smaller, and moves nothing on it (`stage`).
    const field = fieldOf(Math.max(200, this.vw - e.left - e.right), Math.max(200, this.vh - this.nav - e.top - e.bottom));
    // The circle around that part is the level: so a level at rest is as big as it is drawn, and a pixel is a pixel.
    this.d = field.px;
    this.free = field;
    this.world.setField?.(field);
    this.el.style.setProperty('--free', (field.h / 2).toFixed(4));
    this.el.style.setProperty('--w', `${this.w}px`);
    this.el.style.setProperty('--high', `${this.h}px`);
    this.el.style.setProperty('--d', `${this.d}px`);
    if (this.anim) (this.anim = undefined), this.endMotion();
    this.away = undefined;
    this.layout();
    this.cam = this.fit(this.path);
    this.write();
    this.plan();
  }
  private aside = '0 0 0 0';

  /**
   * Where a level is on the screen at rest: its middle, and how big. Without a panel it is as big as it was worked out. With one all of
   * its things go into the part that is free: moved as little as can be, and smaller when they have to be.
   */
  private stage(id: string): { x: number; y: number; k: number } {
    const e = this.opts.edges();
    const said = this.opts.said?.(id) ?? 0;
    const [left, side, top] = [this.left(id), this.side(id), this.top(id) + said];
    const under = this.nav + top;
    if (this.world.hasContent(id)) return { x: (this.vw + left - side) / 2, y: under + (this.vh - under - this.foot(id)) / 2 + (this.world.scrolled?.(id) ?? 0), k: 1 };
    const base = { x: (this.vw + e.left - e.right) / 2, y: (this.vh + this.nav + e.top - e.bottom) / 2 + (this.world.scrolled?.(id) ?? 0), k: 1 };
    if (!left && !side && !top) return base;
    const d = this.d;
    const boxes = this.world.links(id).map((l) => [l.x - l.d / 2, l.y - (l.d * (l.r ?? 1)) / 2, l.x + l.d / 2, l.y + (l.d * (l.r ?? 1)) / 2].map((v) => v * d));
    const paper = this.world.paper?.(id);
    if (paper) boxes.push([paper.x - paper.w / 2, paper.y - paper.h / 2, paper.x + paper.w / 2, paper.y + paper.h / 2 + 50 / d].map((v) => v * d));
    const map = this.world.extent?.(id);
    if (map) boxes.push([-map.w / 2, -map.h / 2, map.w / 2, map.h / 2].map((v) => v * d));
    // The card of a thing one is in stands in the middle, and is as wide as it is made.
    if (!boxes.length) return { x: (this.vw + left - side) / 2, y: under + (this.vh - under) / 2, k: 1 };
    const all = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...boxes.map((b) => b[i])));
    // With the handles at their corners. Above and below there is room for these already.
    const [x0, y0, x1, y1] = [all[0] - 8, all[1], all[2] + 24, all[3]];
    const [west, east, north, south] = [left + e.left, this.vw - (side ? side + 16 : e.right), under + (said ? 16 : e.top), this.vh - e.bottom];
    // What comes or goes while somebody looks does not move the picture, as long as all of it can be seen.
    const key = `${this.sides()} ${said} ${d}`;
    const had = this.stages.get(id);
    if (had?.key === key && had.x + x0 * had.k >= west - 1 && had.x + x1 * had.k <= east + 1 && had.y + y0 * had.k >= north - 1 && had.y + y1 * had.k <= south + 1) return had;
    const k = Math.max(0.35, Math.min(1, (east - west) / (x1 - x0), (south - north) / (y1 - y0)));
    const hold = (v: number, from: number, to: number) => (from > to ? (from + to) / 2 : Math.max(from, Math.min(to, v)));
    const now = { key, x: hold(base.x, west - x0 * k, east - x1 * k), y: hold(base.y, north - y0 * k, south - y1 * k), k };
    this.stages.set(id, now);
    return now;
  }
  /** The upper right corner of the free part of the window, in the pixels of the level: what can be done with the level itself hangs there. */
  corner(): { x: number; y: number } {
    const s = this.stage(this.current);
    return { x: Math.round((this.vw - this.side() - 14 - s.x) / s.k), y: Math.round((this.nav + this.top() - s.y) / s.k) };
  }
  private stages = new Map<string, { key: string; x: number; y: number; k: number }>();
  /** The camera that shows a frame at rest. */
  private fit(path: string[]): { x: number; y: number; k: number } {
    const at = this.place(path);
    const s = this.stage(path[path.length - 1]);
    const k = s.k / at.s;
    return { x: at.x + (this.vw / 2 - s.x) / k, y: at.y + (this.nav + (this.vh - this.nav) / 2 - s.y) / k, k };
  }
  /** The part of the window where nothing of the browser stands, in parts of the level from its middle. */
  room(): { x0: number; y0: number; x1: number; y1: number } {
    const s = this.stage(this.current);
    const [x, y] = [(v: number) => (v - s.x) / (s.k * this.d), (v: number) => (v - s.y) / (s.k * this.d)];
    return { x0: x(this.left() + 12), y0: y(this.nav + this.top() + 48), x1: x(this.vw - this.side() - 12), y1: y(this.vh - 12) };
  }
  /** How big a level is drawn at rest, of what it was worked out for. */
  rest = 1;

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
    return now ?? this.world.spot?.(parent, child) ?? this.known.get(key) ?? { child, x: 0, y: 0, d: 0.3 };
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
        // Only a group shows from outside what is in it, as shapes: a card and a place say what they are.
        if (i === this.path.length - 1 && this.world.inside?.(link.child))
          for (const l of this.world.links(link.child)) out.push([...child, l.child]);
      }
    }
    return out;
  }

  private layout(): void {
    const keep = new Set<string>();
    let made = 0;
    this.more = false;
    const rest = (this.rest = this.fit(this.path).k);
    this.el.style.setProperty('--rest', rest.toFixed(4));
    const outer = this.path.length > 1 ? this.stage(this.path[this.path.length - 2]).k : 1;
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
        if (this.easing && path.length === this.path.length + 1) f.el.classList.add('sprout');
        const by = this.easing && path.length === this.path.length + 1 ? this.world.lines?.(this.current).find(([, b]) => b === path[path.length - 1])?.[0] : undefined;
        const from = by && this.easing!.get(by);
        if (from) {
          f.el.style.transform = `translate(${from.x * this.d}px, ${from.y * this.d}px) scale(${from.d * 0.4})`;
          void f.el.offsetWidth;
        }
      }
      const at = this.place(path);
      if (path.length === this.path.length + 1) [at.x, at.y] = [Math.round(at.x), Math.round(at.y)];
      const depth = path.length - this.path.length;
      // What stands beside the one somebody is in is drawn as it will be when one is out again: with its words at their size.
      const beside = depth === 0 && path.length > 1 && key !== this.path.join('/') && path.slice(0, -1).join('/') === this.path.slice(0, -1).join('/');
      const size = depth === 1 ? Math.round(this.d * at.s * rest) / this.d : beside ? Math.round(this.d * this.link(path[path.length - 2], path[path.length - 1]).d * outer) / this.d : 1;
      // What is in the hand stays in it, whatever comes in meanwhile: only the hand moves it, and it is put down where the hand is.
      const n = this.path.length;
      if (this.shift?.own.has(f.path[n]) && f.path.length > n && !Number.isNaN(f.x) && f.el.style.transform && f.path.slice(0, n).join('/') === this.path.join('/')) [at.x, at.y] = [f.x, f.y];
      if (f.x !== at.x || f.y !== at.y || f.s !== at.s || f.size !== size || !f.el.style.transform) {
        Object.assign(f, at, { size });
        f.el.style.transform = `translate(${at.x}px, ${at.y}px) scale(${at.s / size})`;
        f.el.style.setProperty('--d', size === 1 ? null : `${this.d * size}px`);
        f.el.style.setProperty('--size', size === 1 ? null : String(size));
        const r = depth > 0 || beside ? this.link(path[path.length - 2], path[path.length - 1]).r : undefined;
        f.el.style.setProperty('--r', r === undefined ? null : r.toFixed(4));
        // What there is room for: a kind, a name and more, or the name alone.
        const high = this.d * size * (r ?? 1);
        f.high0 = high;
        f.el.classList.toggle('sib', beside);
        const scale = depth > 0 || beside ? this.link(path[path.length - 2], path[path.length - 1]).scale : undefined;
        f.el.style.setProperty('--scale', scale === undefined ? null : scale.toFixed(3));
        this.fits(f);
        this.face(f);
      }
      const mine = key === this.path.join('/');
      f.el.classList.toggle('current', mine);
      // A level fills the window: what stands around it is seen on the way in and out only.
      f.el.classList.toggle('aside', !mine && !key.startsWith(`${this.path.join('/')}/`));
      f.high = path.length < this.path.length - 1 || (path.length < this.path.length && key !== this.path.slice(0, -1).join('/'));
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
    this.sift();
    this.strings();
    for (const fn of this.listeners.drawn) fn();
    this.ground();
    this.fill();
  }
  /** How much nearer the camera is than at rest: what is too small for words then may have them now. */
  private nearer = 1;
  private fits(f: Frame): void {
    const [w, high] = [this.d * f.size * this.nearer, (f.high0 ?? 0) * this.nearer];
    const room = !(f.path.length === this.path.length + 1 || f.el.classList.contains('sib')) || f.form !== 'card' ? '' : w < WORDS_FROM ? ((this.rest < 1 || this.world.ways?.(this.current)) && w >= 64 && high >= 32 ? 'name' : 'tiny') : high >= 96 ? '' : high >= 66 ? 'low' : 'bare';
    if ((f.el.dataset.size ?? '') === room) return;
    if (room) f.el.dataset.size = room;
    else delete f.el.dataset.size;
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
    const data = f.el.dataset;
    const set = (name: string, value: string | undefined) => { if (value) { if (data[name] !== value) data[name] = value; } else if (name in data) delete data[name]; };
    set('tint', tintOf(label.hue));
    set('tone', label.tone);
    set('look', label.look);
    set('form', (f.form = label.form ?? 'disc'));
    set('fresh', label.fresh ? 'yes' : undefined);
    set('news', label.news ? 'yes' : undefined);
    set('waits', label.waits ? 'yes' : undefined);
    set('suggested', label.suggested ? 'yes' : undefined);
    set('pinned', label.pinned ? 'yes' : undefined);
    set('only', label.line === 'Read only' ? 'read' : undefined);
    f.el.toggleAttribute('data-glow', Boolean(label.glow));
    f.el.toggleAttribute('data-inside', Boolean(this.world.inside?.(f.id) && this.world.links(f.id).length));
    this.faces(f, label.faces ?? []);
    if (label.look === 'card' && this.world.back && !f.el.querySelector(':scope > .turn')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'turn';
      b.title = 'Turn it around: who said this (T)';
      b.setAttribute('aria-label', `Turn ${label.name} around`);
      b.innerHTML = ICON.turn;
      b.onclick = () => this.turn(f.path);
      f.el.append(b);
    }
    if (label.form === 'card' && !f.el.querySelector(':scope > .tie-dot')) {
      const dot = document.createElement('i');
      dot.className = 'tie-dot';
      dot.title = 'Pull it to another card to connect them';
      f.el.append(dot);
    }
    if (f.card?.top) this.crown(f.card.top, label);
    if (f.back) this.behind(f);
    this.bud(f, label);
    const orb = label.look === 'ring' || label.look === 'closed' ? (label.picture ?? '') : undefined;
    const from = (label.face ?? f.id).replace(/~\d+$/, '');
    if (f.picture !== orb || (orb !== undefined && f.el.children[0].firstElementChild?.getAttribute('hash') !== from)) {
      f.picture = orb;
      const face = document.createElement('we-avatar');
      face.setAttribute('shape', 'circle');
      face.setAttribute('hash', from);
      if (orb) face.setAttribute('image', orb);
      f.el.children[0].replaceChildren(...(orb === undefined ? [] : [face]));
    }
    const cap = f.el.children[1] as HTMLElement;
    const text = JSON.stringify([label.name, label.kind, label.line, label.word, label.icon, label.state, label.when, label.by, label.body, label.said, label.glow, label.kids?.n, f.form, label.suggested, label.goes, label.talk]);
    if (cap.dataset.text === text) return;
    cap.dataset.text = text;
    const make = (tag: string, cls: string, words = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = words; return e; };
    const name = make('b', 't', label.name);
    name.title = label.name;
    const said = label.said ? [make('span', 'told', label.said)] : [];
    if (f.form === 'card') {
      const k = make('span', 'k');
      k.append(icon(label.icon), make('em', '', `${label.suggested ? 'Suggested · ' : ''}${label.word ?? label.kind ?? ''}`));
      const m = make('span', 'm');
      if (label.tone === 'refused' || label.tone === 'sending') m.append(make('span', 'why', label.kind));
      else {
        if (label.state) m.append(make('span', 'st', label.state));
        if (label.talk) m.append(make('span', 'in', label.talk));
        if (label.kids?.n) m.append(make('span', 'in', `${label.kids.n} ${label.kids.beside ? 'beside' : 'inside'}`));
        if (label.when) m.append(make('span', 'when', label.when));
        // Who wrote it, in words: a face stands for somebody who is there.
        if (label.by) {
          const by = make('span', 'by', label.by.name);
          if (label.by.ofName) by.append(botMark(label.by.ofName));
          m.append(by);
        }
      }
      if (label.suggested && this.world.judge) {
        const yes = make('span', 'judge');
        for (const [text, keep] of [['Keep', true], ['Skip', false]] as const) {
          const b = make('button', keep ? 'yes' : '', text) as HTMLButtonElement;
          b.type = 'button';
          b.dataset.judge = keep ? 'keep' : 'skip';
          for (const e of ['pointerdown', 'dblclick'] as const) b.addEventListener(e, (x) => x.stopPropagation());
          b.onclick = (e) => { e.stopPropagation(); yes.remove(); this.world.judge!(f.id, keep); };
          yes.append(b);
        }
        // In the smallest cards there is no line for the kind: then it is said beside the buttons.
        m.replaceChildren(yes, make('span', 'maybe', 'Suggested'), ...(label.talk ? [make('span', 'in', label.talk)] : []));
      }
      const goes = label.goes ? [make('button', 'goes', label.goes) as HTMLButtonElement] : [];
      for (const b of goes) {
        b.type = 'button';
        b.title = 'Change where it goes';
        for (const e of ['pointerdown', 'dblclick'] as const) b.addEventListener(e, (x) => x.stopPropagation());
        b.onclick = (e) => { e.stopPropagation(); this.world.goesElse?.(f.id); };
      }
      cap.replaceChildren(k, name, ...goes, ...(label.body && !label.goes ? [make('span', 'body', label.body)] : []), m, ...said);
    } else if (f.form === 'field') cap.replaceChildren(make('span', 'k', label.tone === 'empty' ? '' : (label.kind ?? '')), name);
    else {
      const line = make('span', 'line');
      if (label.icon !== undefined) line.append(icon(label.icon));
      line.append(make('em', '', label.line ?? label.kind ?? ''));
      cap.replaceChildren(name, line, ...(label.glow ? [make('span', 'callw', 'Call')] : []), ...said);
    }
  }
  private dot(p: { did?: string; name: string; hue: number; picture?: string }): HTMLElement {
    const e = document.createElement('span');
    e.className = 'dot';
    e.title = p.name || 'a member';
    if (p.did) e.dataset.person = p.did;
    e.dataset.tint = tintOf(p.hue);
    if (p.picture) e.style.backgroundImage = `url(${JSON.stringify(p.picture)})`;
    else e.textContent = [...p.name.replace(/^did:\w+:/, '')][0]?.toUpperCase() ?? '?';
    return e;
  }

  /** The handle on the rim of what holds things: it brings them out beside it, or puts them back. Pressed, dragged, or with Space. */
  private bud(f: Frame, label: Label): void {
    let bud = f.el.querySelector<HTMLButtonElement>(':scope > .kids');
    let fold = f.el.querySelector<HTMLElement>(':scope > .fold');
    if (!label.kids) return bud?.remove(), fold?.remove();
    const { n, beside, more } = label.kids;
    if (!bud) {
      bud = document.createElement('button');
      bud.type = 'button';
      bud.className = 'kids';
      bud.innerHTML = ICON.bud;
      bud.onpointerdown = (e) => this.pull(e, f);
      bud.onclick = (e) => { if (e.detail === 0 || !this.pulled) this.swing(f.id); this.pulled = false; };
      f.el.append(bud);
    }
    bud.classList.toggle('out', beside);
    bud.title = `${n ?? 'Some'} ${beside ? 'beside it: put them inside' : 'inside: show them here'} (Space)`;
    bud.dataset.n = beside || !n ? '' : String(n);
    bud.setAttribute('aria-label', bud.title);
    bud.setAttribute('aria-expanded', String(beside));
    if (!more) return void fold?.remove();
    if (!fold) {
      fold = document.createElement('span');
      fold.className = 'fold';
      fold.onpointerdown = (e) => e.stopPropagation();
      fold.onclick = (e) => { e.stopPropagation(); this.ease(() => { this.world.next?.(this.current, f.id); }); };
      f.el.append(fold);
    }
    fold.classList.toggle('mid', Boolean(this.world.rightward?.(this.current)));
    fold.textContent = `+${more}`;
    fold.title = this.world.ways?.(this.current) ? `${more} more: show the next ones` : `${more} more have no room here. Go in to see them.`;
  }
  swing(id: string): void {
    this.ease(() => this.world.toggle?.(this.current, id));
  }
  private pulled = false;
  /** Drag the handle outward and they come along; let go, and it settles to the nearer end. */
  private pull(e: PointerEvent, f: Frame): void {
    if (e.button || this.moving) return;
    e.stopPropagation();
    const beside = this.world.label(f.id).kids!.beside;
    let far = 0;
    const move = (m: PointerEvent) => {
      const [dx, dy] = [m.clientX - e.clientX, m.clientY - e.clientY];
      far = Math.hypot(dx, dy);
      if (far < 6) return;
      this.pulled = true;
      this.el.classList.add('pulling');
      const bud = f.el.querySelector<HTMLElement>(':scope > .kids')!;
      const k = Math.min(1, 70 / far);
      bud.style.translate = `${dx * k}px ${dy * k}px`;
      // Those that stand beside it follow the hand on their way in.
      const by = new Map(this.world.links(this.current).map((l) => [l.child, l]));
      const home = by.get(f.id);
      if (beside && home) for (const [a, b] of this.world.lines?.(this.current) ?? []) {
        const g = a === f.id ? this.frames.get([...this.path, b].join('/')) : undefined;
        const to = by.get(b);
        if (g && to) g.el.style.transform = `translate(${(to.x + (home.x - to.x) * Math.min(0.75, far / 220)) * this.d}px, ${(to.y + (home.y - to.y) * Math.min(0.75, far / 220)) * this.d}px) scale(${g.s / g.size})`;
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      f.el.querySelector<HTMLElement>(':scope > .kids')?.style.removeProperty('translate');
      this.el.classList.remove('pulling');
      if (!this.pulled) return;
      for (const g of this.frames.values()) if (g.path.length === this.path.length + 1) g.x = NaN;
      if (far > 45) this.swing(f.id);
      else this.ease(() => {});
      setTimeout(() => (this.pulled = false));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  /** The people of a place, on its ring. As many as there is room for. */
  private faces(f: Frame, all: { did?: string; name: string; hue: number; picture?: string }[]): void {
    const now = JSON.stringify(all);
    if ((f.faces ?? '[]') === now) return;
    f.faces = now;
    f.el.querySelector(':scope > .faces:not(.ring)')?.remove();
    if (!all.length) return;
    const box = document.createElement('div');
    box.className = 'faces';
    const some = all.slice(0, all.length > 4 ? 3 : 4);
    const spots = some.map((p) => this.dot(p));
    if (all.length > some.length) {
      const e = document.createElement('span');
      e.className = 'dot more';
      e.textContent = `+${all.length - some.length}`;
      e.title = `${all.length - some.length} more`;
      spots.push(e);
    }
    spots.forEach((e, i) => {
      // Along the rim of the orb, from the upper right down.
      const a = -1.12 + i * 0.4;
      e.style.setProperty('--x', (Math.cos(a) * 0.34).toFixed(4));
      e.style.setProperty('--y', (Math.sin(a) * 0.34 - 0.16).toFixed(4));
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
    this.easeEnd = window.setTimeout(() => this.el.classList.remove('easing'), SETTLED);
  }
  private easing?: Map<string, Link>;
  private easeEnd = 0;
  /** Lines from what something belongs to, in its colour. They are drawn once per change, under the cards. */
  private strings(): void {
    const lines = this.world.lines?.(this.current) ?? [];
    const by = new Map<string, string>();
    const held = this.shift;
    const at = new Map(this.world.links(this.current).map((l) => [l.child, held?.own.has(l.child) ? { ...l, x: l.x + held.x, y: l.y + held.y } : l]));
    const p = (n: number) => n.toFixed(4);
    const elbows = this.world.elbows?.(this.current);
    const under = this.world.under?.(this.current);
    const ways = this.world.ways?.(this.current);
    for (const [a, b] of lines) {
      const [from, to] = [at.get(a), at.get(b)];
      if (!from || !to) continue;
      const way = held?.own.has(a) || held?.own.has(b) ? undefined : ways?.get(b);
      if (way) { by.set(a, `${by.get(a) ?? ''}${corners(way, 7 / this.d)}`); continue; }
      if (under?.has(b) && to.y - (to.d * (to.r ?? 1)) / 2 > from.y + (from.d * (from.r ?? 1)) / 2) {
        // One rail down the left edge of the branch, along each row, and into every card.
        const q = (to.scale ?? 1) / this.d;
        const [x0, y0, y1, x1] = [from.x - from.d / 2 + 9 * q, from.y + (from.d * (from.r ?? 1)) / 2, to.y - (to.d * (to.r ?? 1)) / 2, to.x - to.d / 2 + 16 * q];
        by.set(a, `${by.get(a) ?? ''}M${p(x0)} ${p(y0)}V${p(y1 - 6 * q)}H${p(x1)}V${p(y1)}`);
        continue;
      }
      // Out of the side that looks at it, and into the side that looks back.
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const [hf, ht] = [(from.d * (from.r ?? 1)) / 2, (to.d * (to.r ?? 1)) / 2];
      const across = Math.abs(dy) < hf + ht + 14 / this.d;
      const [x0, y0, x1, y1] = across ? [from.x + (Math.sign(dx) * from.d) / 2, from.y, to.x - (Math.sign(dx) * to.d) / 2, to.y] : [from.x, from.y + Math.sign(dy) * hf, to.x, to.y - Math.sign(dy) * ht];
      const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
      if (elbows && !across) {
        // Down from the parent, along the same rail for all of its row, and down to each.
        const rail = from.y + Math.sign(dy) * (hf + 22 / this.d);
        const turn = Math.min(8 / this.d, Math.abs(x1 - x0) / 2, Math.abs(y1 - rail)) || 0;
        const [sx, sy] = [Math.sign(x1 - x0), Math.sign(dy)];
        by.set(a, `${by.get(a) ?? ''}M${p(x0)} ${p(y0)}V${p(rail)}${turn ? `H${p(x1 - sx * turn)}Q${p(x1)} ${p(rail)} ${p(x1)} ${p(rail + sy * turn)}` : ''}V${p(y1)}`);
        continue;
      }
      by.set(a, `${by.get(a) ?? ''}M${p(x0)} ${p(y0)}C${across ? `${p(mx)} ${p(y0)} ${p(mx)} ${p(y1)}` : `${p(x0)} ${p(my)} ${p(x1)} ${p(my)}`} ${p(x1)} ${p(y1)}`);
    }
    const paths = [...by].map(([a, d]) => `<path data-tint="${tintOf(this.world.label(a).hue)}" d="${d}"/>`);
    for (const { from, to } of this.world.ghosts?.(this.current) ?? []) {
      const h = to.d * (to.r ?? 1);
      if (from) paths.push(`<path class="plan" d="M${p(from.x)} ${p(from.y)}L${p(to.x)} ${p(to.y)}"/>`);
      paths.push(`<rect class="plan" x="${p(to.x - to.d / 2)}" y="${p(to.y - h / 2)}" width="${p(to.d)}" height="${p(h)}" rx="${p(12 / this.d)}"/>`);
    }
    const now = this.path.join('/') + this.d + this.rest + paths.join('');
    if (now === this.string.dataset.now) return;
    this.string.dataset.now = now;
    this.string.style.setProperty('--px', String(1 / (this.d * this.rest)));
    this.string.innerHTML = paths.join('');
  }
  /** What a level has under its things: the sheet a record's fields stand on. */
  private ground(): void {
    const sheet = this.world.paper?.(this.current);
    this.sheet.hidden = !sheet;
    this.sheet.style.zIndex = String(2 * this.path.length + 1);
    if (sheet) {
      const label = this.world.label(this.current);
      const now = JSON.stringify([sheet, label.name, label.word, label.state, label.icon, this.d]);
      if (now !== this.sheet.dataset.now) {
        this.sheet.dataset.now = now;
        this.sheet.dataset.tint = tintOf(label.hue);
        this.sheet.style.cssText += `;left:${sheet.x * this.d}px;top:${sheet.y * this.d}px;width:${sheet.w * this.d}px;height:${sheet.h * this.d}px`;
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
  private sheet = document.createElement('div');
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
    const row = (what: string, text: string, tone = '', title = text) => {
      const e = document.createElement('p');
      const [k, v] = [document.createElement('span'), document.createElement('b')];
      k.textContent = what;
      v.textContent = text;
      v.title = title;
      if (tone) v.dataset.signed = tone;
      else if (/address|agent/.test(what)) v.className = 'mono';
      e.append(k, v);
      return e;
    };
    const cut = (s: string) => (s.length > 22 ? `${s.slice(0, 11)}…${s.slice(-7)}` : s);
    const head = document.createElement('span');
    head.className = 'k';
    head.textContent = `${b.kind} · who said this`;
    const by = row('by', b.who);
    if (b.ofName) by.append(botMark(b.ofName));
    f.back.replaceChildren(head, by, ...(b.did ? [row('agent', cut(b.did), '', b.did)] : []), row('when', b.when), row('address', cut(b.address), '', b.address), row('signature', b.signed, b.tone || 'none'));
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

  /**
   * What is two levels up and more is hundreds of times as big as the window. Drawn like that the graphics card stands still,
   * for seconds or for good. It is seen on the way out, when the camera has come so far that it is a few times too big.
   */
  private sift(): void {
    for (const f of this.frames.values()) {
      const huge = Boolean(f.high) && (f.s / f.size) * this.cam.k > HUGE;
      if (huge !== Boolean(f.huge)) f.el.classList.toggle('huge', (f.huge = huge));
    }
  }
  private write(): void {
    this.sift();
    const { x, y, k } = this.cam;
    let tx = this.vw / 2 - x * k;
    let ty = this.nav + (this.vh - this.nav) / 2 - y * k;
    if (!this.moving) [tx, ty] = [Math.round(tx), Math.round(ty)];
    const transform = `translate(${tx}px, ${ty}px) scale(${k})`;
    (this.camera.effect as KeyframeEffect).setKeyframes([{ transform }, { transform }]);
    this.veil();
    for (const f of this.listeners.camera) f();
  }

  /**
   * The place one is in, and those it is in, have an orb or a circle of their own. It comes into the picture on the way out, as it
   * gets smaller than the window, and goes the same way on the way in: never as a wall behind the things.
   */
  private veiled = new Set<HTMLElement>();
  private veil(): void {
    if (!this.between) {
      // Not before one is there: until then it is still that of the place one comes from.
      setTimeout(() => {
        if (this.between) return;
        for (const d of this.veiled) d.style.opacity = d.style.transition = '';
        this.veiled.clear();
      }, 40);
      return;
    }
    for (const f of this.frames.values()) {
      if (f.form === 'card' || !(f.path.length <= this.path.length || f.el.classList.contains('bound'))) continue;
      if (f.path.length <= this.path.length && f.path.join('/') !== this.path.slice(0, f.path.length).join('/')) continue;
      const seen = String(Math.max(0, Math.min(1, (0.8 - f.s * this.cam.k) / 0.45)));
      // The disc, and the orb that the home draws instead of it, which holds the picture.
      for (const d of [f.el.children[0] as HTMLElement, ...f.el.querySelectorAll<HTMLElement>(':scope > .orb')]) {
        // By how big it is and nothing else: a fade that takes its own time would lag behind the camera.
        d.style.transition = 'none';
        d.style.opacity = seen;
        this.veiled.add(d);
      }
    }
  }

  // ---- states ----

  /** Decide label, preview or live for every frame, then mount what is missing, one per idle slot. */
  private plan(): void {
    const now = performance.now();
    const content: { f: Frame; px: number }[] = [];
    for (const f of this.frames.values()) {
      this.shape(f);
      if (f.content && f.drawn !== this.world.contentOf?.(f.id)) this.unmount(f);
      if (this.world.hasContent(f.id)) content.push({ f, px: this.w * f.s * this.cam.k });
      else if (f.content) this.unmount(f);
    }
    // Opening and going nearer are one thing: what was too small to be read gets its words when the camera is near enough.
    const nearer = Math.max(1, Math.round((this.cam.k / this.fit(this.path).k) * 4) / 4);
    if (nearer !== this.nearer) {
      this.nearer = nearer;
      this.el.style.setProperty('--nearer', String(nearer));
      for (const f of this.frames.values()) if (f.path.length === this.path.length + 1) this.fits(f);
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
      const view = this.world.card(f.id, this.d * f.s * this.cam.k, entered);
      if (view === f.card?.view) continue;
      f.card?.content.dispose();
      f.card?.el.remove();
      f.card = undefined;
      f.el.toggleAttribute('data-card', Boolean(view));
      if (!view) continue;
      f.card = this.dress(f, view, entered);
      f.el.append(f.card.el);
      this.face(f);
      if (performance.now() - t0 > 6) {
        this.dealing = requestAnimationFrame(() => ((this.dealing = 0), this.deal()));
        return;
      }
    }
  }
  private dress(f: Frame, view: string, entered: boolean): NonNullable<Frame['card']> {
    const el = document.createElement('div');
    el.className = 'face';
    let [into, top]: [HTMLElement, HTMLElement | undefined] = [el, undefined];
    if (entered) {
      [into, top] = [document.createElement('div'), document.createElement('div')];
      into.className = 'in';
      top.className = 'top';
      this.crown(top, this.world.label(f.id));
      el.append(top, into);
    }
    const content = this.world.mountCard!(f.id, view, into);
    content.setLive(true);
    return { view, el, content, ...(top ? { top } : {}) };
  }
  /** The kind, how far it is, and the name: the same on the small card, on the way, and on the one somebody is in. */
  private crown(top: HTMLElement, label: Label): void {
    const now = JSON.stringify([label.icon, label.word ?? label.kind, label.state, label.name]);
    if (top.dataset.now === now) return;
    top.dataset.now = now;
    const [k, em, b] = [document.createElement('span'), document.createElement('em'), document.createElement('b')];
    k.className = 'k';
    em.textContent = label.word ?? label.kind ?? '';
    k.append(icon(label.icon), em);
    if (label.state) {
      const st = document.createElement('span');
      st.className = 'st';
      st.textContent = label.state;
      k.append(st);
    }
    b.textContent = label.name;
    top.replaceChildren(k, b);
  }

  // ---- a card grows ----

  /** On the way into a thing, or out of it: its card alone, between how it stands on the level and how it is when one is in it. */
  private growth?: { step(e: number): void; end(): void };
  private grow(path: string[]): void {
    const out = path.length < this.path.length;
    const long = out ? this.path : path;
    const short = out ? path : this.path;
    if (calm.matches || long.length !== short.length + 1 || long.slice(0, -1).join('/') !== short.join('/')) return;
    const id = long[long.length - 1];
    const f = this.frames.get(long.join('/'));
    if (!f || f.form !== 'card' || this.world.hasContent(id)) return;
    const view = this.world.card?.(id, this.d, true);
    const paper = view ? undefined : this.world.paper?.(id);
    if (!view && !paper) return;
    const host = this.host.getBoundingClientRect();
    const label = this.world.label(id);
    const l = this.link(short[short.length - 1], id);
    const { x: mx, y: my, k: mk } = this.stage(short[short.length - 1]);
    // How it stands on the level: as it is on the screen now, or as it will be when one is there.
    const disc = f.el.querySelector('.disc')!.getBoundingClientRect();
    const w = l.d * this.d * mk;
    const small = out ? { x: mx + l.x * this.d * mk - w / 2, y: my + l.y * this.d * mk - (w * (l.r ?? 0.5)) / 2, w, h: w * (l.r ?? 0.5) } : { x: disc.x - host.x, y: disc.y - host.y, w: disc.width, h: disc.height };
    const el = document.createElement('div');
    el.className = 'growing';
    el.dataset.tint = tintOf(label.hue);
    const top = document.createElement('div');
    top.className = 'top';
    this.crown(top, label);
    const body = document.createElement('div');
    body.className = 'body';
    el.append(top, body);
    const { x: cx, y: cy, k: ck } = this.stage(id);
    const span = this.d * ck;
    let card: Frame['card'];
    let big: { x: number; y: number; w: number; h: number };
    if (view) {
      const W = Math.min(LARGE, this.w - 32);
      const had = out && f.card?.top ? f.card : undefined;
      if (had) {
        const r = had.el.getBoundingClientRect();
        big = { x: r.x - host.x, y: r.y - host.y, w: r.width, h: r.height };
        const copy = had.el.querySelector('.in')!.cloneNode(true) as HTMLElement;
        copy.style.width = `${had.el.querySelector<HTMLElement>('.in')!.offsetWidth}px`;
        body.append(copy);
        this.host.append(el);
      } else {
        // The one that will be there is made now, and measured. It is lent to the growing one until one has arrived.
        card = this.dress(f, view, true);
        const box = card.el;
        box.classList.add('trying');
        box.style.width = `${W}px`;
        this.host.append(box);
        const h = Math.max(240, Math.min(this.h - 150, box.offsetHeight));
        big = { x: cx - W / 2, y: cy - h / 2, w: W, h };
        const into = box.querySelector<HTMLElement>('.in')!;
        into.style.width = `${into.offsetWidth}px`;
        box.remove();
        box.classList.remove('trying');
        body.append(into);
        this.host.append(el);
      }
    } else {
      big = { x: cx + (paper!.x - paper!.w / 2) * span, y: cy + (paper!.y - paper!.h / 2) * span, w: paper!.w * span, h: paper!.h * span };
      // Its fields where they will be.
      for (const k of this.world.links(id)) {
        const it = this.world.label(k.child);
        if (it.form !== 'field') continue;
        const line = document.createElement('div');
        line.className = 'line-of';
        if (it.tone) line.dataset.tone = it.tone;
        const [kind, value] = [document.createElement('span'), document.createElement('b')];
        kind.className = 'k';
        kind.textContent = it.tone === 'empty' ? '' : (it.kind ?? '');
        value.textContent = it.name;
        line.append(kind, value);
        const [kw, kh] = [k.d * span, k.d * (k.r ?? 0.14) * span];
        line.style.cssText = `left:${cx + k.x * span - kw / 2 - big.x}px;top:${cy + k.y * span - kh / 2 - big.y}px;width:${kw}px;height:${kh}px`;
        body.append(line);
      }
      this.host.append(el);
    }
    // What the small card has at its foot goes as the fields come.
    const foot = document.createElement('div');
    foot.className = 'foot';
    for (const part of [...f.el.querySelectorAll(':scope > .cap > .m, :scope > .face:not(:has(.top))')]) foot.append(part.cloneNode(true));
    el.append(foot);
    f.el.classList.add('grows');
    const type = Math.max(11, 15 * (l.scale ?? 1) * mk);
    const mix = (a: number, b: number, e: number) => a + (b - a) * e;
    const step = (e0: number) => {
      const e = out ? 1 - e0 : e0;
      el.style.transform = `translate(${mix(small.x, big.x, e)}px, ${mix(small.y, big.y, e)}px)`;
      el.style.width = `${mix(small.w, big.w, e)}px`;
      el.style.height = `${mix(small.h, big.h, e)}px`;
      el.style.setProperty('--pad', `${mix(10, 18 * ck, e)}px ${mix(13, 22 * ck, e)}px`);
      el.style.setProperty('--type', `${mix(type, 20 * ck, e)}px`);
      body.style.opacity = String(Math.max(0, Math.min(1, (e - 0.35) / 0.5)));
      foot.style.opacity = String(Math.max(0, 1 - e / 0.3));
    };
    step(0);
    this.growth = { step, end: () => {
      this.growth = undefined;
      f.el.classList.remove('grows');
      if (card) {
        const into = body.querySelector<HTMLElement>('.in')!;
        into.style.width = '';
        card.el.append(into);
        // It was made for a way that ended elsewhere.
        if (this.frames.get(long.join('/')) !== f || this.path.join('/') !== long.join('/')) card.content.dispose();
        else {
          f.card?.content.dispose();
          f.card?.el.remove();
          f.card = card;
          f.el.toggleAttribute('data-card', true);
          f.el.append(card.el);
          this.face(f);
        }
      }
      el.remove();
    } };
  }
  /** As big as its card is laid out. */
  private face(f: Frame): void {
    if (f.card) f.card.el.style.width = f.path.join('/') === this.path.join('/') ? `${Math.min(LARGE, this.w - 32)}px` : '';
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
    // Only when it is another: written again it makes Chrome work out the whole view anew.
    const still = f.path.join('/') !== this.path.join('/');
    if (f.rect && f.rect.inert !== still) f.rect.inert = still;
    f.content?.setLive(state === 'live');
  }

  private pump(): void {
    clearTimeout(this.mountTimer);
    if (!this.mountQueue.length || this.moving) return;
    this.mountTimer = window.setTimeout(() => {
      if (this.moving) return;
      const f = this.frames.get(this.mountQueue.shift()!);
      if (f && !f.content) this.build(f);
      this.pump();
      for (const fn of this.listeners.states) fn();
    }, 30);
  }

  private build(f: Frame): void {
    f.rect = document.createElement('div');
    f.rect.className = 'rect';
    f.el.append(f.rect);
    f.drawn = this.world.contentOf?.(f.id);
    f.content = this.world.mount(f.id, f.rect);
    this.setState(f, f.state);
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

  /** The camera is not at rest: somebody moved it, or it shows a thing that would be under something. */
  private away?: 'moved' | 'shown';
  /** Nothing has to be shown any more: it goes back, unless somebody moved it themselves. */
  unveil(): void {
    if (this.away !== 'shown') return;
    this.away = undefined;
    if (!this.moving) this.settle();
  }
  /** Brings a thing of the level where one can see it, clear of what lies over the edges. Only the camera moves. */
  reveal(id: string, over: { left?: number; right?: number } = {}): void {
    const l = this.where(id);
    if (!l || this.moving) return;
    const [w, h] = [l.d * this.d * this.cam.k, l.d * (l.r ?? 1) * this.d * this.cam.k];
    const [x, y] = [this.vw / 2 + (l.x * this.d - this.cam.x) * this.cam.k, this.nav + (this.vh - this.nav) / 2 + (l.y * this.d - this.cam.y) * this.cam.k];
    const [west, east, north, south] = [(over.left ?? this.left()) + 24, this.vw - (over.right ?? this.side()) - 24, this.nav + 24, this.vh - 24];
    const by = (at: number, size: number, from: number, to: number) => (at - size / 2 < from ? at - size / 2 - from : at + size / 2 > to ? Math.min(at + size / 2 - to, at - size / 2 - from) : 0);
    const [dx, dy] = [by(x, w, west, east), by(y, h, north, south)];
    if (Math.abs(dx) + Math.abs(dy) > 1) (this.away = this.away ?? 'shown'), this.fly({ x: this.cam.x + dx / this.cam.k, y: this.cam.y + dy / this.cam.k, k: this.cam.k }, this.current, this.current, undefined, ASIDE_MS);
  }
  /** What is beside the plane is wider or narrower now. */
  settle(): void {
    if (this.sides() !== this.aside) {
      const was = { ...this.cam };
      const away = this.away;
      this.measure();
      // On a map somebody is somewhere: a panel that opens does not take them back to where they began.
      if (away === 'moved' && this.world.extent?.(this.current)) {
        this.cam = was;
        this.away = away;
        this.write();
        this.plan();
        if (this.chosen) this.reveal(this.chosen);
        return;
      }
      const now = { ...this.cam };
      this.cam = was;
      this.fly(now, this.current, this.current, undefined, ASIDE_MS);
      // Measured, it was drawn where it goes to: until the flight begins it is still where it was.
      return this.write();
    }
    // Where somebody looks is theirs, whatever comes meanwhile.
    if (this.away) return;
    const to = this.fit(this.path);
    if (Math.abs(to.x - this.cam.x) * to.k > 1 || Math.abs(to.y - this.cam.y) * to.k > 1 || Math.abs(to.k / this.cam.k - 1) > 0.002) this.fly(to, this.current, this.current, undefined, ASIDE_MS);
  }

  /** A page has another room than a map: that is taken at once with the change, or the next press would still be for the room before. Where somebody looks at a map stays. */
  private roomed(): void {
    if (this.sides() === this.aside) return;
    const [was, away] = [{ ...this.cam }, this.away];
    this.measure();
    if (away === 'moved' && this.world.extent?.(this.current)) (this.cam = was), (this.away = away), this.write();
  }
  /** The world changed: a frame switched between its template and its data. */
  refresh(): void {
    this.roomed();
    const now = this.frames.get(this.path.join('/'));
    if (now?.content) this.unmount(now);
    this.layout();
    this.plan();
    this.fly(this.fit(this.path), this.current, this.current);
  }

  /** The same level drawn another way, at once and without a flight. */
  swap(): void {
    this.roomed();
    const key = this.path.join('/');
    const was = this.frames.get(key);
    if (was?.content) this.unmount(was);
    this.cam = this.fit(this.path);
    this.layout();
    this.write();
    this.plan();
    const now = this.frames.get(key);
    if (now && !now.content && this.world.hasContent(now.id)) (this.mountQueue = this.mountQueue.filter((k) => k !== key)), this.build(now);
    for (const f of this.frames.values()) this.caption(f);
  }
  /** Where a thing of the level is on the screen that has no frame of its own there, as a row in a list: one goes in from there. */
  comesFrom(id: string, box: DOMRect): void {
    const host = this.host.getBoundingClientRect();
    const x = ((box.x + box.width / 2 - host.left - this.vw / 2) / this.cam.k + this.cam.x) / this.d;
    const y = ((box.y + box.height / 2 - host.top - this.nav - (this.vh - this.nav) / 2) / this.cam.k + this.cam.y) / this.d;
    this.known.set(`${this.current}>${id}`, { child: id, x, y, d: 0.11 });
  }

  // ---- moving ----

  enter(id: string): Promise<void> {
    // One is in it already: on a map it stands in the middle of what hangs on it.
    if (id === this.current || !this.where(id)) return Promise.resolve();
    return this.go([...this.path, id]);
  }
  out(): Promise<void> {
    return this.path.length > 1 ? this.go(this.path.slice(0, -1)) : this.go(this.path);
  }

  /** How long the way there takes, where it is another time than the usual one. */
  pace?: (path: string[]) => number | undefined;
  /** Fly to a frame, then make it the root of the world. */
  go(path: string[]): Promise<void> {
    path = this.world.along?.(path) ?? path;
    const from = this.current;
    const to = path[path.length - 1];
    // Where it is now. The data may put it elsewhere while the camera is on its way to here.
    const at = this.place(path);
    this.cut();
    this.growth?.end();
    this.stages.delete(to);
    this.world.heading?.(to);
    for (const fn of this.listeners.bound) fn(path);
    this.away = undefined;
    // Only what stands on the level one flies to, or on the one one leaves, is in the picture: never what is around both.
    const there = `${path.join('/')}/`;
    for (const [key, f] of this.frames) f.el.classList.toggle('offstage', f.el.classList.contains('aside') && !key.startsWith(there));
    this.el.classList.toggle('outward', path.length < this.path.length);
    this.grow(path);
    const grown = Boolean(this.growth);
    // The view one flies to is seen on the way.
    this.frames.get(path.join('/'))?.el.classList.add('bound');
    this.frames.get(this.path.join('/'))?.el.classList.add('bound');
    return new Promise((resolve) => {
      this.fly(this.fit(path), from, to, () => {
        for (const f of this.frames.values()) f.el.classList.remove('bound');
        this.el.classList.toggle('grown', grown);
        this.reroot(path, at);
        this.growth?.end();
        for (const f of this.frames.values()) f.el.classList.remove('offstage');
        this.world.heading?.(undefined);
        setTimeout(() => !this.moving && this.el.classList.remove('grown', 'outward'), 320);
        resolve();
      }, this.pace?.(path) ?? ENTER_MS, path);
    });
  }
  /** Somebody took the camera out of a flight to another level: nothing is on its way any more. */
  private cut(): void {
    if (!this.anim?.way) return;
    this.anim.way = undefined;
    this.growth?.end();
    for (const f of this.frames.values()) f.el.classList.remove('bound', 'offstage');
    this.el.classList.remove('outward');
    this.world.heading?.(undefined);
  }

  private reroot(path: string[], at: { x: number; y: number; s: number }): void {
    if (path.join('/') !== this.path.join('/')) {
      this.path = path;
      this.cam = { x: (this.cam.x - at.x) / at.s, y: (this.cam.y - at.y) / at.s, k: this.cam.k * at.s };
      this.layout();
      // At rest it is exactly at its own size: what is left of the arithmetic would blur the letters.
      const rest = this.fit(this.path);
      if (Math.abs(rest.k - this.cam.k) < 1e-3 && Math.hypot(rest.x - this.cam.x, rest.y - this.cam.y) < 0.5) this.cam = rest;
      this.write();
      this.el.classList.add('arriving');
      setTimeout(() => this.el.classList.remove('arriving'), 300);
      for (const fn of this.listeners.path) fn(this.currentPath);
      if (this.sides() !== this.aside) this.measure();
      // What is said on a thing depends on the level it is seen from.
      for (const f of this.frames.values()) if (f.path.length === this.path.length + 1) this.caption(f);
      this.layout();
    }
    this.plan();
  }

  private fly(to: { x: number; y: number; k: number }, fromId: string, toId: string, done?: () => void, ms = ENTER_MS, way?: string[]): void {
    this.cut();
    clearTimeout(this.mountTimer);
    this.motion ??= { from: fromId, to: toId, frames: [], last: 0 };
    this.motion.to = toId;
    performance.mark('zoom-start');
    this.setMoving(true);
    this.anim = { t0: 0, from: { ...this.cam }, to, ms: calm.matches ? 1 : ms, done: done ?? (() => this.plan()), way };
    // One stays where one is: then what is around it is as little in the picture as at rest (`plane.css`).
    this.el.classList.toggle('staying', !way);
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
      this.growth?.step(e);
      if (p === 1) this.land(a);
    }
    if (this.moving) this.kick();
  };

  /** The end of a flight, also before its time. */
  private land(a: NonNullable<Plane['anim']>): void {
    this.cam = { ...a.to };
    this.anim = undefined;
    this.endMotion();
    a.done();
  }

  private setMoving(on: boolean): void {
    if (this.el.classList.contains('moving') === on) return;
    this.el.classList.toggle('moving', on);
    if (!on) this.el.classList.remove('staying');
    for (const fn of this.listeners.moving) fn(on);
  }

  private endMotion(): void {
    this.setMoving(false);
    this.veil();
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
    // Also on the way into another level: the wheel does not stop one there.
    if (this.world.stays?.(this.current)) return e.preventDefault(), e.stopPropagation();
    // A plain wheel belongs to the entered frame where something under the pointer can use it.
    if (!pinch && !this.wheel.on && !this.crossing && this.usesWheel(e)) return;
    e.preventDefault();
    e.stopPropagation();
    // On the way through the edge of a thing the wheel is not heard, nor the rest of the turn that brought one there: else the same turn
    // would go on in the next one.
    if (this.spent(e)) return;
    // A page is left by Esc, by back and by the way at the top, and never by the wheel: also not at its end, and not by two fingers.
    if (!this.wheel.on && !this.moving && this.world.hasContent(this.current)) return;
    const unit = e.deltaMode === 1 ? 16 : 1;
    const box = this.host.getBoundingClientRect();
    this.wheel.x = e.clientX - box.left;
    this.wheel.y = e.clientY - box.top;
    this.wheel.dk *= Math.exp(-Math.max(-150, Math.min(150, e.deltaY * unit)) * (pinch && Math.abs(e.deltaY) < 40 ? 0.01 : 0.0022));
    if (!this.wheel.on) {
      this.wheel.on = true;
      this.cut();
      this.anim = undefined;
      this.el.classList.remove('staying');
      clearTimeout(this.mountTimer);
      this.setMoving(true);
      this.motion = { from: this.current, to: 'wheel', frames: [], last: 0 };
    }
    clearTimeout(this.wheel.idle);
    this.wheel.idle = setTimeout(this.wheelEnd, 170);
    this.kick();
  };

  /** A view is open on the map: what is typed into it is kept, so no turn of the wheel leads to another place. Set by who draws the map. */
  holds?: () => boolean;
  private usesWheel(e: WheelEvent): boolean {
    // A view at its place is not in the frame. The wheel over it is for it, also at its end.
    if (e.composedPath().some((n) => n instanceof HTMLElement && n.matches('.map-place .live'))) return true;
    // One is in a page: it goes with the wheel, whatever of it is under the pointer, and also from the edge below it.
    if (this.moving || !this.world.hasContent(this.current)) return false;
    const rect = this.frames.get(this.path.join('/'))?.rect;
    if (rect && !e.composedPath().includes(rect)) this.goes(rect)?.scrollBy({ top: e.deltaY * (e.deltaMode === 1 ? 16 : 1) });
    return true;
  }
  /** What goes up and down of a page: itself, or, where a view has one big box in it that does, that one. */
  private goes(rect: HTMLElement): Element | undefined {
    const can = (n: Element) => n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY);
    return can(rect) ? rect : [...rect.querySelectorAll('*')].filter((n) => n.clientHeight > rect.clientHeight / 2 && can(n)).sort((a, b) => b.clientWidth - a.clientWidth)[0];
  }
  /** The page one is in goes up and down with the keys too, before anything in it was pressed. After that Chrome does it itself. */
  private turnPage(e: KeyboardEvent): boolean {
    const by = { ArrowDown: 60, ArrowUp: -60, PageDown: 0.9, ' ': e.shiftKey ? -0.9 : 0.9, PageUp: -0.9, End: Infinity, Home: -Infinity }[e.key];
    const rect = by !== undefined && !this.moving && document.activeElement === document.body && !document.querySelector('dialog[open], :popover-open') && this.world.hasContent(this.current) ? this.frames.get(this.path.join('/'))?.rect : undefined;
    const box = rect && this.goes(rect);
    if (!box) return false;
    const to = Math.abs(by!) === Infinity ? (by! > 0 ? box.scrollHeight : 0) : box.scrollTop + (Math.abs(by!) < 1 ? by! * box.clientHeight : by!);
    box.scrollTo({ top: to, behavior: calm.matches ? 'auto' : 'smooth' });
    return true;
  }

  /** The ground of a map can be tipped. Then what is under the pointer is not where the flat one has it. */
  tipped?: { grip(x: number, y: number): Grip | undefined; keep(grip: Grip, scale: number, oy: number): { x: number; y: number } | undefined };
  /** What the wheel holds, and where the pointer was: the same all the way in. */
  private held?: { grip: Grip; x: number; y: number; at: string };
  private applyWheel(): void {
    const { dk, x, y } = this.wheel;
    this.wheel.dk = 1;
    const px = x - this.vw / 2;
    const py = y - this.nav - (this.vh - this.nav) / 2;
    const k0 = this.cam.k;
    const rest = this.fit(this.path).k;
    const k = Math.max(this.holds?.() ? Math.min(k0, rest * 0.8) : this.path.length > 1 ? rest * 0.04 : rest * 0.5, Math.min(rest * this.most(), k0 * dk));
    const at = this.current;
    if (k <= k0 || !this.held || this.held.at !== at || Math.hypot(this.held.x - x, this.held.y - y) > 3) {
      const grip = this.tipped?.grip(x, y);
      this.held = grip && { grip, x, y, at };
    }
    this.cam = { x: this.cam.x + px / k0 - px / k, y: this.cam.y + py / k0 - py / k, k };
    if (this.held) {
      const now = this.seen(this.path);
      const to = this.tipped?.keep(this.held.grip, this.span * now.k, now.y);
      if (to) this.cam = { x: this.cam.x - (to.x - now.x) / k, y: this.cam.y - (to.y - now.y) / k, k };
    }
    // Out to all of a map one comes to its middle, from wherever one was.
    if (k < k0 && k < rest * 2.2 && this.world.extent?.(this.current)) {
      const whole = this.fit(this.path);
      const by = Math.min(1, Math.max(0, (k0 - k) / Math.max(1e-9, k0 - rest)));
      this.cam = { x: this.cam.x + (whole.x - this.cam.x) * by, y: this.cam.y + (whole.y - this.cam.y) * by, k };
    }
    if (k < k0 || this.world.extent?.(this.current)) this.cross(k > k0, rest);
  }

  private crossing?: { last: number; until: number };
  /**
   * Whether a turn of the wheel is still the one that took somebody through the edge of a level: it does nothing more.
   * A pause is one of the wheel, by when it was turned: a slow picture between two of its events is none.
   */
  spent({ timeStamp: now }: WheelEvent): boolean {
    if (!this.crossing) return false;
    const quiet = now - this.crossing.last;
    this.crossing.last = now;
    // Where the camera stays there is nothing further to go to: the turn is over only when it stops.
    if (this.moving || (quiet < 160 && (now < this.crossing.until || this.world.stays?.(this.current)))) return true;
    this.crossing = undefined;
    return false;
  }
  /** On a map one goes into what fills the window at once, and does not have to stop the wheel for it. Out of what gets small one goes from anywhere, one level for one turn. */
  private cross(nearer: boolean, rest: number): void {
    if (this.holds?.()) return;
    const into = nearer ? this.world.crosses?.(this.current, this.cam.x / this.d, this.cam.y / this.d, this.d * this.cam.k) : undefined;
    const out = !nearer && this.path.length > 1 && this.cam.k < rest * 0.72;
    if (!into && !out) return;
    clearTimeout(this.wheel.idle);
    this.wheel.on = false;
    this.wheel.dk = 1;
    this.held = undefined;
    const now = performance.now();
    this.crossing = { last: now, until: now + 1600 };
    void this.go(into ? [...this.path, into] : this.path.slice(0, -1));
  }
  /** So near one may go: on a map until a single point of it fills the window. */
  private most = (): number => Math.max(14, this.world.extent?.(this.current)?.near ?? 0);
  /** From where somebody looks at the level one is at, when that is not from where everybody does at first. */
  eye(): { x: number; y: number; k: number } | undefined {
    return this.away ? { x: this.cam.x / this.d, y: this.cam.y / this.d, k: this.cam.k } : undefined;
  }
  /** Look from there again. */
  look(from: { x: number; y: number; k: number } | undefined): Promise<void> {
    if (this.world.stays?.(this.current)) from = undefined;
    if (!from && !this.away) return Promise.resolve();
    const rest = this.fit(this.path);
    this.away = from ? 'moved' : undefined;
    return new Promise((done) => this.fly(from ? { x: from.x * this.d, y: from.y * this.d, k: from.k } : rest, this.current, this.current, () => { this.plan(); done(); }));
  }
  /** So many times nearer to the middle of the window. */
  zoomBy(by: number): void {
    if (this.world.stays?.(this.current)) return;
    const rest = this.fit(this.path).k;
    this.away = 'moved';
    this.fly({ ...this.cam, k: Math.max(rest * 0.8, Math.min(rest * this.most(), this.cam.k * by)) }, this.current, this.current, undefined, ASIDE_MS);
  }
  /** The camera goes to a place of the level, so many times nearer than at rest. */
  toward(x: number, y: number, by: number): void {
    if (this.moving) return;
    const at = this.stage(this.current);
    this.away = 'moved';
    // The middle of the free part, and not of the window.
    const [fx, fy] = [(this.vw + this.left() - this.side()) / 2, this.nav + this.top() + (this.vh - this.nav - this.top()) / 2];
    const k = at.k * by;
    this.fly({ x: x * this.d + (this.vw / 2 - fx) / k, y: y * this.d + (this.nav + (this.vh - this.nav) / 2 - fy) / k, k }, this.current, this.current);
  }
  /** What the host draws itself and is a thing of the level: by where it was pressed. */
  drawnAt?: (e: MouseEvent, /** So many pixels beside it are for it too. */ near?: number) => string | undefined;

  /** The wheel stopped: enter what fills the screen, leave what has become small, or stay. */
  private wheelEnd = (): void => {
    this.wheel.on = false;
    this.held = undefined;
    const rest = this.fit(this.path).k;
    if (this.holds?.()) {
      this.away = 'moved';
      this.endMotion();
      return this.plan();
    }
    if (this.cam.k < rest * 0.72 && this.path.length > 1) {
      void this.go(this.path.slice(0, -1));
      return;
    }
    const crossed = this.world.crosses?.(this.current, this.cam.x / this.d, this.cam.y / this.d, this.d * this.cam.k);
    let path = crossed ? [...this.path, crossed] : this.path;
    for (; !crossed; ) {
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
    this.away = 'moved';
    this.endMotion();
    this.plan();
  };

  /** What the host drew into a circle to be used: an editor, the actions on the rim. */
  // By the way the press came: what was pressed may be gone from its box by now, and then it says no longer where it was.
  private inHands = (e: Event): boolean => e.composedPath().some((n) => n instanceof Element && n.matches('.edit, .over, .turn, .kids, .landed button, .tie-dot, [data-tie]'));

  /**
   * What the first press of two was on, of what the host draws. With it the panel opens, over the thing or beside it, and what is on
   * the level makes room: so where the second lands says nothing any more.
   */
  private first?: { id?: string; at: string };
  private onFirst = (e: MouseEvent): void => {
    if (e.detail > 1) {
      // The second is not for a button of the panel that came under the pointer.
      if (this.first && e.target instanceof Node && !this.host.contains(e.target)) e.preventDefault(), e.stopPropagation();
      return;
    }
    const here = !this.moving && !this.panned && !this.inHands(e) && e.target instanceof Node && this.host.contains(e.target) && this.world.extent?.(this.current);
    this.first = here ? { id: this.drawnAt?.(e, BESIDE), at: this.current } : undefined;
  };
  private onSecond = (e: MouseEvent): void => {
    const { first } = this;
    this.first = undefined;
    if (!first || first.at !== this.current) return;
    e.preventDefault();
    e.stopPropagation();
    // On empty ground, or on what is in the middle, one stays. Out is Esc, the wheel and the way at the top.
    if (first.id) void this.enter(first.id);
    else this.onGround?.(e);
  };

  private onPress = (e: MouseEvent): void => {
    if (this.moving || this.panned || this.inHands(e)) return;
    const drawn = this.drawnAt?.(e);
    if (drawn) return void this.world.press?.([...this.path, drawn]);
    const f = this.frameAt(e);
    const key = this.path.join('/');
    if (!f || !(f.path.join('/') === key || (f.path.length === this.path.length + 1 && f.path.join('/').startsWith(`${key}/`)))) return;
    this.world.press?.(f.path);
  };

  private frameAt(e: Event): Frame | undefined {
    for (const n of e.composedPath()) if (n instanceof HTMLElement && n.classList.contains('frame')) return this.frames.get(n.dataset.path!);
    return undefined;
  }

  /** A double press on the ground of a map, where no thing is. */
  onGround?: (e: MouseEvent) => void;
  private onDouble = (e: MouseEvent): void => {
    if (this.moving || this.inHands(e)) return;
    const map = this.world.extent?.(this.current);
    const drawn = this.drawnAt?.(e, map ? BESIDE : 0);
    if (map || drawn) return e.preventDefault(), e.stopPropagation(), void (drawn && this.enter(drawn));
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
    // Components tell of keys with events of their own, that have none.
    if (!e.key || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.turnPage(e)) return e.preventDefault();
    if (e.key !== 'Escape') {
      // A button that has the focus is pressed by Enter and Space. Where one writes every key is a letter.
      const typing = e.composedPath().some((n) => n instanceof HTMLElement && ((e.key.length > 1 || e.key === ' ' ? /^(input|textarea|select|button|summary|a)$/i : /^(input|textarea|select)$/i).test(n.tagName) || n.isContentEditable));
      if (typing || this.moving || !this.chosen || !this.where(this.chosen)) return;
      const label = this.world.label(this.chosen);
      if (e.key === ' ' && label.kids) e.preventDefault(), this.swing(this.chosen);
      else if (e.key.toLowerCase() === 't' && label.look === 'card') this.turn([...this.path, this.chosen]);
      else if (e.key === 'Enter') void this.enter(this.chosen);
      return;
    }
    // An open popover or dialog takes Esc first.
    if (document.querySelector('dialog[open], :popover-open')) return;
    if (!this.before?.()) void this.out();
  };

  /** Esc: whether the host had something of its own to put away first. */
  before?: () => boolean;
  /** The one that was pressed last: keys are for it. */
  chosen?: string;
  /** The press that ends a drag is not one on a circle. */
  private panned = false;
  /** Take a thing and put it elsewhere: what is in it comes along. */
  private drag(e: PointerEvent, f: Frame): void {
    const start = { x: e.clientX, y: e.clientY };
    const level = this.path.length;
    const own = new Set([f.id, ...(this.world.hangs?.(this.current, f.id) ?? [])]);
    const here = this.path.join('/');
    const all = [...this.frames.values()].filter((g) => g.path.length > level && own.has(g.path[level]) && g.path.slice(0, level).join('/') === here).map((g) => ({ g, x: g.x, y: g.y }));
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
      this.shift = { own, x: dx / this.cam.k / this.d, y: dy / this.cam.k / this.d };
      this.strings();
      for (const fn of this.listeners.drawn) fn();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      this.shift = undefined;
      if (!moved) return;
      f.el.classList.remove('held');
      const at: [number, number] = [f.x / this.d, f.y / this.d];
      for (const { g } of all) g.x = NaN;
      this.ease(() => this.world.move?.(this.current, f.id, at));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  /** What is in the hand now, and how far: its lines go with it. */
  private shift?: { own: Set<string>; x: number; y: number };
  /** Whoever draws a map says whether a press is for a thing on it: then the hand has that, and not the map. */
  grab?: (e: PointerEvent) => boolean;
  /** Something was taken with the hand: the press that ends it is none on a thing. */
  dragged(): void { this.panned = true; }
  get wasDragged(): boolean { return this.panned; }
  /** The map goes with a finger now; or, said by who took a thing with it, no more. */
  panning = false;
  /** Drag the background to pan. */
  private onPan = (e: PointerEvent): void => {
    this.panned = false;
    if (e.button !== 0 || this.moving || this.inHands(e)) return;
    const cur = this.frames.get(this.path.join('/'));
    if (cur?.rect && e.composedPath().includes(cur.rect)) return;
    if (this.world.hasContent(this.current)) return;
    const f = this.frameAt(e);
    if (f && f.path.length === this.path.length + 1 && this.world.movable?.(this.current, f.id)) return this.drag(e, f);
    this.panning = false;
    if (this.grab?.(e)) return;
    const start = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y };
    let moved = false;
    const move = (m: PointerEvent) => {
      // A finger that rested has taken a thing meanwhile.
      if (this.panning && !moved) return;
      const dx = m.clientX - start.x;
      const dy = m.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = this.panned = this.panning = true;
      this.cam.x = start.cx - dx / this.cam.k;
      this.cam.y = start.cy - dy / this.cam.k;
      this.write();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (moved) (this.away = 'moved'), this.plan();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
}

/** Drawn here, in the browser's own line. */
const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  turn: svg('<path d="M20 11a8 8 0 0 0-14-4.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.5l2-2.5M20 20v-5h-5"/>'),
  bud: svg('<path d="M5 5v14M9 12h11M15 7l5 5-5 5"/>'),
};
