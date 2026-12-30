/**
 * Draws a level that is a map (`map.ts`): the points, orbs and lines on one canvas under the page, in what the camera of the plane sees.
 * A few hundred things as pieces of the page can be moved smoothly, thousands can not; a canvas draws them all in a few ms. Those one is
 * near to are pieces of the page: they can be read, pressed and reached by whoever does not see the canvas. They stand in pixels of
 * the window and not in the plane, which is drawn hundreds of times bigger here, so that their letters are as sharp as ever.
 *
 * Going in: the circle round a thing and all that hangs on it grows until it is the window, what is outside goes past, and each of those
 * inside goes from its place in the whole to the one it has in there. Where it is goes by the camera alone, so there is no cut when one
 * arrives. In a thing with nothing on it the level that is in it comes, the same as from any other arrangement.
 */
import { botMark, botWords } from '../kinds/botof';
import { words } from '../kinds/names';
import { icon } from '../appearance/icon';
import { split, type Door, type Drawing, type Levels } from '../workspace/levels';
import { tintOf } from '../appearance/look';
import { BANDS, DONE, flowSaid, HELD, NONE, NOT, ROOM, WAY, YES } from './map';
import type { Ground } from '../calls/mapcall';
import { HUES, agreed, cssOf, ringOf, sumUp } from '../kinds/stand';
import { lamp } from './lamp';
import { Strip } from './strip';
import { faceOf } from '../kinds/takes';
import { MapWho, thingId } from './mapwho';
import type { Solid } from '../calls/seats';
import { offerAt, offersAt, PlaceViews, type Asks, type Mounted, type Offer } from './mapviews';
import { el } from '../panels/panel';
import type { Plane } from '../workspace/plane';
import { MapSide } from './mapside';
import { Tilt } from './tilt'; // SEAM(map-m1)
import { branch, elbow } from './byhand';
import { tieOfMap } from './connect';
import { BOX } from './treeplace';
import { cutWords, roomFor } from './who';

const TAU = Math.PI * 2;
/** From so many pixels between two of them a point is a card, and an orb of this radius has its words in it. */
const CARD = 96;
const ORB = 42;
/** So many are pieces of the page at once. */
const NEAR = 48;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const soft = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The ring of what hangs below begins with what is done, and goes on with the words of a field, in their order. */
/** So small may the letters of a name become, so that no word of it is cut. */
const SMALLEST = 8.5;
/** In a circle they stay this large, and the name may be this wide. */
const [SMALL, WIDEST] = [11, 190];
const ROUND = [DONE, WAY, YES, HELD, NOT, NONE];
const round = (m: Drawing): number[] => [...ROUND, ...m.marks.keys()].filter((b, k) => k < ROUND.length || b >= ROUND.length);
/** The bar, and what may lie under it at the upper edge. */
const TOP = 64;
const HEAD = '.viewswitch, .sift, .whohere, .map-side, .hello, .saybar, .since, .horizon b, .call[data-size=small]';
/** So many ways out are named at the edge. */
const DOORS = 6;
/** Where no more than so many are in the window each has its name, as far as there is room. */
const ALL = 64;
/** So wide, in pixels, is a field of what is looked up by its place. */
const CELL = 56;
/** A leaf, in a square of 24. */
const LEAF = new Path2D('M20.5 3.5C10 3.5 4 8.6 4 15.6c0 1.3.2 2.4.6 3.4C7.200 13.600 11 10.600 15.200 9.300 11 11.700 7.400 15.300 5.700 20.700c.9.6 2 .8 3.1.8C17 21.500 20.500 14 20.500 3.500Z');
/** From here on a mark is a word of a field, and not of a flow. */
const B0 = BANDS.length;
interface Colours { bands: string[]; /** On the way, from the beginning to the end. */ ramp: string[]; tints: Map<string, string>; /** Of the words of a field that name a colour. */ says: Map<string, string>; text: string; dim: string; line: string; ground: string; flow: string; font: string }

/** A thing in a hand, with all that hangs on it: where it is held, in diameters of the level. */
export interface Held { id: string; x: number; y: number; /** Where it stood. */ x0: number; y0: number; /** What it would go below, if it were let go now. */ onto?: string; /** It was let go then: from there it goes to its place. */ over?: number; /** It is not at its place before it hangs on this one. */ until?: string; /** The hand of somebody else: where it is drawn follows what they say. */ to?: { x: number; y: number }; late?: number }
/** So long it goes from the hand to its place, and so long it waits at most. */
const [LETS, WAITS] = [260, 2500];

/** A point of a bent line: from one end over its bend to the other. */
const onCurve = ([a, b, c, d, e, f]: [number, number, number, number, number, number], t: number): [number, number] => [(1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * e, (1 - t) ** 2 * b + 2 * t * (1 - t) * d + t * t * f];

export class MapView {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private near = el('div', 'map-near');
  /** The faces of those who take things, each at its thing. */
  private faces = el('div', 'map-takes');
  private taken = new Map<string, HTMLElement>();
  /** Where the card of a thing was put last, by its number. */
  private cardAt = new Map<number, [x: number, y: number, w: number, h: number]>();
  private tip = el('div', 'map-tip');
  /** What moves by the keys is said here. */
  private told = el('div', 'map-told');
  private cards = new Map<number, HTMLElement>();
  private w = 0;
  private h = 0;
  private colours?: Colours;
  private level?: { path: string[]; map: Drawing };
  private hover = -1;
  private due = 0;
  /** Of each thing on the screen: where, how big, the circle round all that hangs on it, and how much of it is still there. */
  private sx = new Float64Array(0);
  private sy = new Float64Array(0);
  private sr = new Float64Array(0);
  private ex = new Float64Array(0);
  private ey = new Float64Array(0);
  private er = new Float64Array(0);
  private al = new Float32Array(0);
  private key_ = el('div', 'map-legend');
  /** Where the legend and the tilt stand. */
  readonly column: MapSide;
  private doors = el('div', 'map-doors');
  /** The flow whose own words are said, by its number; and which things a word is pointed at for. */
  private words_?: number;
  /** The same flow, as it is found again when the map is another one. */
  private saying?: { name: string; at: number };
  private lit?: (i: number, m: Drawing) => boolean;
  /** What lies over the canvas, and hides what is under it. */
  private covers: DOMRect[] = [];
  /** What stands at the sides of the map and at its lower edge. */
  private free = { left: 0, right: 0, low: 0 };
  /** How much of that the tools take. */
  private aside = 0;
  private legendOf = '';
  private doorsOf = '';
  /** How long the last pictures took to draw, for who measures it. */
  readonly took: number[] = [];
  /** And which names stand on the canvas, and where, by the thing they are of. */
  readonly said = new Map<string, [number, number, number, number]>();
  /** SEAM(map-m1): the ground that tips. */
  private tilt: Tilt;
  /** SEAM(map-m4): faces where people look, and back and forward on a phone. */
  private people: MapWho;
  /** SEAM(map-m3): the views that sit at a place. */
  private places: PlaceViews;
  /** Down to here something lies over the upper edge, in the middle: there no switch can be pressed. */
  private head = TOP;
  /** One whose view did not work here. */
  private failed?: { at: string; id: string };

  constructor(private host: HTMLElement, private plane: Plane, private world: Levels, private choose: (id?: string) => void, /** One jumps from here to somewhere else on the same map. */ private leaves: () => void = () => {}) {
    this.canvas.className = 'map';
    this.canvas.setAttribute('aria-hidden', 'true');
    host.prepend(this.canvas);
    host.append(this.near, this.faces, this.doors, this.strip.el, this.tip, this.told);
    // SEAM(map-m1): the tilt of the ground, kept while the map is open.
    this.column = new MapSide(host, () => this.soon());
    this.column.body.append(this.key_);
    this.tilt = new Tilt(this.column.body, plane, world, () => this.soon());
    plane.tipped = this.tilt;
    // SEAM(map-m3): a view sits at the place of a thing. The one of the place one is in is at the upper edge.
    this.places = new PlaceViews(host, (id, view) => (view === undefined ? undefined : this.offers(id).find((o) => o.view === view)) ?? offerAt(this.world as unknown as Asks, id), (offer, el, broke) => this.mountAt(offer, el, broke), () => this.soon());
    plane.holds = () => this.places.open;
    this.key_.hidden = this.doors.hidden = true;
    this.told.setAttribute('role', 'status');
    this.near.setAttribute('role', 'group');
    this.near.tabIndex = 0;
    this.tip.hidden = this.near.hidden = true;
    // SEAM(map-m4)
    this.people = new MapWho(host, plane, world, (address) => this.spot(address), () => { this.tilt.around(); this.onPeople?.(); });
    new ResizeObserver(() => { this.size(); this.draw(); }).observe(host);
    this.size();
    plane.listeners.camera.add(() => this.draw());
    plane.listeners.drawn.add(() => this.soon());
    plane.listeners.path.add(() => { this.saying = this.words_ = this.lit = undefined; if (this.on) this.world.board(this.plane.current).heard.add(this.again); this.draw(); });
    plane.listeners.bound.add(() => { this.tip.hidden = true; });
    plane.listeners.moving.add((on) => { if (!on) this.soon(); });
    host.addEventListener('pointermove', this.move);
    host.addEventListener('click', this.pressed);
    // A finger is gone as soon as it lifts: what it asked for by a press stays its moment.
    host.addEventListener('pointerleave', () => { this.hover = -1; if (!this.fading) this.tip.hidden = true; });
    addEventListener('keydown', this.key);
    const fresh = () => { this.blocks.clear(); this.wides.clear(); this.colours = undefined; this.places.recolour(); this.soon(); };
    new MutationObserver(fresh).observe(document.documentElement, { attributes: true });
    // A space may theme the window: that stands on the page and not on the document.
    new MutationObserver(fresh).observe(document.getElementById('app')!, { attributes: true, attributeFilter: ['style', 'data-themed'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', fresh);
    void document.fonts?.ready.then(fresh);
  }
  private again = (): void => this.soon();
  /** The place one is in, when its view is open over the map; and that it was opened or closed. */
  get opened(): string | undefined {
    return this.places.opened;
  }
  /** The views of a thing, and which of them is open over the map of the place one is in. */
  offers = (id: string): Offer[] => offersAt(this.world as unknown as Asks, id);
  get viewing(): string | undefined { return this.on ? this.places.viewing(this.plane.current) : undefined; }
  /** One of these views is opened there, or the map is to be seen again. */
  view(name?: string): void { this.places.choose(this.plane.current, name); }
  onOpen?: () => void;
  /** Somebody came to a thing, or went. */
  onPeople?: () => void;
  /** Who looks at this thing, of the level one is in. */
  lookers(id: string): { did: string; name: string }[] { return this.people.lookers(split(id).address); }
  /**
   * The face under the pointer, that stands at a thing: of who looks at it, or of who takes it. It belongs to the thing, so a press
   * there is one on the thing, and who it is stands at the pointer.
   */
  faceUnder(e: MouseEvent): { id: string; name: string } | undefined {
    const on = e.target instanceof Element ? e.target : null;
    let face = on?.closest<HTMLElement>('.map-who [data-of]') ?? undefined;
    // The face of who takes a thing lets the pointer through: it is found by where it stands.
    if (!face && on && (on === this.host || on === this.canvas || on.closest('.map-near') === this.near)) face = [...this.taken.values()].find((t) => { const q = t.getBoundingClientRect(); return e.clientX >= q.x && e.clientX <= q.right && e.clientY >= q.y && e.clientY <= q.bottom; });
    return face?.dataset.of ? { id: face.dataset.of, name: face.dataset.name ?? '' } : undefined;
  }
  private fading = 0;
  private tipWho(name: string, e: MouseEvent): void {
    const box = this.host.getBoundingClientRect();
    this.tip.replaceChildren(el('b', '', name));
    this.tip.dataset.who = 'yes';
    delete this.tip.dataset.tint;
    this.tip.hidden = false;
    this.tip.style.transform = `translate(${Math.max(8, Math.min(e.clientX - box.left + 16, this.w - this.tip.offsetWidth - 8))}px, ${Math.min(e.clientY - box.top + 14, this.h - 110)}px)`;
  }
  /** A finger has nothing to rest with: the press says who it is, for a moment. */
  private pressed = (e: MouseEvent): void => {
    const face = this.on ? this.faceUnder(e) : undefined;
    if (!face?.name) return;
    this.tipWho(face.name, e);
    clearTimeout(this.fading);
    this.fading = 0;
    if ((e as PointerEvent).pointerType === 'touch') this.fading = window.setTimeout(() => { this.fading = 0; this.tip.hidden = true; }, 2500);
  };
  /** Whatever view lies over the map is closed. */
  shut(): void {
    if (this.opened) this.places.clear(), this.soon();
  }
  /** What shines: new since one was here. */
  shines: () => ReadonlySet<string> | undefined = () => undefined;
  private shine(m: Drawing, c: Colours): void {
    const list = this.shines();
    if (!list?.size) return;
    const { ctx, al } = this;
    ctx.save();
    ctx.strokeStyle = c.tints.get('lilac')!;
    for (const id of list) {
      const i = m.at.get(id);
      if (i === undefined || al[i]! < 0.2) continue;
      const e = this.extent(m, i);
      // Also a point that is hardly seen has a ring that is.
      const [w, h] = [Math.max(e.w, 12) + 9, Math.max(e.h, 12) + 9];
      if (e.x + w < 0 || e.x - w > this.w || e.y + h < 0 || e.y - h > this.h) continue;
      ctx.beginPath();
      if (e.round) ctx.arc(e.x, e.y, w / 2, 0, TAU);
      else ctx.roundRect(e.x - w / 2, e.y - h / 2, w, h, 11);
      ctx.globalAlpha = al[i]! * 0.28;
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.globalAlpha = al[i]! * 0.95;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
  /** What stands beside the chosen thing. Others may put a part of theirs in it (`Strip.add`). */
  readonly strip = new Strip((id) => this.world.sayings(id), () => this.soon());
  private had?: string;
  private heed(): void {
    if (this.opened === this.had) return;
    this.had = this.opened;
    this.onOpen?.();
  }
  /** The ground turns, or its back is up: what is drawn stays, and nothing is drawn meanwhile. */
  private stands = false;
  /** Something was to be drawn meanwhile. */
  private missed = false;
  still(on: boolean): void {
    this.stands = on;
    if (!on && this.missed) this.draw();
  }
  /** Something else is chosen, or filtered: once, with the next picture. */
  soon(): void {
    this.due ||= requestAnimationFrame(() => { this.due = 0; this.draw(); });
  }
  /** Whether the level one is at is a map. */
  get on(): boolean {
    return Boolean(this.world.map(this.plane.current));
  }
  /** Where a thing of the map stands on the stage now. */
  placeOf(id: string): { x: number; y: number; r: number } | undefined { return this.on ? this.spot(split(id).address) : undefined; }
  /** Where all of the map is drawn now: the middle of each, how big it is, and how much of it is there. */
  /** Where a point of the map is drawn now, and how many pixels one part of it is. */
  project(x: number, y: number): { x: number; y: number; k: number } | undefined {
    if (!this.level) return undefined;
    const [p, S] = [this.plane.seen(this.level.path), this.plane.span];
    return { x: p.x + x * S * p.k, y: p.y + y * S * p.k, k: S * p.k };
  }
  spots(): { m: Drawing; x: Float64Array; y: Float64Array; r: Float64Array; a: Float32Array } | undefined {
    return this.level && { m: this.level.map, x: this.sx, y: this.sy, r: this.sr, a: this.al };
  }
  // ---- in the hand ----

  private helds: Held[] = [];
  /** Whether the ground is tipped: then nothing is taken with the hand. */
  get tipped(): boolean { return this.tilt.tips; }
  take(id: string): Held | undefined {
    const m = this.level?.map;
    const i = m?.at.get(id);
    return m && i !== undefined ? { id, x: m.x[i]!, y: m.y[i]!, x0: m.x[i]!, y0: m.y[i]! } : undefined;
  }
  hold(h: Held): void { this.helds = [...this.helds.filter((x) => x.id !== h.id), h]; this.tip.hidden = true; this.soon(); }
  /** It goes to where the map has it, at once or as soon as it hangs on `until`. */
  letGo(h: Held, until?: string): void { h.onto = undefined; if (until) (h.until = until), (h.late = performance.now() + WAITS); else h.over = performance.now(); this.soon(); }
  get inHand(): boolean { return this.helds.length > 0; }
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
    if (this.helds.length) this.soon();
  }
  /** All that hangs on a thing, and itself. */
  branchOf(id: string): Set<string> { const m = this.level?.map; const i = m?.at.get(id); return new Set(m && i !== undefined ? branch(m, i).map((k) => m.things[k]!.id) : [id]); }
  /** Whether a thing takes most of the window. */
  fills(id: string): boolean { const i = this.level?.map.at.get(id); return i !== undefined && this.sr[i]! * 2 > Math.min(this.w, this.h) * 0.6; }
  /** Where a thing is drawn, with its size: as a circle, or as a card or box. */
  boxAt(id: string): { x: number; y: number; w: number; h: number; round: boolean } | undefined {
    const m = this.level?.map;
    const i = m?.at.get(id);
    if (!m || i === undefined || this.al[i]! < 0.1) return undefined;
    return this.extent(m, i);
  }
  /** Those that are drawn away from what they hang on: their line goes there, wherever they are. */
  private loose = new Set<number>();
  /** What is in a hand is drawn there. `S`: how big the level is drawn. */
  private inHands(m: Drawing, S: number): void {
    this.loose.clear();
    if (!this.helds.length) return;
    const now = performance.now();
    const { sx, sy, ex, ey } = this;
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
      if (h.to || h.until || h.over !== undefined) this.soon();
      return true;
    });
  }
  /** In the tree: where a thing would stand under this one, below the last that hangs on it. The line for it lies over the boxes. */
  slotAt(id: string, onto: string): { x: number; y: number; w: number } | undefined {
    const m = this.level?.map;
    const [i, t] = [m?.at.get(id), m?.at.get(onto)];
    if (!m || i === undefined || t === undefined || !this.isBox(m, t)) return undefined;
    const own = new Set(branch(m, i));
    const last = m.kids[t]!.filter((k) => !own.has(k) && this.isBox(m, k)).at(-1);
    const [w, h] = this.boxOf(m, last ?? t);
    // Clear of the ring round the one it goes below.
    return last === undefined ? { x: this.sx[t]! - w * 0.38, y: this.sy[t]! + h / 2 + 16, w } : { x: this.sx[last]! - w / 2, y: this.sy[last]! + h / 2 + 5, w };
  }
  /** Where it would hang if it were let go now: a line to that one. */
  private aims(m: Drawing, c: Colours): void {
    const { ctx, sx, sy } = this;
    for (const h of this.helds) {
      const [i, t] = [m.at.get(h.id), h.onto === undefined ? undefined : m.at.get(h.onto)];
      if (i === undefined || t === undefined) continue;
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle = c.bands[DONE]!;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      if (!(this.boxed && this.isBox(m, t))) { ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.moveTo(sx[t]!, sy[t]!); ctx.lineTo(sx[i]!, sy[i]!); ctx.stroke(); }
      ctx.restore();
    }
  }

  /** What is drawn at a point of the window, for a press; with `near`, or so many pixels beside it. `but`: not one of these. */
  idAt(x: number, y: number, near = 0, but?: ReadonlySet<string>): string | undefined {
    if (!this.on || this.plane.moving) return undefined;
    let i = this.pick(x, y, but);
    if (i < 0 && near) i = this.beside(x, y, near, but);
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
    const says = new Map(HUES.map((t) => [t as string, of(`var(--is-${t})`)]));
    const ground = of('var(--we-role-ground)');
    const colours = {
      tints, says, ground, text: of('var(--we-role-text)'), dim: of('var(--dim)'), line: of('var(--we-role-text-faint)'), flow: of('var(--we-role-place-lilac)'), font: getComputedStyle(this.host).fontFamily,
      bands: ['not', 'way', 'yes', 'held', 'done', 'none'].map((v) => of(`var(--map-${v})`)),
      ramp: [0, 25, 50, 75, 100].map((v) => of(`color-mix(in oklab, var(--map-way-far) ${v}%, var(--map-way))`)),
    };
    probe.remove();
    return (this.colours = colours);
  }

  /** The circle the plane has for a level, with its name, is not in the picture while the map is. */
  private cover(on: boolean): void {
    if (this.plane.el.classList.contains('mapped') !== on) this.plane.el.classList.toggle('mapped', on);
  }

  // ---- drawing ----

  /** The map one is in, or goes to, or has just left: the deepest one on the way. While one goes from one into another it is the outer. */
  private find(): { path: string[]; map: Drawing } | undefined {
    const now = this.plane.currentPath;
    const to = this.plane.bound;
    const [short, long] = !to || to.length >= now.length ? [now, to ?? now] : [to, now];
    if (long.length > short.length && long.slice(0, short.length).join('/') === short.join('/')) { const map = this.world.map(short.at(-1)!); if (map) return { path: short, map }; }
    for (const path of [now, ...(to ? [to] : [])]) for (let n = path.length; n > 1; n--) {
      const map = this.world.map(path[n - 1]!);
      if (map) return { path: path.slice(0, n), map };
    }
    return undefined;
  }
  /** SEAM(map-m4): where a thing stands now, so a face can follow it without drawing the map. */
  /** The upper right corner of a thing that is a card now. */
  private corners = new Map<number, { x: number; y: number }>();
  private spot(address: string): { x: number; y: number; r: number; /** Of a box, from its middle to its upper edge. */ half?: number; corner?: { x: number; y: number } } | undefined {
    const m = this.level?.map;
    const i = m?.at.get(thingId(split(this.plane.current).source, address));
    if (i === undefined || this.al[i]! < 0.2) return;
    return { x: this.sx[i]!, y: this.sy[i]!, r: this.sr[i]!, ...(this.isBox(m!, i) ? { half: this.boxOf(m!, i)[1] / 2 } : {}), ...(this.cards.has(i) ? { corner: this.corners.get(i) } : {}) };
  }
  /** SEAM(call): what the map says to who puts the people of a call on it; `drawn` after every picture. */
  drawn?: () => void;
  skips(who: (did: string) => boolean): void {
    this.people.skips = who;
  }
  ground(): Ground {
    const self = this;
    const at = (i: number) => {
      const card = self.near.hidden ? undefined : self.cards.get(i);
      const r = Math.max(1, self.sr[i]!);
      const [x, y] = [self.sx[i]!, self.sy[i]!];
      const box = self.isBox(self.level!.map, i) ? self.boxOf(self.level!.map, i) : undefined;
      if (box && !card) return { x, y, r, w: box[0], h: box[1] };
      return card ? { x, y, r: Math.max(r, 40), w: Math.max(card.offsetWidth, self.level!.map.below[i] ? r * 2 : 0), h: Math.max(card.offsetHeight, self.level!.map.below[i] ? r * 2 : 0) } : { x, y, r, w: Math.min(r, self.level!.map.below[i] ? r : 34) * 2, h: Math.min(r, self.level!.map.below[i] ? r : 34) * 2 };
    };
    return {
      get on() { return self.on && Boolean(self.level) && !self.opened; },
      get moving() { return self.plane.moving; },
      seat: (address) => {
        const i = self.level?.map.at.get(thingId(split(self.plane.current).source, address));
        return i === undefined || self.al[i]! < 0.2 ? undefined : at(i);
      },
      whole: () => {
        const m = self.level?.map;
        if (!m) return undefined;
        if (!m.middle) return at(m.tops[0]!);
        const [p, S] = [self.plane.seen(self.level!.path), self.plane.span];
        const r = m.middle.r * S * p.k;
        return { x: p.x + m.middle.x * S * p.k, y: p.y + m.middle.y * S * p.k, r, w: r * 2, h: r * 2 };
      },
      solids: (but = '') => {
        const m = self.level?.map;
        const box = (q: DOMRect, heavy: number): Solid => ({ box: [q.x, q.y, q.right, q.bottom], heavy });
        const host = self.host.getBoundingClientRect();
        const over = [...self.covers, ...[...document.querySelectorAll('.viewswitch, .map-side, .map-strip, .call[data-size=small], .whohere, .map-steps button, .rim, .horizon b, .hints, .saying, .zoomer, .my-corner, .since, .call-node, .maybe-ghost, .maybe-card, .maybe-round, .maybe-more:not([hidden]), .map-takes > .taker')].filter((e) => !but || !e.matches(but)).map((e) => e.getBoundingClientRect()).filter((q) => q.width)];
        return [
          ...over.map((q) => box(q, 8)),
          ...(self.doors.hidden ? [] : self.boxes).map((q) => box(q, 4)),
          ...self.named.map((q): Solid => ({ box: q, heavy: 4 })),
          ...(self.near.hidden ? [] : [...self.cards.values()]).map((e) => { const q = e.getBoundingClientRect(); return box(new DOMRect(q.x - host.x, q.y - host.y, q.width, q.height), 3.5); }),
          ...(m ? Array.from({ length: m.things.length }, (_, i) => i).filter((i) => self.sr[i]! > 5 && self.sr[i]! < 160 && self.al[i]! > 0.3 && self.sx[i]! > -50 && self.sx[i]! < self.w + 50 && self.sy[i]! > 0 && self.sy[i]! < self.h).slice(0, 200).map((i): Solid => { const r = Math.min(self.sr[i]!, m.below[i] ? 160 : 34); return { box: [self.sx[i]! - r, self.sy[i]! - r, self.sx[i]! + r, self.sy[i]! + r], heavy: 1.2 }; }) : []),
        ];
      },
      free: () => {
        const px = (name: string) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
        self.edges ??= [px('--west'), px('--east'), px('--bar')];
        const [west, east, bar] = self.edges;
        const low = self.covers.filter((q) => q.y > self.h * 0.72 && q.width > 200).map((q) => q.y);
        return [west + 8, bar + (self.w < 700 ? 66 : 76), self.w - east - 8, Math.min(self.h - 14, ...low) - 6];
      },
      looked: () => self.looked(),
    };
  }
  private edges?: [number, number, number];
  /** Where words stand in the picture that was drawn last. */
  private named: [number, number, number, number][] = [];
  /** What somebody looks at who sees this: what is chosen, or else what is in the middle, once they are nearer than at first. */
  looked(): string | undefined {
    const m = this.level?.map;
    if (!m || !this.on || this.plane.moving) return undefined;
    const of = (i: number) => split(m.things[i]!.id).address || undefined;
    const chosen = this.plane.chosen === undefined ? undefined : m.at.get(this.plane.chosen);
    const inside = (i: number) => this.al[i]! > 0.3 && this.sx[i]! > -20 && this.sx[i]! < this.w + 20 && this.sy[i]! > 60 && this.sy[i]! < this.h + 20;
    if (chosen !== undefined && inside(chosen)) return of(chosen);
    if (!this.plane.eye()) return undefined;
    const free = this.ground_.free();
    const [cx, cy] = [(free[0] + free[2]) / 2, (free[1] + free[3]) / 2];
    let [best, least] = [-1, Math.min(this.w, this.h) * 0.3];
    for (let i = 0; i < m.things.length; i++) {
      if (!inside(i) || this.sr[i]! < 4) continue;
      // The edge of a big one is nearer than its middle, and of two that are as near the bigger one is meant.
      const d = Math.max(0, Math.hypot(this.sx[i]! - cx, this.sy[i]! - cy) - this.sr[i]! * 0.7) - Math.min(20, this.sr[i]! * 0.2);
      if (d < least) [best, least] = [i, d];
    }
    return best < 0 ? undefined : of(best);
  }
  private ground_ = this.ground();
  private room(n: number): void {
    if (this.sx.length >= n) return;
    for (const k of ['sx', 'sy', 'sr', 'ex', 'ey', 'er'] as const) this[k] = new Float64Array(n);
    this.al = new Float32Array(n);
  }
  /** Of a thing its colour: by the words all flows share, or by those of one. */
  private colourOf(m: Drawing, i: number, c: Colours): string {
    const it = m.things[i]!;
    if (this.words_ !== undefined && it.flow !== this.words_) return c.bands[NONE]!;
    if (it.mark >= BANDS.length) return this.markOf(m, it.mark, c);
    // In no flow: then of which kind it is, for there is nothing else to say.
    if (it.band === NONE && this.words_ === undefined) return c.tints.get(tintOf(it.tint))!;
    return it.band === WAY ? c.ramp[Math.round(it.value * 4)]! : c.bands[it.band]!;
  }
  /** The colour of a word things stand at. */
  private markOf(m: Drawing, b: number, c: Colours): string {
    const { tint } = m.marks[b]!;
    return tint ? c.says.get(tint)! : tint === '' ? c.bands[NOT]! : c.bands[b]!;
  }
  /** What is below a thing all says the same, and a person said it of the thing itself too: only then it has that colour. */
  private settled(m: Drawing, i: number): boolean {
    if (!m.worked[i]) return false;
    const B = m.marks.length;
    const { mark } = m.things[i]!;
    return mark >= BANDS.length && agreed(m.sums.subarray(i * B, (i + 1) * B), m.marks) === mark;
  }
  /** Where a flow follows the word of a thing, that word is its own also when others are below it: that it is broken down, or not yet. That it is true counts only with them. */
  private ownSays(m: Drawing, i: number): boolean {
    const it = m.things[i]!;
    return this.settled(m, i) || Boolean(it.stage && !it.stage.person && it.mark >= BANDS.length && m.marks[it.mark]!.value);
  }
  /** What it says of its parts is not so: a broken line of the colour it would have. */
  private unsure(x: number, y: number, r: number, c: Colours, a: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = c.says.get('rose')!;
    ctx.lineWidth = clamp(r * 0.07, 1.4, 2.4);
    ctx.setLineDash([clamp(r * 0.2, 3, 6), clamp(r * 0.24, 3, 8)]);
    ctx.beginPath();
    ctx.arc(x, y, r - clamp(r * 0.12, 2, 6), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  /** The sign of a word, in the middle of a point: a colour alone does not say it to everybody. */
  private signs(m: Drawing, n: number, seen: (i: number, r: number) => boolean, c: Colours): void {
    const { ctx } = this;
    for (let i = 0; i < n; i++) {
      const it = m.things[i]!;
      const r = this.sr[i]!;
      if (m.marks[it.mark]?.sign !== 'leaf' || m.below[i] || r < 5 || this.al[i]! < 0.05 || !seen(i, r) || this.cardAt.has(i) || this.isBox(m, i)) continue;
      const k = (Math.min(r, 34) * 1.25) / 24;
      ctx.save();
      ctx.translate(this.sx[i]! - 12 * k, this.sy[i]! - 12 * k);
      ctx.scale(k, k);
      ctx.globalAlpha = this.al[i]!;
      ctx.fillStyle = c.ground;
      ctx.fill(LEAF);
      ctx.restore();
    }
  }
  /** What hangs below each, of the one flow whose words are said. */
  private summed?: { map: Drawing; flow: number; sums: Int32Array };
  private sumsOf(m: Drawing): Int32Array {
    if (this.words_ === undefined) return m.sums;
    if (this.summed?.map !== m || this.summed.flow !== this.words_) {
      const { sums } = sumUp(m.things.map((x) => (x.flow === this.words_ ? x.band : NONE)), m.by, m.order, m.marks.length);
      this.summed = { map: m, flow: this.words_, sums };
    }
    return this.summed!.sums;
  }
  private draw(): void {
    this.missed = this.stands;
    if (this.stands) return;
    const t0 = performance.now();
    const { ctx } = this;
    const it = this.find();
    const here = Boolean(it && it.path.at(-1) === this.plane.current);
    if (!it || (!here && !this.plane.between)) {
      // The one who has just gone in sees the edge a moment longer, while the level comes.
      if (this.level) this.canvas.classList.add('gone'), (this.level = undefined), this.clear();
      // The map can be gone for a moment while it is read once more: what somebody writes in stays.
      if (!this.places.stays(this.plane.current) || ['list', 'raw'].includes(this.world.modeOf(this.plane.current))) this.places.clear(); // SEAM(map-m3)
      this.heed();
      this.cover(false);
      this.people.follow(false); // SEAM(map-m4)
      this.drawn?.(); // SEAM(call)
      return;
    }
    if (this.canvas.classList.contains('gone')) this.canvas.classList.remove('gone');
    this.level = it;
    const m = it.map;
    this.words_ = flowSaid(m.flows, this.saying);
    // SEAM(map-m2): the round map and the tree trade places; a tree draws no line behind a card.
    if (this.world.stepLay(m)) this.soon();
    const fade = this.world.lineFade(it.path.at(-1)!);
    // Before anything is written: what is asked for after that makes the page work out all of it again.
    if (!this.plane.moving && !this.helds.length) {
      this.covers = [...document.querySelectorAll('.viewswitch, .rail, .map-side, .side-in, .dock, .west, .tools, .askline, .writer, .sift, .since, .map-place .switch')].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0); // SEAM(map-m1)
      const css = getComputedStyle(document.documentElement);
      const [west, call, right, low] = ['--west', '--beside-call', '--east', '--line-room'].map((n) => parseFloat(css.getPropertyValue(n)) || 0) as [number, number, number, number];
      this.free = { left: west + call, right, low };
      this.column.lay(low, this.w < 700);
      const tools = this.w < 700 ? undefined : document.querySelector('.tools')?.getBoundingClientRect();
      this.aside = tools?.width ? Math.max(0, tools.right - (west + call)) : 0;
      const mid = (this.w + west + call - right) / 2;
      const over = [...document.querySelectorAll(HEAD)].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0 && q.y < 160 && q.x < mid + 110 && q.right > mid - 110);
      this.head = Math.max(TOP, ...over.map((q) => q.bottom));
    }
    const n = m.things.length;
    this.room(n);
    const [{ sx, sy, sr, ex, ey, er, al }, c] = [this, this.look()];
    const at = this.plane.seen(it.path);
    const S = this.plane.span * at.k;
    const now = this.plane.currentPath;
    const bound = this.plane.bound;
    // On the way to it or away from it, as a level among others.
    const whole = here && !(bound && bound.length < it.path.length) ? 1 : it.path.length > now.length || (bound && it.path.length > bound.length) ? (m.inside ? 1 : soft(0.35, 0.85, S / this.plane.span)) : 1;
    // Which one is gone into, and how far; and what is in there, when that is a map.
    const longer = now.length > it.path.length ? now : bound && bound.length > it.path.length ? bound : undefined;
    const into = longer && longer.slice(0, it.path.length).join('/') === it.path.join('/') ? (m.at.get(longer[it.path.length]!) ?? -1) : -1;
    const half = (this.world.short * this.world.field.px) / 2;
    const edge = into >= 0 ? this.world.edgeOf(m, into) : undefined;
    const ke = edge ? soft(0.4, 1, (edge[2] * S) / half) : 0;
    const [ix, iy] = edge ? [at.x + edge[0] * S, at.y + edge[1] * S] : [0, 0];
    const deep = into >= 0 ? longer!.slice(0, it.path.length + 1) : undefined;
    const inner = deep && ke > 0 ? this.world.map(deep.at(-1)!) : undefined;
    // The level just past this map, on the way in or on the way back. What is not itself a map never brings its edge
    // forward, so this circle would grow to a wall; coming back, it is still that large. It leaves by how big it is,
    // as the picture of a perspective does: there while it is small, and gone before it fills the window.
    const past = [now, bound].find((p) => p && p.length === it.path.length + 1 && p.slice(0, it.path.length).join('/') === it.path.join('/'))?.at(-1);
    const bare = Boolean(bound && past && !this.world.map(past));
    const side = Math.min(this.w, this.h);
    // The title, at rest, is about a third of the window. Past that it is the place one left.
    const bySize = (px: number) => (bare ? Math.max(0, Math.min(1, (0.42 * side - px) / (0.06 * side))) : 1);
    // What is around it comes into the picture on the way out, when the map is clearly smaller than it was, and then alone. How small it is
    // by itself says nothing: beside a panel, or two, it rests at less than what is on the way out without one.
    const leaves = here && bound !== undefined && bound.slice(0, it.path.length).join('/') !== it.path.join('/') && at.k <= Math.min(0.8, this.plane.rest * 0.83);
    // From one map into another the card the plane has for a thing is not in the picture either.
    this.cover((here && !leaves && ke === 0) || Boolean(deep && this.world.map(deep.at(-1)!)));
    const away = 1 + 1.3 * ke;
    for (let i = 0; i < n; i++) {
      (sx[i] = at.x + m.x[i]! * S), (sy[i] = at.y + m.y[i]! * S), (sr[i] = m.r[i]! * S);
      (ex[i] = at.x + m.cx[i]! * S), (ey[i] = at.y + m.cy[i]! * S), (er[i] = m.reach[i]! * S);
      al[i] = whole;
      if (ke > 0 && i !== into) {
        (sx[i] = ix + (sx[i]! - ix) * away), (sy[i] = iy + (sy[i]! - iy) * away), (ex[i] = ix + (ex[i]! - ix) * away), (ey[i] = iy + (ey[i]! - iy) * away);
        al[i] = whole * (1 - ke);
      }
    }
    let onward: { m: Drawing; ox: number; oy: number; scale: number } | undefined;
    if (inner) {
      const to = this.plane.seen(deep!);
      const T = this.plane.span * to.k;
      onward = { m: inner, ox: to.x, oy: to.y, scale: T };
      inner.things.forEach((x, k) => {
        const i = m.at.get(x.id);
        if (i === undefined) return;
        // From where it is in the whole, and not from where the others are pushed to.
        (sx[i] = mix(at.x + m.x[i]! * S, to.x + inner.x[k]! * T, ke)), (sy[i] = mix(at.y + m.y[i]! * S, to.y + inner.y[k]! * T, ke)), (sr[i] = mix(m.r[i]! * S, inner.r[k]! * T, ke));
        (ex[i] = mix(at.x + m.cx[i]! * S, to.x + inner.cx[k]! * T, ke)), (ey[i] = mix(at.y + m.cy[i]! * S, to.y + inner.cy[k]! * T, ke)), (er[i] = mix(m.reach[i]! * S, inner.reach[k]! * T, ke));
        al[i] = whole;
      });
    }
    if (bare) for (let i = 0; i < n; i++) al[i]! *= bySize(sr[i]! * 2);
    if (here && ke === 0) this.inHands(m, S);
    const out = this.world.siftedOut(it.path.at(-1)!);
    // Not saved yet: paler, till the node has it.
    for (let i = 0; i < n; i++) if (m.things[i]!.waits) al[i]! *= 0.5;
    if (out || this.lit) for (let i = 0; i < n; i++) if (out?.[i] || (this.lit && !this.lit(i, m))) al[i]! *= 0.13;
    const dpr = this.canvas.width / Math.max(1, this.w);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    const inside = (i: number, r: number) => sx[i]! + r > 0 && sx[i]! - r < this.w && sy[i]! + r > 0 && sy[i]! - r < this.h;
    const middle = m.middle && { x: at.x + m.middle.x * S, y: at.y + m.middle.y * S, r: m.middle.r * S };
    if (middle && ke > 0) (middle.x = ix + (middle.x - ix) * away), (middle.y = iy + (middle.y - iy) * away);
    const sums = this.sumsOf(m);
    const rest = here && ke === 0;
    const chosen = this.plane.chosen === undefined ? undefined : m.at.get(this.plane.chosen);
    const veil = bySize(middle ? middle.r * 2 : 0);
    // SEAM(map-m1): the ground under the things. A thing's screen x is left as it is.
    this.tilt.lay(ctx, m, { w: this.w, h: this.h, ox: at.x, oy: at.y, scale: S, crossing: ke, ...(onward ? { next: onward } : {}), show: here && !this.plane.moving, sx, sy, ey, ...(middle ? { middle } : {}), colour: c.flow });
    this.boxed = Boolean(m.box) && fade < 0.001;
    if (this.boxed) this.branches(m, whole * (1 - ke) * veil, c);
    else if (fade > 0.03) this.lines(m, middle, whole * (1 - ke) * fade * veil, c); // SEAM(map-m2)
    if (fade > 0.03 || this.boxed) this.ties(m, rest ? [this.hover, chosen ?? -1] : [], c);
    if (middle) this.middle(m, middle, sums, whole * (1 - ke) * veil, c);
    this.aims(m, c);
    // Points first, many of one colour at once; then the orbs over the lines that lead to them.
    const by = new Map<string, number[]>();
    const orbs: number[] = [];
    for (let i = 0; i < n; i++) {
      if (al[i]! < 0.02 || this.isBox(m, i)) continue;
      if (m.below[i]) { orbs.push(i); continue; }
      const point = Math.max(0.9, sr[i]!);
      if (!inside(i, point) || (rest && this.cards.has(i) && this.cardly(m, i) === 1)) continue;
      const a = al[i]! * (1 - (rest ? this.cardly(m, i) : 0));
      const key = `${this.colourOf(m, i, c)}|${a.toFixed(2)}`;
      const had = by.get(key);
      if (had) had.push(i); else by.set(key, [i]);
    }
    for (const [key, list] of by) {
      const [colour, a] = key.split('|') as [string, string];
      ctx.beginPath();
      for (const i of list) { const r = clamp(sr[i]!, 0.9, 34); ctx.moveTo(sx[i]! + r, sy[i]!), ctx.arc(sx[i]!, sy[i]!, r, 0, TAU); }
      ctx.fillStyle = colour;
      ctx.globalAlpha = Number(a);
      ctx.fill();
      // Nearer one sees of which kind it is.
      for (const i of list) if (sr[i]! > 4.5 && m.things[i]!.mark < B0) { ctx.beginPath(); ctx.arc(sx[i]!, sy[i]!, Math.min(34, sr[i]!) + 1.6, 0, TAU); ctx.strokeStyle = c.tints.get(tintOf(m.things[i]!.tint))!; ctx.lineWidth = 1.4; ctx.globalAlpha = Number(a) * soft(4.5, 9, sr[i]!); ctx.stroke(); }
    }
    this.signs(m, n, inside, c);
    if (this.boxed) this.boxes_(m, c, rest);
    // The one that one is in: its edge is that of the window.
    const title = m.inside && ke === 0 ? m.tops[0]! : -1;
    for (const i of orbs) if (inside(i, Math.max(er[i]!, sr[i]!) + 40) || i === into || i === title) this.orb(m, i, sums, c, i === into ? ke : i === title ? 1 : 0, middle, Boolean(inner) || i === title, at.k);
    ctx.globalAlpha = 1;
    for (const [i, colour, wide] of [[this.hover, c.text, 1.4], [chosen ?? -1, c.bands[DONE]!, 2.4]] as [number, string, number][]) if (i >= 0 && i < n && al[i]! > 0.4 && rest && (!this.cards.has(i) || (m.below[i] && i !== title && !this.isBox(m, i)))) {
      ctx.beginPath();
      if (this.isBox(m, i)) { const [w, h] = this.boxOf(m, i); ctx.roundRect(sx[i]! - w / 2 - 4, sy[i]! - h / 2 - 4, w + 8, h + 8, 7); } else ctx.arc(sx[i]!, sy[i]!, Math.max(3, sr[i]!) + 5, 0, TAU);
      ctx.strokeStyle = colour; ctx.lineWidth = wide; ctx.stroke();
    }
    this.legend(m, here && !this.plane.moving);
    this.ways(m, title, here && !this.plane.moving && ke === 0, c);
    this.pieces(m, title, rest ? chosen : undefined, rest && whole === 1);
    this.whoTakes(m, title);
    this.names(m, middle, c, into, ke);
    if (ke === 0) this.shine(m, c);
    this.beside_(m, rest && !this.plane.moving && !this.helds.length && !this.places.whole(this.plane.current) ? chosen : undefined);
    ctx.globalAlpha = 1;
    this.people.follow(true); // SEAM(map-m4)
    this.edges = undefined;
    this.drawn?.(); // SEAM(call)
    // SEAM(map-m3)
    this.places.look({ key: m, n, moving: this.plane.moving, held: this.plane.current, aside: this.aside, frame: { w: this.w, h: this.h, top: this.head, ...this.free }, read: (i, s) => { const t = m.things[i]!; s.id = t.id; s.x = sx[i]!; s.y = sy[i]!; s.r = this.isBox(m, i) ? 0 : sr[i]!; s.cx = ex[i]!; s.cy = ey[i]!; s.reach = er[i]!; s.seen = al[i]!; }, words: () => this.words_on(m, n) });
    this.heed();
    this.took.push(performance.now() - t0);
    if (this.took.length > 600) this.took.shift();
  }
  // ---- the tree: boxes with a name in each, and a line to each ----

  /** Whether the map stands as a tree now, and is not on its way there. */
  private boxed = false;
  /** One that has a box in it: not a slip, and not the heap. */
  private isBox = (m: Drawing, i: number): boolean => this.boxed && m.box!.w[i]! > 0;
  /** So wide and so high is it on the screen. */
  private boxOf(m: Drawing, i: number): [number, number] {
    const k = this.sr[i]! / m.r[i]!;
    return [m.box!.w[i]! * k, m.box!.h[i]! * k];
  }
  private sides(m: Drawing, i: number): { x: number; y: number; w: number; h: number } { const [w, h] = this.boxOf(m, i); return { x: this.sx[i]!, y: this.sy[i]!, w: w / 2, h: h / 2 }; }
  private branches(m: Drawing, a: number, c: Colours): void {
    if (a < 0.02) return;
    const { ctx, sx, sy, al, w, h } = this;
    ctx.beginPath();
    m.box!.path.forEach((p, i) => {
      if (!p.length || al[i]! < 0.03) return;
      const up = m.by[i]!;
      const [x, y] = [sx[i]!, sy[i]!];
      const free = this.loose.has(i) && up >= 0 && m.box!.w[up]! > 0;
      if (free) p = elbow(this.sides(m, up), this.sides(m, i));
      const S = free ? 1 : this.sr[i]! / m.r[i]!;
      const [x0, y0] = [x + p[0]! * S, y + p[1]! * S];
      if (Math.max(x0, x) < 0 || Math.min(x0, x) - 40 * S > w || Math.max(y0, y) < 0 || Math.min(y0, y) > h) return;
      ctx.moveTo(x0, y0);
      for (let k = 2; k < p.length; k += 2) ctx.lineTo(x + p[k]! * S, y + p[k + 1]! * S);
    });
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = 0.55 * a;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  /** Those that are no pieces of the page. From far they are bars of one colour, many at once; nearer each has its name. */
  private boxes_(m: Drawing, c: Colours, rest: boolean): void {
    const { ctx, sx, sy, al } = this;
    const far = new Map<string, number[]>();
    const near: number[] = [];
    for (let i = 0; i < m.things.length; i++) {
      if (al[i]! < 0.02 || !this.isBox(m, i) || (rest && this.cards.has(i))) continue;
      const [w, h] = this.boxOf(m, i);
      if (sx[i]! + w / 2 < 0 || sx[i]! - w / 2 > this.w || sy[i]! + h / 2 < 0 || sy[i]! - h / 2 > this.h) continue;
      // What much hangs on says what it is as long as there is any room for that.
      if (w / BOX.w > 0.6 || (m.below[i] && w > 60 && h > 15)) { near.push(i); continue; }
      const key = `${m.worked[i] && !this.ownSays(m, i) ? c.bands[NOT]! : this.colourOf(m, i, c)}|${al[i]!.toFixed(2)}`;
      const had = far.get(key);
      if (had) had.push(i); else far.set(key, [i]);
    }
    for (const [key, list] of far) {
      const [colour, a] = key.split('|') as [string, string];
      ctx.fillStyle = colour;
      ctx.globalAlpha = Number(a) * 0.85;
      ctx.beginPath();
      for (const i of list) { const [w, h] = this.boxOf(m, i); w > 20 ? ctx.roundRect(sx[i]! - w / 2, sy[i]! - h / 2, w, h, Math.min(8, h * 0.25)) : ctx.rect(sx[i]! - w / 2, sy[i]! - h / 2, Math.max(1, w), Math.max(1, h)); }
      ctx.fill();
    }
    for (const i of near) this.sheet(m, i, c);
    ctx.globalAlpha = 1;
  }
  /** One of them, near enough to be read: as the piece of the page looks that it is at rest. */
  private sheet(m: Drawing, i: number, c: Colours): void {
    const { ctx } = this;
    const [x, y, a] = [this.sx[i]!, this.sy[i]!, this.al[i]!];
    const [w, h] = this.boxOf(m, i);
    const k = w / BOX.w;
    const [left, top] = [x - w / 2, y - h / 2];
    const ring = Boolean(m.worked[i]) && !this.settled(m, i);
    const colour = ring && !this.ownSays(m, i) ? c.tints.get(tintOf(m.things[i]!.tint))! : this.colourOf(m, i, c);
    ctx.beginPath();
    ctx.roundRect(left, top, w, h, 8 * Math.min(2, k));
    ctx.globalAlpha = a;
    ctx.fillStyle = c.ground;
    ctx.fill();
    ctx.globalAlpha = a * 0.26;
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.globalAlpha = a;
    if (ring) this.share(m, left + 13 * k, y, 5.5 * k, m.sums.subarray(i * m.marks.length, (i + 1) * m.marks.length), c, a);
    else { ctx.beginPath(); ctx.roundRect(left, top, 4.5 * k, h, 2 * k); ctx.fill(); }
    const size = Math.max(12 * k, m.below[i] ? 9 : 0);
    if (size < 7) return;
    const high = (size * 7) / 6;
    const font = `650 ${size}px ${c.font}`;
    const from = (ring ? 25 : 11) * k;
    const lines = this.wrap(m.things[i]!.name, font, w - from - 6 * k, Math.max(1, Math.floor((h - 5 * k) / high)));
    ctx.globalAlpha = a;
    ctx.font = font;
    ctx.fillStyle = c.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    lines.forEach((l, q) => ctx.fillText(l, left + from, y + (q - (lines.length - 1) / 2) * high));
  }
  private lines(m: Drawing, middle: { x: number; y: number } | undefined, a: number, c: Colours): void {
    const { ctx, sx, sy, sr, al } = this;
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.1;
    // Those that stay and those that go are drawn apart: one goes while the others are there.
    for (const all of [true, false]) {
      ctx.beginPath();
      let seen = a;
      for (let i = 0; i < m.things.length; i++) {
        const p = m.by[i]!;
        // A point stands close to its own: a line to each would only make it grey. Near by one sees them.
        if ((!m.below[i] && sr[i]! < 11) || (p < 0 && (!middle || i === m.heap))) continue;
        const less = Math.min(al[i]!, p < 0 ? a : al[p]!);
        if (less < 0.03 || less > 0.985 !== all) continue;
        const [x, y] = p < 0 ? [middle!.x, middle!.y] : [sx[p]!, sy[p]!];
        if (Math.max(x, sx[i]!) < 0 || Math.min(x, sx[i]!) > this.w || Math.max(y, sy[i]!) < 0 || Math.min(y, sy[i]!) > this.h) continue;
        seen = less;
        ctx.moveTo(x, y);
        ctx.lineTo(sx[i]!, sy[i]!);
      }
      ctx.globalAlpha = 0.34 * (all ? 1 : seen);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // ---- lines between two things ----

  /** The line that is open, by its key. */
  line?: string;
  private keyOf = (m: Drawing, k: number): string => tieOfMap(m, m.named[k]!).key;
  /** Of each line that is drawn: its two ends and the bend, and where its words stand. */
  private lines_: { k: number; pts: [number, number, number, number, number, number]; box?: [number, number, number, number] }[] = [];
  /** Which line is at a point of the window: its words, or itself. */
  lineAt(x: number, y: number): string | undefined {
    const m = this.level?.map;
    if (!m || !this.on || this.plane.moving) return undefined;
    const said = this.lines_.find(({ box }) => box && x > box[0] - 3 && x < box[2] + 3 && y > box[1] - 3 && y < box[3] + 3);
    if (said) return this.keyOf(m, said.k);
    let [best, far] = [-1, 7];
    for (const { k, pts } of this.lines_) for (let i = 1; i < 24; i++) { const [px, py] = onCurve(pts, i / 24); const d = Math.hypot(px - x, py - y); if (d < far) [best, far] = [k, d]; }
    return best < 0 ? undefined : this.keyOf(m, best);
  }
  lineMiddle(key: string): [number, number] | undefined {
    const m = this.level?.map;
    const it = m && this.lines_.find((l) => this.keyOf(m, l.k) === key);
    return it && (it.box ? [(it.box[0] + it.box[2]) / 2, (it.box[1] + it.box[3]) / 2] : onCurve(it.pts, 0.5));
  }
  /** What a thing names without hanging on it: of the one that is pointed at or chosen, and in a small part of all of them, softly. What somebody drew has its words near it, always. */
  private ties(m: Drawing, of: number[], c: Colours): void {
    const { ctx, sx, sy, al } = this;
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
      if (Math.max(pts[0], pts[2], pts[4]) < 0 || Math.min(pts[0], pts[2], pts[4]) > this.w || Math.max(pts[1], pts[3], pts[5]) < 0 || Math.min(pts[1], pts[3], pts[5]) > this.h) return;
      const alpha = Math.min(al[a]!, al[b]!) * (strong ? 0.95 : drawn || also ? 0.6 : 0.2);
      ctx.strokeStyle = ctx.fillStyle = c.flow;
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = open ? 3 : strong ? 1.9 : drawn ? 1.5 : 1;
      ctx.stroke();
      const it: (typeof this.lines_)[number] = { k, pts };
      this.lines_.push(it);
      if (!drawn && !strong) return;
      // Which way it goes: a tip where it comes to the other one.
      const end = this.extent(m, b);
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
      const hits = (p: number[]): boolean => [...this.lies, ...words.map((o) => o.box)].some((o) => p[0]! < o[2]! + 2 && p[2]! > o[0]! - 2 && p[1]! < o[3]! + 2 && p[3]! > o[1]! - 2) || [a, b].some((i) => { const e = this.extent(m, i); return Math.abs((p[0]! + p[2]!) / 2 - e.x) < (e.w + w) / 2 && Math.abs((p[1]! + p[3]!) / 2 - e.y) < e.h / 2 + 10; });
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
  /** What a thing covers now. */
  private extent(m: Drawing, i: number): { x: number; y: number; w: number; h: number; round: boolean } {
    const card = m.below[i] ? undefined : this.cardAt.get(i);
    if (card) return { x: card[0], y: card[1], w: card[2], h: card[3], round: false };
    if (this.isBox(m, i)) { const [w, h] = this.boxOf(m, i); return { x: this.sx[i]!, y: this.sy[i]!, w, h, round: false }; }
    const r = Math.max(4, m.below[i] ? this.sr[i]! : Math.min(34, this.sr[i]!));
    return { x: this.sx[i]!, y: this.sy[i]!, w: 2 * r, h: 2 * r, round: true };
  }
  /** What everything here hangs on: the level itself. */
  private middle(m: Drawing, at: { x: number; y: number; r: number }, sums: Int32Array, a: number, c: Colours): void {
    const { ctx } = this;
    const { x, y, r } = at;
    if (a < 0.02 || x + r < 0 || x - r > this.w || y + r < 0 || y - r > this.h) return;
    ctx.globalAlpha = a;
    this.ball(x, y, r, c, c.tints.get('water')!);
    const sum = m.marks.map((_, b) => m.tops.reduce((k, i) => k + sums[i * m.marks.length + b]!, 0));
    this.share(m, x, y, r, sum, c, a * (1 - soft(120, 260, r)));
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
  private share(m: Drawing, x: number, y: number, r: number, of: ArrayLike<number>, c: Colours, a: number): void {
    const sum = ringOf(of, m.marks);
    const all = sum.reduce((p, q) => p + q, 0);
    if (!all || a < 0.02 || r < 3.5) return;
    const { ctx } = this;
    const wide = clamp(r * 0.13, 1.6, 5.5);
    ctx.lineWidth = wide;
    ctx.globalAlpha = a;
    let from = -Math.PI / 2;
    for (const b of round(m)) {
      const k = sum[b];
      if (!k) continue;
      const turn = (TAU * k) / all;
      ctx.beginPath();
      ctx.arc(x, y, r + wide / 2, from, from + Math.max(0.02, turn - (r > 9 && turn < TAU ? 0.05 : 0)));
      ctx.strokeStyle = this.markOf(m, b, c);
      ctx.stroke();
      from += turn;
    }
  }
  private orb(m: Drawing, i: number, sums: Int32Array, c: Colours, ke: number, middle: { x: number; y: number } | undefined, map: boolean, zoom: number): void {
    const { ctx } = this;
    const [x, y, a, r, it] = [this.sx[i]!, this.sy[i]!, this.al[i]!, this.sr[i]!, m.things[i]!];
    if (r < 0.8) return;
    // In a map it stays, as the title in the middle; into anything else it goes away in front of it.
    const body = map ? 1 : 1 - ke;
    ctx.globalAlpha = a * body;
    this.ball(x, y, r, c, this.ownSays(m, i) ? this.markOf(m, it.mark, c) : c.tints.get(tintOf(it.tint))!);
    if (it.off && r > 5) this.unsure(x, y, r, c, a * body);
    this.share(m, x, y, r, sums.subarray(i * m.marks.length, (i + 1) * m.marks.length), c, a * (map ? 1 : 1 - soft(130, 240, r)) * body);
    // The edge of all that hangs on it: the ring of its flow, or a plain line. Close round it from far, round everything from near, and
    // the edge of the window when one is in.
    const reach = this.er[i]!;
    const near = Math.max(soft(170, 260, reach), ke);
    const run = this.words_ === undefined || it.flow === this.words_ ? it.run : undefined;
    const p = m.by[i]!;
    const [px, py] = m.inside && p < 0 ? [x, y + 1] : p >= 0 ? [this.sx[p]!, this.sy[p]!] : middle ? [middle.x, middle.y] : [x, y - 1];
    const to = Math.atan2(py - this.ey[i]!, px - this.ex[i]!);
    if (near < 0.02) {
      // That something runs here is seen from far too, as a thin line round it.
      if (run && r > 5) this.flow(x, y, r + clamp(r * 0.32, 3, 8), r + clamp(r * 0.32, 3, 8), run, to, a * (run.agreed ? 1 : 0.6), c, run.agreed ? 0 : 1);
      return;
    }
    const k = soft(110, 260, reach);
    const tight = r + clamp(r * 0.35, 4, 11);
    const small = Math.min(1, zoom);
    const [cx, cy] = [mix(mix(x, this.ex[i]!, k), this.w / 2, ke), mix(mix(y, this.ey[i]!, k), this.h / 2 + 26, ke)];
    const [rx, ry] = [mix(mix(tight, reach, k), (this.w / 2 - 26) * small, ke), mix(mix(tight, reach, k), (this.h / 2 - 56) * small, ke)];
    if (run) return this.flow(cx, cy, rx, ry, run, m.inside && ke === 1 ? this.wayUp : to, a * near * (1 - 0.35 * k * (1 - ke)), c);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = a * near * mix(0.4, 0.75, ke);
    ctx.stroke();
  }
  /** In which direction the one is that one came from. */
  private wayUp = -Math.PI / 2;
  /**
   * A flow as a ring: a dot for each step, what is behind is a whole line and what is ahead a dashed one, with a gate before the last.
   * Who has agreed stands at the gate. It is open to the side of what it hangs on.
   */
  private flow(x: number, y: number, R: number, ry: number, run: NonNullable<Drawing['things'][number]['run']>, to: number, a: number, c: Colours, thin = 0): void {
    const { ctx } = this;
    const n = run.steps.length;
    const open = 0.055 * TAU;
    const wide = thin ? 1.2 : clamp(R * 0.05, 1.6, R > 260 ? 3 : 4.6);
    const angle = (u: number) => to + open + (TAU - 2 * open) * u;
    const spot = (u: number): [number, number] => [x + R * Math.cos(angle(u)), y + ry * Math.sin(angle(u))];
    const arc = (u: number, v: number) => { ctx.beginPath(); ctx.ellipse(x, y, R, ry, 0, angle(u), angle(v)); ctx.stroke(); };
    const now = (run.at + 0.5) / n;
    const small = R < 24 || thin > 0;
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
    if (out.length > most) {
      out = out.slice(0, most);
      const last = out[most - 1]!;
      // Said that there is more. Where there is no room for that, the last whole word makes way.
      out[most - 1] = cutWords(`${last}…`, (z) => this.ctx.measureText(z).width, w) || last;
    }
    this.wrapped.set(key, out);
    return out;
  }
  private blocks = new Map<string, { lines: string[]; w: number }>();
  /** The same, with how wide it is: to measure is what takes the time. */
  private block(text: string, font: string, wide: number, most: number): { lines: string[]; w: number } {
    const key = `${font} ${Math.round(wide / 12)} ${most} ${text}`;
    let out = this.blocks.get(key);
    if (out) return out;
    if (this.blocks.size > 4000) this.blocks.clear();
    const lines = this.wrap(text, font, wide, most);
    this.ctx.font = font;
    this.blocks.set(key, (out = { lines, w: Math.max(...lines.map((l) => this.ctx.measureText(l).width)) }));
    return out;
  }
  /** What stands in an orb that is no piece of the page. */
  private words(text: string, x: number, y: number, r: number, c: Colours, a: number): void {
    if (a < 0.02) return;
    const size = clamp(r * 0.2, 11, 20);
    const font = `700 ${size}px ${c.font}`;
    // A fourth line where the circle is high enough for it: rather the whole name than three lines of it.
    const lines = this.wrap(text, font, Math.max(74, r * 1.55), size * 4.8 <= r * 1.6 ? 4 : 3);
    const { ctx } = this;
    ctx.globalAlpha = a;
    ctx.fillStyle = c.text;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, k) => this.halo(l, x, y + (k - (lines.length - 1) / 2) * size * 1.2, c));
  }
  /** Where the cards of the last picture are. */
  private lies: [number, number, number, number][] = [];
  /** What is looked up by its place (`names`): of each field the first in it, and of each of these the next one and which thing it is. */
  private first_ = new Int32Array(0);
  private next_ = new Int32Array(4096);
  private of_ = new Int32Array(4096);
  /** On which side of a thing its name stood last: it stays there as long as it can. */
  private side = new Map<string, number>();
  /**
   * The names of those one is near enough to. Each looks for a place round its thing: beyond all that hangs on it, or right at it, first on
   * the side away from what it hangs on. None lies on another one, on a card, on another thing or under what lies over the canvas. The
   * great ones choose first: what something hangs on before what hangs on it. Where few are in the window all of them have theirs.
   */
  private names(m: Drawing, middle: { x: number; y: number } | undefined, c: Colours, into: number, ke: number): void {
    const { ctx, sx, sy, sr, ex, ey, er, al } = this;
    this.said.clear();
    // Not under what lies over the canvas, nor under a way out.
    const taken = [...this.covers, ...(this.doors.hidden || this.plane.moving ? [] : this.boxes)].map((q): [number, number, number, number] => [q.x, q.y, q.right, q.bottom]).concat(this.lies, this.lines_.flatMap((l) => (l.box ? [l.box] : [])));
    for (let i = 0; i < m.things.length; i++) { const f = this.faceAt(m, i); if (f) taken.push([f[0] - f[2] / 2, f[1] - f[2] / 2, f[0] + f[2] / 2, f[1] + f[2] / 2]); }
    const [size, line] = [12, 14.5];
    const one = m.middle ? -1 : m.tops[0]!;
    const ring = m.middle ? m.tops : m.kids[one]!;
    // All that is in the window and has some size: a name keeps clear of it.
    const seen: number[] = [];
    for (let i = 0; i < m.things.length; i++) if (al[i]! > 0.3 && sr[i]! > 3.5 && !this.isBox(m, i) && sx[i]! + sr[i]! > 0 && sx[i]! - sr[i]! < this.w && sy[i]! + sr[i]! > 0 && sy[i]! - sr[i]! < this.h) seen.push(i);
    // The boxes of the tree are drawn by themselves: those near to a name keep it off.
    if (this.boxed && seen.length) {
      const from = Math.min(...seen.map((i) => sx[i]!)) - 190;
      for (let i = 0; i < m.things.length; i++) if (this.isBox(m, i)) { const [w, h] = this.boxOf(m, i); if (sx[i]! + w / 2 > from && sx[i]! - w / 2 < this.w && sy[i]! + h / 2 > 0 && sy[i]! - h / 2 < this.h) taken.push([sx[i]! - w / 2, sy[i]! - h / 2, sx[i]! + w / 2, sy[i]! + h / 2]); }
    }
    const few = seen.length <= ALL;
    const big = seen.length > ALL && seen.filter((i) => sr[i]! > 11).length <= 40;
    const first = (i: number): boolean => m.by[i]! < 0 || m.by[i] === one;
    /** How much of it is to be seen. */
    const shows = (i: number): number => {
      const p = m.by[i]!;
      if (first(i)) return ring.length <= 20 || m.below[i] ? (ring.length > 24 ? soft(22, 34, er[i]!) : 1) : 0;
      if (few) return m.slip?.[i] ? soft(5, 7, sr[i]!) : soft(3.5, 5, sr[i]!);
      return Math.max(big ? soft(11, 15, sr[i]!) : 0, p === into && ke > 0.6 ? 1 : m.below[i] || sr[i]! > 4 ? soft(190, 270, p >= 0 ? er[p]! : this.h) * (m.below[i] || ring.length <= 20 && first(i) ? 1 : 0) : 0);
    };
    const list = seen.filter((i) => i !== one && i !== into && sr[i]! < (m.below[i] ? ORB : Infinity) && (m.below[i] || this.plane.moving || !this.cardly(m, i)) && sy[i]! > 40).map((i) => ({ i, a: shows(i) })).filter((x) => x.a > 0.05)
      .sort((p, q) => Number(first(q.i)) - Number(first(p.i)) || Number(m.below[q.i]! > 0) - Number(m.below[p.i]! > 0) || Number(m.slip?.[p.i] ?? 0) - Number(m.slip?.[q.i] ?? 0) || sr[q.i]! - sr[p.i]! || p.i - q.i).slice(0, 90);
    const on = (b: number[], over: number[][]): boolean => over.some((q) => b[0]! < q[2]! && b[2]! > q[0]! && b[1]! < q[3]! && b[3]! > q[1]!);
    /** On another thing than its own, or on the sign that stands over each. */
    const near = (j: number, i: number, b: number[]): boolean => { if (sr[j]! >= 5 && b[0]! < sx[j]! + 6 && b[2]! > sx[j]! - 6 && b[1]! < sy[j]! - sr[j]! - 2 && b[3]! > sy[j]! - sr[j]! - 14) return true; if (j === i) return false; const [dx, dy] = [Math.max(b[0]! - sx[j]!, 0, sx[j]! - b[2]!), Math.max(b[1]! - sy[j]!, 0, sy[j]! - b[3]!)]; return dx * dx + dy * dy < (sr[j]! + 1.5) ** 2; };
    // Looked up by where they are: among thousands not each is asked for each name. The same room is used for every picture.
    const [across, down] = [Math.ceil(this.w / CELL) + 1, Math.ceil(this.h / CELL) + 1];
    const cell = (v: number, most: number): number => clamp(Math.floor(v / CELL), 0, most - 1);
    if (this.first_.length < across * down) this.first_ = new Int32Array(across * down);
    this.first_.fill(-1);
    let used = 0;
    if (list.length) for (const j of seen) for (let u = cell(sx[j]! - sr[j]! - 6, across); u <= cell(sx[j]! + sr[j]! + 6, across); u++) for (let v = cell(sy[j]! - sr[j]! - 14, down); v <= cell(sy[j]! + sr[j]! + 2, down); v++) {
      if (used >= this.next_.length) { const [n, of] = [new Int32Array(used * 2), new Int32Array(used * 2)]; n.set(this.next_); of.set(this.of_); (this.next_ = n), (this.of_ = of); }
      (this.of_[used] = j), (this.next_[used] = this.first_[u * down + v]!), (this.first_[u * down + v] = used++);
    }
    const hits = (b: number[], i: number): boolean => {
      for (let u = cell(b[0]!, across); u <= cell(b[2]!, across); u++) for (let v = cell(b[1]!, down); v <= cell(b[3]!, down); v++) for (let k = this.first_[u * down + v]!; k >= 0; k = this.next_[k]!) if (near(this.of_[k]!, i, b)) return true;
      return false;
    };
    const off = (b: number[], j: number): number => Math.hypot(Math.max(b[0]! - sx[j]!, 0, sx[j]! - b[2]!), Math.max(b[1]! - sy[j]!, 0, sy[j]! - b[3]!)) - sr[j]!;
    /** Another point is nearer to it than its own: it would be read as that one's. */
    const others = (b: number[], i: number): boolean => {
      const own = off(b, i);
      for (let u = cell(b[0]! - own, across); u <= cell(b[2]! + own, across); u++) for (let v = cell(b[1]! - own, down); v <= cell(b[3]! + own, down); v++) for (let k = this.first_[u * down + v]!; k >= 0; k = this.next_[k]!) { const j = this.of_[k]!; if (j !== i && off(b, j) < own) return true; }
      return false;
    };
    const phone = this.w < 700;
    // What one is in, or what all hangs on, has its name in it: also where it is too small to be a piece of the page.
    if (one >= 0 && !this.isBox(m, one) && !this.cards.has(one) && into !== one && ke < 0.1 && sr[one]! > 14) this.words(m.things[one]!.name, sx[one]!, sy[one]!, sr[one]!, c, al[one]!), this.said.set(m.things[one]!.id, [sx[one]! - 37, sy[one]! - 20, sx[one]! + 37, sy[one]! + 20]);
    for (const { i, a } of list) {
      const p = m.by[i]!;
      const [ox, oy] = p >= 0 ? [sx[p]!, sy[p]!] : middle ? [middle.x, middle.y] : one >= 0 ? [sx[one]!, sy[one]!] : [this.w / 2, this.h / 2];
      const d = Math.hypot(sx[i]! - ox, sy[i]! - oy) || 1;
      const [dx, dy] = [(sx[i]! - ox) / d, (sy[i]! - oy) / d];
      const main = first(i);
      const font = `${main ? 700 : 600} ${main ? 13 : size}px ${c.font}`;
      const g = Math.max(3, sr[i]!) + 7;
      /** A point, and to which side of it the name stands. */
      const sides: [number, number, number, number][] = ([[1, 0], [-1, 0], [0, 1], [0, -1], [0.74, 0.74], [-0.74, 0.74], [0.74, -0.74], [-0.74, -0.74]] as [number, number][]).sort((u, v) => v[0] * dx + v[1] * dy - u[0] * dx - u[1] * dy).map(([u, v]) => [sx[i]! + u * g, sy[i]! + v * (v < 0 ? g + 9 : g), u, v]);
      // Beyond all that hangs on it, as long as that is not somewhere else.
      const beyond = m.below[i] && er[i]! < 210 && i !== m.heap ? ([[dx, dy], [dx > 0 ? 1 : -1, 0], [0, dy > 0 ? 1 : -1]] as [number, number][]).map(([u, v]): [number, number, number, number] => [ex[i]! + u * (er[i]! + 5), ey[i]! + v * (er[i]! + 5), u, v]) : [];
      // A little farther off when there is no room right at it.
      const off = few ? sides.map(([x, y, u, v]): [number, number, number, number] => [x + u * 13, y + v * 13, u, v]) : [];
      const spots = [...(m.below[i] && er[i]! < 90 ? [...beyond, ...sides] : [...sides, ...beyond]), ...off];
      const wides = phone ? [118, 84, 66] : main ? [150, 104] : [138, 96];
      // No word is cut as long as there is a place for whole ones.
      const each = wides.length * spots.length;
      const had = this.side.get(m.things[i]!.id) ?? -1;
      let put: { box: [number, number, number, number]; x: number; y: number; align: CanvasTextAlign; lines: string[]; no: number } | undefined;
      // Where another point is nearer than its own it would be read as that one's: taken only when there is no other place.
      let else_: typeof put;
      // The one it had is tried first, and then all of them in their order.
      for (let t = had >= 0 && had < each * (phone ? 2 : 1) ? -1 : 0; t < each * (phone ? 2 : 1); t++) {
        const no = t < 0 ? had : t;
        const cut = no >= each;
        const most = wides[Math.floor((no % each) / spots.length)]!;
        const [x, y, u, v] = spots[(no % each) % spots.length]!;
        const align: CanvasTextAlign = Math.abs(u) < 0.35 ? 'center' : u > 0 ? 'left' : 'right';
        // SEAM(map-m4): on a phone a name stops at the edge.
        let wide = most;
        if (phone) { wide = Math.min(wide, roomFor({ x, align, screen: this.w, y0: y, y1: y, taken: [] })); if (wide < 44) continue; }
        let { lines, w } = this.block(m.things[i]!.name, font, wide, phone ? 5 : 4);
        if (phone && !cut && (w > wide || lines.at(-1)!.endsWith('…'))) continue;
        if (phone && w > wide) { ctx.font = font; lines = lines.flatMap((l) => { const t = cutWords(l, (z) => ctx.measureText(z).width, wide); return t ? [t] : []; }); if (!lines.length) continue; w = Math.max(...lines.map((l) => ctx.measureText(l).width)); }
        const high = lines.length * line;
        const [x0, y0] = [align === 'center' ? x - w / 2 : align === 'left' ? x : x - w, Math.abs(v) < 0.5 ? y - high / 2 : v > 0 ? y : y - high];
        const box: [number, number, number, number] = [x0 - 3, y0 - 2, x0 + w + 3, y0 + high + 2];
        // One that is in the window has its name in there too.
        if (sx[i]! > 0 && sx[i]! < this.w && (box[0] < 2 || box[2] > this.w - 2) || sy[i]! < this.h && box[3] > this.h - 2) continue;
        if (on(box, taken) || hits(box, i)) continue;
        const here = { box, x, y: y0, align, lines, no };
        // On a phone there is no room to choose: a name moved elsewhere takes the only place of another.
        if (!this.boxed && !phone && others(box, i)) { else_ ??= here; continue; }
        put = here;
        break;
      }
      put ??= else_;
      if (!put) { this.side.delete(m.things[i]!.id); continue; }
      this.side.set(m.things[i]!.id, put.no);
      taken.push(put.box);
      this.said.set(m.things[i]!.id, put.box);
      ctx.globalAlpha = al[i]! * a;
      ctx.font = font;
      ctx.fillStyle = main ? c.text : c.dim;
      ctx.textAlign = put.align;
      ctx.textBaseline = 'top';
      put.lines.forEach((l, k) => this.halo(l, put!.x, put!.y + k * line, c));
    }
    if (this.side.size > 4000) this.side.clear();
    // For those who put something else on the map: the ways out and the cards they know themselves.
    this.named = [...this.said.values()];
  }

  // ---- what the colours say ----

  /** In the words every flow shares, or in those of one: of all that hangs below where one is. */
  private legend(m: Drawing, on: boolean): void {
    // Of a place with nothing in it there is nothing to say yet.
    // Nor beside a view that is open: it is of the map.
    if (!on || !m.things.length || this.places.whole(this.plane.current)) return this.column.hide();
    this.column.el.hidden = this.key_.hidden = false;
    const B = m.marks.length;
    const flows = m.flows.map((_, f) => m.things.reduce((n, x) => n + (x.flow === f ? 1 : 0), 0));
    const some = m.flows.map((_, f) => f).filter((f) => flows[f]);
    const now = JSON.stringify([m.name, m.guess, Boolean(m.hung), m.things.length, this.words_, m.flows.map((f) => f.name), m.tops.map((i) => Array.from(m.sums.subarray(i * B, (i + 1) * B))), m.loose, m.missing, m.things.reduce((k, x) => k + (x.off ? 1 : 0), 0), this.world.byHand(this.plane.current), this.world.places(this.plane.current)]);
    if (now === this.legendOf) return;
    this.legendOf = now;
    // Where all are in one flow there is nothing to share: its own words say more.
    if (some.length === 1 && this.words_ === undefined && flows[some[0]!] === m.things.length) { this.words_ = some[0]; this.saying = { name: m.flows[some[0]!]!.name, at: some[0]! }; this.soon(); }
    const row = (colour: string, word: string, n: number, fits: (i: number, m: Drawing) => boolean) => {
      const e = el('div', 'row');
      const dot = el('i');
      dot.style.background = colour;
      e.append(dot, el('span', '', word), el('b', '', n.toLocaleString('en-GB')));
      e.title = `${word}: ${n}`;
      e.onpointerenter = () => { this.lit = fits; this.soon(); };
      e.onpointerleave = () => { this.lit = undefined; this.soon(); };
      return e;
    };
    const press = (text: string, run: () => void) => { const b = el('button', '', text); b.type = 'button'; b.onclick = () => { this.lit = undefined; run(); this.soon(); }; return b; };
    // One that takes it from what is below it is not counted a second time.
    const own = (i: number, d: Drawing): boolean => !d.worked[i];
    const count = (fits: (x: Drawing['things'][number]) => boolean) => m.things.reduce((n, x, i) => n + (own(i, m) && fits(x) ? 1 : 0), 0);
    const f = this.words_;
    const rows: HTMLElement[] = [];
    const colour = (b: number) => (b === WAY ? 'linear-gradient(90deg, var(--map-way), var(--map-way-far))' : `var(--map-${['not', 'way', 'yes', 'held', 'done', 'none'][b]})`);
    if (f === undefined) {
      const plain = m.things.every((x) => x.mark === NONE || x.mark < 0);
      const field = m.things.some((x) => x.mark >= B0);
      rows.push(el('h4', '', plain ? 'What is here' : 'How it stands'));
      // Where nothing goes through a flow the colour is that of the kind.
      if (plain) for (const kind of new Set(m.things.map((x) => x.kind).filter(Boolean))) { const of = m.things.filter((x) => x.kind === kind); const e = row('var(--h)', kind, of.length, (i, d) => d.things[i]!.kind === kind); e.dataset.tint = tintOf(of[0]!.tint); rows.push(e); }
      else for (const b of field && !some.length ? round(m).filter((b) => b !== NONE).concat(NONE) : m.marks.keys()) {
        const n = count((x) => x.mark === b);
        const sign = m.marks[b]!.sign;
        if (n) rows.push(row(b < B0 ? colour(b) : cssOf(m.marks[b], b), b === NONE && field && !some.length ? 'other things' : m.marks[b]!.word, n, (i, d) => own(i, d) && d.things[i]!.mark === b)), sign && (rows.at(-1)!.querySelector('i')!.dataset.sign = sign);
      }
      if (some.length) { const own = el('div', 'own'); own.append(el('span', '', 'In its own words'), ...some.map((k) => press(words(m.flows[k]!.name), () => { this.saying = { name: m.flows[k]!.name, at: k }; }))); rows.push(own); }
    } else {
      const { name, way } = m.flows[f]!;
      rows.push(el('h4', '', words(name)));
      for (const s of way.states) {
        const v = way.value.get(s)!;
        const band = v === 1 ? DONE : v === 0 ? NOT : way.left.has(s) ? WAY : HELD;
        rows.push(row(band === WAY ? `color-mix(in oklab, var(--map-way-far) ${Math.round(Math.round(v * 4) * 25)}%, var(--map-way))` : colour(band), s, count((x) => x.flow === f && x.state === s && x.band !== YES), (i, d) => own(i, d) && d.things[i]!.flow === f && d.things[i]!.state === s && d.things[i]!.band !== YES));
      }
      const yes = count((x) => x.flow === f && x.band === YES);
      if (yes) rows.push(row(colour(YES), BANDS[YES], yes, (i, d) => d.things[i]!.flow === f && d.things[i]!.band === YES));
      const rest = count((x) => x.flow !== f);
      if (rest) rows.push(row(colour(NONE), 'another flow, or none', rest, (i, d) => d.things[i]!.flow !== f));
      if (some.length > 1 || rest) { const own = el('div', 'own'); own.append(press(some.length > 1 ? `All ${some.length} flows` : 'The words all flows share', () => { this.saying = undefined; this.legendOf = ' '; })); rows.push(own); }
    }
    const above = m.things.filter((x, i) => m.worked[i] && (f === undefined || x.flow === f)).length;
    if (above) rows.push(el('p', '', `${above} more take${above === 1 ? 's' : ''} it from what is below`));
    if (m.guess) rows.push(el('p', '', m.hung ? `What nobody put below another stands by: ${m.guess}.` : `Nothing here says what belongs to what. It stands by: ${m.guess}.`));
    if (m.loose) rows.push(el('p', '', `${m.loose} hang on nothing here`));
    for (const why of m.missing) rows.push(el('p', 'left-out', why));
    const stray = this.world.strays?.(split(this.plane.current).source);
    if (stray) { const box = el('div', 'own'); const b = press(stray.ids.length === 1 ? `Make it ${stray.sign ? 'a ' : ''}${stray.to}` : `Make all ${stray.ids.length} ${stray.sign ? `a ${stray.to}` : stray.to}`, () => stray.send()); b.dataset.say = 'strays'; box.append(el('span', '', stray.ids.length === 1 ? `1 is ${stray.from}, and nothing is below it.` : `${stray.ids.length} are ${stray.from}, and nothing is below them.`), b); rows.push(box); }
    const n = this.world.byHand(this.plane.current);
    if (n && this.world.places(this.plane.current)) {
      const b = press('Tidy up', () => { this.world.letBack(this.plane.current); });
      b.append(el('small', '', ` ${n} put by hand`));
      b.className = 'tidy';
      b.title = `${n} ${n === 1 ? 'thing was' : 'things were'} put somewhere by hand. Press to let ${n === 1 ? 'it' : 'them all'} go back to where the map has ${n === 1 ? 'it' : 'them'}`;
      const place = el('div', 'own place'); // SEAM(map-m2)
      place.append(b);
      rows.push(place);
    }
    // The one that was pressed by a key is made anew: the keys stay on it, or on the one that leads back.
    const had = this.key_.contains(document.activeElement) ? document.activeElement!.textContent : undefined;
    this.key_.replaceChildren(...rows);
    if (had !== undefined) { const all = [...this.key_.querySelectorAll('button')]; (all.find((b) => b.textContent === had) ?? all.at(-1))?.focus({ preventScroll: true }); }
    this.column.look(rows[0]!.textContent!, [...this.key_.querySelectorAll<HTMLElement>('.row > i')].map((i) => i.style.background), m.missing.join(' '));
  }

  // ---- the ways out of a thing one is in ----

  private ways(m: Drawing, title: number, on: boolean, c: Colours): void {
    // Over a view that is open they would be in the way of who reads or writes there.
    this.doors.hidden = !on || title < 0 || this.places.whole(this.plane.current);
    if (this.doors.hidden) return;
    const up = this.plane.currentPath.at(-2)!;
    const doors = m.inside!.doors;
    const place = (a: number): [number, number] => [this.w / 2 + (this.w / 2 - 26) * Math.cos(a), this.h / 2 + 26 + (this.h / 2 - 56) * Math.sin(a)];
    const now = JSON.stringify([this.plane.current, this.w, this.h, this.covers.map((q) => Math.round(q.x + q.width)), doors.length]);
    if (now !== this.doorsOf) {
      this.doorsOf = now;
      // The way up first: where what it hangs on is, seen from the whole. The others keep clear of it, and of each other.
      const want: { angle: number; door?: Door }[] = [{ angle: this.world.towards(this.plane.current) ?? -Math.PI / 2 }, ...doors.slice(0, DOORS).map((door) => ({ angle: door.angle, door }))];
      const set: { angle: number; door?: Door; box: DOMRect; e: HTMLElement }[] = [];
      this.doors.replaceChildren();
      for (const { angle, door } of want) {
        const e = el('button', door ? 'way' : 'way up');
        e.type = 'button';
        const text = door ? (door.from ? `${door.name} · ${door.word}` : `${door.word} · ${door.name}`) : `out to ${this.world.label(up).name}`;
        e.append(el('span', '', text));
        e.title = text;
        e.onclick = () => (door ? void this.leave(door.id) : void this.plane.out());
        this.doors.append(e);
        const [w, h] = [e.offsetWidth, e.offsetHeight];
        let found: { angle: number; box: DOMRect } | undefined;
        // Clear of every orb too, where there is such a place.
        const orbs = Array.from(m.below.keys()).filter((i) => m.below[i]! > 0 || this.sr[i]! > 9);
        for (let k = 0; k < 160 && !found; k++) {
          const a = angle + (k % 2 ? 1 : -1) * Math.ceil((k % 80) / 2) * 0.08;
          const [x, y] = place(a);
          const box = new DOMRect(clamp(x - Math.cos(a) * (w / 2 + 14) - w / 2, 10, this.w - w - 10), clamp(y - Math.sin(a) * (h / 2 + 10) - h / 2, 70, this.h - h - 12), w, h);
          const hits = (q: DOMRect, g: number) => box.x < q.right + g && box.right > q.x - g && box.y < q.bottom + g && box.bottom > q.y - g;
          if (!this.covers.some((q) => hits(q, 6)) && !set.some((s) => hits(s.box, 6)) && (k >= 80 || !orbs.some((i) => hits(new DOMRect(this.sx[i]! - this.sr[i]!, this.sy[i]! - this.sr[i]!, this.sr[i]! * 2, this.sr[i]! * 2), 4)))) found = { angle: a, box };
        }
        if (!found) { e.remove(); continue; }
        e.style.transform = `translate(${found.box.x}px, ${found.box.y}px)`;
        set.push({ ...found, door, e });
      }
      this.wayUp = set.find((s) => !s.door)?.angle ?? -Math.PI / 2;
      this.boxes = set.map((s) => s.box);
      this.leading = set.map(({ angle, door }) => ({ angle, by: door?.by ?? [], up: !door }));
      const more = doors.length - set.filter((s) => s.door).length;
      if (more > 0) { const e = el('p', 'more', `and ${more} more way${more > 1 ? 's' : ''} out: choose a thing to see where it leads`); this.doors.append(e); }
      this.soon();
    }
    const { ctx } = this;
    for (const { angle, by, up } of this.leading) {
      const [x, y] = place(angle);
      ctx.strokeStyle = up ? c.line : c.flow;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.4;
      for (const i of by.slice(0, 12)) if (this.al[i]! > 0.3) { ctx.beginPath(); ctx.moveTo(this.sx[i]!, this.sy[i]!); ctx.quadraticCurveTo((this.sx[i]! + x) / 2 + (this.w / 2 - x) * 0.08, (this.sy[i]! + y) / 2 + (this.h / 2 - y) * 0.08, x, y); ctx.stroke(); }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, TAU);
      ctx.fillStyle = c.ground;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  private boxes: DOMRect[] = [];
  private leading: { angle: number; by: number[]; up: boolean }[] = [];
  /** Out of here, and to a thing that is somewhere else on the whole map. */
  private async leave(id: string): Promise<void> {
    const of = this.level?.map.inside?.of;
    const path = this.plane.currentPath;
    if (!of) return;
    await this.plane.go(path.slice(0, path.indexOf(of) + 1));
    this.leaves();
    this.choose(id);
    this.show(id);
  }

  // ---- those one is near to ----

  private clear(): void {
    for (const e of this.cards.values()) e.remove();
    this.cards.clear();
    this.column.hide();
    this.near.hidden = this.tip.hidden = this.doors.hidden = this.strip.el.hidden = this.faces.hidden = true;
    this.tilt.hide(); // SEAM(map-m1)
  }
  /** Where a card can stand so that nothing lies over it: beside what does, when that is near. */
  private clearOf(x: number, y: number, w: number, h: number): [number, number] | undefined {
    for (let k = 0; k < 3; k++) {
      const q = this.covers.find((q) => x - w / 2 < q.right + 6 && x + w / 2 > q.x - 6 && y - h / 2 < q.bottom + 6 && y + h / 2 > q.y - 6);
      if (!q) return [x, y];
      const ways: [number, number][] = [[q.right + 8 + w / 2 - x, 0], [q.x - 8 - w / 2 - x, 0], [0, q.bottom + 8 + h / 2 - y], [0, q.y - 8 - h / 2 - y]];
      const [dx, dy] = ways.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))[0]!;
      if (Math.abs(dx) > w * 0.8 || Math.abs(dy) > h * 0.9) return undefined;
      (x += dx), (y += dy);
    }
    return undefined;
  }
  /** Right round the one in the middle there is more room: but not for a slip. */
  private isOwn = (m: Drawing, i: number): boolean => m.roomy && !m.slip?.[i] && m.by[i] === (m.middle ? -1 : m.tops[0]);
  /** How much of a card a point is by now. At rest it is one or the other. */
  private cardly(m: Drawing, i: number): number {
    // Right round the one that one is in there is more room sideways.
    if (this.isBox(m, i)) return 1;
    const own = this.isOwn(m, i);
    const v = soft(CARD * 0.86, CARD * 1.1, this.sr[i]! * ROOM * (own ? 1.7 : 1));
    return this.plane.moving ? v : Math.round(v);
  }
  private pieces(m: Drawing, title: number, chosen: number | undefined, on: boolean): void {
    this.near.hidden = !on;
    if (!on) this.lies = [], this.cardAt.clear();
    if (!on) { for (const e of this.cards.values()) e.remove(); return this.cards.clear(); }
    this.near.setAttribute('aria-label', `A map of ${m.things.length} thing${m.things.length === 1 ? '' : 's'}${m.inside ? ` in ${m.name}` : ''}. The arrow keys go from one to the next, Enter goes in, Escape goes out. The outline (O) has all of them as a tree.`);
    const { sx, sy, sr } = this;
    const list: { i: number; far: number; x: number; y: number; w: number; h: number }[] = [];
    const [cx, cy] = [this.w / 2, this.h / 2];
    for (let i = 0; i < m.things.length; i++) {
      if (this.isBox(m, i)) {
        // In the tree each is a card, so big as its box is.
        const [w, h] = this.boxOf(m, i);
        if (w < BOX.w * 0.72 || sx[i]! + w / 2 < 0 || sx[i]! - w / 2 > this.w || sy[i]! + h / 2 < 50 || sy[i]! - h / 2 > this.h) continue;
        list.push({ i, far: Math.hypot(sx[i]! - cx, sy[i]! - cy), x: sx[i]!, y: sy[i]!, w, h });
        continue;
      }
      const orb = m.below[i]! > 0;
      const r = sr[i]!;
      const slot = r * ROOM;
      if (orb ? r < ORB && i !== title : this.cardly(m, i) === 0) continue;
      if (orb && r > this.h) continue;
      // Right round the one that one is in they stand farther apart sideways: there a card is wider.
      const own = this.isOwn(m, i);
      const w = i === title ? clamp(r * 1.9, 180, 380) : orb ? Math.min(r * 1.5, 330) : clamp(slot * (own ? 1.55 : 0.92), 84, 290);
      const h = i === title ? clamp(r * 1.6, 96, 260) : orb ? Math.min(r * 1.4, 260) : clamp(slot * (own ? 0.95 : 0.58), 52, 160);
      let [x, y] = [sx[i]!, sy[i]!];
      if (x + w / 2 < 0 || x - w / 2 > this.w || y + h / 2 < 50 || y - h / 2 > this.h) continue;
      if (!orb && !this.plane.moving) { const to = this.clearOf(x, y, w, h); if (!to) continue; [x, y] = to; }
      list.push({ i, far: i === title ? -1 : Math.hypot(x - cx, y - cy), x, y, w, h });
    }
    list.sort((p, q) => p.far - q.far || p.i - q.i);
    const keep = new Set<number>();
    this.lies = [];
    this.cardAt.clear();
    for (const { i, x, y, w, h } of list.slice(0, this.boxed ? NEAR * 2 : NEAR)) {
      this.lies.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]);
      this.cardAt.set(i, [x, y, w, h]);
      keep.add(i);
      if (m.below[i]) this.corners.delete(i);
      else this.corners.set(i, { x: x + w / 2 - 8, y: y - h / 2 + 2 });
      let e = this.cards.get(i);
      if (!e || e.dataset.of !== this.saidAt(m, i)) { e?.remove(); e = this.make(m, i); this.cards.set(i, e); this.near.append(e); }
      const size = `${Math.round(w)}x${Math.round(h)}`;
      if (e.dataset.size !== size) {
        // As many lines as there is room for: the last one says that there is more, and none is cut in the middle.
        const orb = m.below[i]! > 0;
        const small = h < (orb ? 112 : 96);
        const lines = Math.max(1, Math.floor((h - (small ? 12 : orb ? 62 : 58)) / (small ? 14 : orb ? 17 : 15.9)));
        e.dataset.size = size;
        e.style.width = `${Math.round(w)}px`;
        e.style.height = `${Math.round(h)}px`;
        const box = this.isBox(m, i);
        // Its letters grow with it: what fits into the box fits from near and from far.
        const k = box ? w / BOX.w : 1;
        e.toggleAttribute('data-box', box);
        e.style.setProperty('--k', box ? k.toFixed(3) : '1');
        e.style.setProperty('--lines', String(box ? Math.max(1, Math.floor((h - 6 * k) / (14 * k))) : lines));
        e.toggleAttribute('data-small', small);
        e.toggleAttribute('data-title', i === title);
        e.toggleAttribute('data-narrow', orb && w < 170);
        const base = box ? 12 * k : orb && i === title ? 19 : small ? 11.5 : orb ? 14 : 13;
        this.fit(e, m.things[i]!.name, base, w - (box ? (e.querySelector('.lamp') ? 36 : 17) * k : orb ? 14 : small ? 20 : 25), orb && !box);
      }
      e.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px)`;
      const a = this.al[i]! * (m.below[i] ? 1 : this.cardly(m, i));
      e.style.opacity = a > 0.99 ? '' : a.toFixed(2);
      e.toggleAttribute('data-chosen', i === chosen);
      e.toggleAttribute('data-held', this.loose.has(i));
      e.toggleAttribute('data-over', this.loose.has(i) && this.helds.some((h) => h.onto && m.at.get(h.id) === i));
    }
    for (const [i, e] of this.cards) if (!keep.has(i)) e.remove(), this.cards.delete(i);
  }
  /** How wide the longest word of a name is, for each pixel of its letters. Measured once: a card is made to fit again with every picture while one goes nearer. */
  private wides = new Map<string, number>();
  private widest(name: string): number {
    let w = this.wides.get(name);
    if (w !== undefined) return w;
    if (this.wides.size > 4000) this.wides.clear();
    this.ctx.font = `700 100px ${this.colours?.font ?? 'sans-serif'}`;
    this.wides.set(name, (w = (Math.max(0, ...name.split(/[\s-]+/).map((x) => this.ctx.measureText(x).width)) * 1.04) / 100));
    return w;
  }
  /**
   * The name on a card or in a circle: where its longest word is wider than there is room, its letters are smaller. A circle has no
   * edge that cuts: there the name is wider than the circle before its letters are too small to read.
   */
  private fit(e: HTMLElement, name: string, base: number, room: number, orb: boolean): void {
    const b = e.querySelector('b');
    if (!b) return;
    const widest = this.widest(name) * base;
    const size = Math.max(orb ? Math.min(base, SMALL) : SMALLEST, Math.min(base, (base * room) / (widest || 1)));
    const needs = (widest * size) / base;
    // What is wider still is no word to read: an address is one, and it is cut.
    const whole = needs <= (orb ? Math.max(room, WIDEST) : room + 0.5);
    b.style.fontSize = whole && size < base ? `${size.toFixed(1)}px` : '';
    b.style.overflowWrap = whole ? 'normal' : '';
    b.style.minWidth = whole && orb && needs > room ? `${Math.ceil(needs)}px` : '';
    e.toggleAttribute('data-wide', Boolean(b.style.minWidth));
  }
  /** What a card was made of: with something else in it it is made anew. */
  private saidAt = (m: Drawing, i: number): string => { if (this.told_.map !== m || this.told_.boxed !== this.boxed) this.told_ = { map: m, boxed: this.boxed, of: new Map() }; let it = this.told_.of.get(i); if (it === undefined) this.told_.of.set(i, (it = this.makes(m, i))); return it; };
  private told_: { map?: Drawing; boxed: boolean; of: Map<number, string> } = { boxed: false, of: new Map() };
  private makes = (m: Drawing, i: number): string => { const it = m.things[i]!; const B = m.marks.length; return JSON.stringify([this.isBox(m, i), it.id, it.name, it.mark, it.state, it.stage?.state, it.off?.say, m.worked[i], m.below[i], m.worked[i] ? Array.from(m.sums.subarray(i * B, (i + 1) * B)) : 0]); };
  private make(m: Drawing, i: number): HTMLElement {
    const it = m.things[i]!;
    const label = this.world.label(it.id);
    const e = el('button', m.below[i] ? 'map-orb' : 'map-card');
    e.type = 'button';
    // The arrows go through them: one stop for the whole map is enough.
    e.tabIndex = -1;
    e.dataset.id = it.id;
    e.dataset.of = this.saidAt(m, i);
    e.dataset.tint = tintOf(it.tint);
    e.dataset.band = String(it.band);
    if (m.marks[it.mark]?.sign && !m.below[i]) e.dataset.sign = m.marks[it.mark]!.sign;
    if (it.off) e.dataset.off = '';
    if (it.mark >= B0 && (!m.worked[i] || this.ownSays(m, i))) (e.dataset.mark = String(it.mark)), e.style.setProperty('--mark', cssOf(m.marks[it.mark], it.mark));
    const kind = el('span', 'k');
    kind.append(icon(label.icon), el('em', '', label.word ?? ''));
    const foot = el('span', 'm');
    if (label.state) foot.append(el('span', 'st', label.state));
    if (m.below[i]) foot.append(el('span', 'in', `${m.below[i]} inside`));
    else if (label.by) {
      const by = el('span', 'in', label.by.name);
      if (label.by.ofName) by.append(botMark(label.by.ofName));
      foot.append(by);
    }
    if (this.isBox(m, i)) {
      const st = m.worked[i] && !this.settled(m, i) ? this.world.standing(it.id) : undefined;
      e.append(...(st ? [lamp(st)] : []), el('b', '', it.name));
      e.className = `map-card box${st ? ' worked' : ''}`;
      e.setAttribute('aria-label', [label.word, it.name, label.state, m.below[i] ? `${m.below[i]} inside` : ''].filter(Boolean).join(', '));
      return e;
    }
    e.append(kind, el('b', '', it.name), ...(label.body && m.below[i] ? [el('span', 'body', label.body)] : []), foot);
    e.setAttribute('aria-label', [label.word, it.name, label.state, m.below[i] ? `${m.below[i]} inside` : ''].filter(Boolean).join(', '));
    return e;
  }

  /** Where words and cards stand on the picture that was drawn last, for what may lie on none of them. */
  private words_on(m: Drawing, n: number): [number, number, number, number][] {
    const host = this.host.getBoundingClientRect();
    const out = [...this.named];
    for (const e of this.near.hidden ? [] : this.cards.values()) { const q = e.getBoundingClientRect(); out.push([q.x - host.x, q.y - host.y, q.right - host.x, q.bottom - host.y]); }
    for (let i = 0; i < n; i++) if (this.isBox(m, i)) { const [w, h] = this.boxOf(m, i); out.push([this.sx[i]! - w / 2, this.sy[i]! - h / 2, this.sx[i]! + w / 2, this.sy[i]! + h / 2]); }
    return out;
  }

  /** The other things that are seen on the picture, as far as they are small. */
  private points(m: Drawing, but: number): [number, number, number, number][] {
    const out: [number, number, number, number][] = [];
    for (let i = 0; i < m.things.length && out.length < 300; i++) { const r = this.sr[i]!; if (i !== but && this.al[i]! > 0.3 && r > 3.5 && r < 90 && this.sx[i]! + r > 0 && this.sx[i]! - r < this.w) out.push([this.sx[i]! - r, this.sy[i]! - r, this.sx[i]! + r, this.sy[i]! + r]); }
    return out;
  }

  /** Where the face stands of one that somebody takes: at the lower right of its circle or box, and how big. */
  private faceAt(m: Drawing, i: number): [x: number, y: number, size: number] | undefined {
    if (!m.things[i]!.who || this.al[i]! < 0.3) return undefined;
    const [x, y, r] = [this.sx[i]!, this.sy[i]!, this.sr[i]!];
    if (this.isBox(m, i)) {
      const [w, h] = this.boxOf(m, i);
      return w < 24 ? undefined : [x + w / 2 - 3, y + h / 2 - 3, clamp(w * 0.11, 12, 24)];
    }
    // Near by it is a card, and no circle: in its corner, where no word stands. A small card keeps them outside of it.
    const card = m.below[i] ? undefined : this.cardAt.get(i);
    if (card) {
      const [cx, cy, w, h] = card;
      const size = clamp(h * 0.22, 14, 24);
      return h < 80 ? [cx + w / 2 - 2, cy - h / 2 + 2, size] : [cx + w / 2 - size / 2 - 6, cy - h / 2 + size / 2 + 6, size];
    }
    // Far off it is a dot of the person's colour; much nearer than the window it is nowhere.
    if (r < 3.5 || r > this.h) return undefined;
    return [x + r * 0.72, y + r * 0.72, clamp(r * 0.9, 9, 24)];
  }
  private whoTakes(m: Drawing, title: number): void {
    const keep = new Set<string>();
    for (let i = 0; i < m.things.length && keep.size < 300; i++) {
      const at = i === title ? undefined : this.faceAt(m, i);
      if (!at) continue;
      const [x, y, size] = at;
      if (x < 0 || x > this.w || y < this.head || y > this.h) continue;
      const { id, who } = m.things[i]!;
      const now = JSON.stringify(who);
      let e = this.taken.get(id);
      if (!e || e.dataset.who !== now) {
        e?.remove();
        e = faceOf(who!);
        e.dataset.of = id;
        e.dataset.who = now;
        this.taken.set(id, e);
        this.faces.append(e);
      }
      keep.add(id);
      e.style.width = e.style.height = `${size.toFixed(1)}px`;
      // Where a letter would be too small to read there is none: the colour says who.
      e.style.fontSize = `${Math.max(11.5, size * 0.55).toFixed(1)}px`;
      e.toggleAttribute('data-dot', size < 17);
      e.style.transform = `translate(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px)`;
    }
    for (const [id, e] of this.taken) if (!keep.has(id)) e.remove(), this.taken.delete(id);
    this.faces.hidden = false;
  }

  /** The strip of the chosen one, right under it. */
  private beside_(m: Drawing, i: number | undefined): void {
    const it = i === undefined ? undefined : m.things[i]!;
    if (!this.strip.look(it?.id, it?.name) || i === undefined) return;
    const e = this.cards.get(i);
    const r = Math.max(3, this.sr[i]!) + 5;
    const at = e && (m.below[i] === 0 || this.isBox(m, i)) ? /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(e.style.transform) : undefined;
    const [w, h] = [parseFloat(e?.style.width ?? '0'), parseFloat(e?.style.height ?? '0')];
    this.strip.put(at ? { x: Number(at[1]) + w / 2, y: Number(at[2]) + h / 2, w, h } : { x: this.sx[i]!, y: this.sy[i]!, w: 2 * r, h: 2 * r }, this.w, this.h, this.head, this.covers, [...this.words_on(m, m.things.length), ...this.points(m, i)]);
  }

  // ---- hands ----

  private pick(x: number, y: number, but?: ReadonlySet<string>): number {
    const m = this.level?.map;
    if (!m) return -1;
    let [best, far] = [-1, Infinity];
    for (let i = 0; i < m.things.length; i++) {
      if (this.al[i]! < 0.1 || but?.has(m.things[i]!.id)) continue;
      const d = Math.hypot(this.sx[i]! - x, this.sy[i]! - y);
      if (this.isBox(m, i)) { const [w, h] = this.boxOf(m, i); if (Math.abs(this.sx[i]! - x) < w / 2 + 2 && Math.abs(this.sy[i]! - y) < h / 2 + 2 && d < far) [best, far] = [i, d]; continue; }
      if (d < (m.below[i] ? Math.max(7, this.sr[i]! + 3) : clamp(this.sr[i]! + 3, 6, 37)) && d < far) [best, far] = [i, d];
    }
    return best;
  }
  /** The one whose edge is nearest, when that is not farther than `most`. */
  private beside(x: number, y: number, most: number, but?: ReadonlySet<string>): number {
    const m = this.level?.map;
    if (!m) return -1;
    const box = this.host.getBoundingClientRect();
    let [best, far] = [-1, most];
    for (let i = 0; i < m.things.length; i++) {
      if (this.al[i]! < 0.1 || but?.has(m.things[i]!.id)) continue;
      const r = m.below[i] ? this.sr[i]! : Math.min(34, this.sr[i]!);
      const [w, h] = this.isBox(m, i) ? this.boxOf(m, i) : [0, 0];
      let d = w ? Math.hypot(Math.max(0, Math.abs(this.sx[i]! - x) - w / 2), Math.max(0, Math.abs(this.sy[i]! - y) - h / 2)) : Math.max(0, Math.hypot(this.sx[i]! - x, this.sy[i]! - y) - r);
      const q = this.cards.get(i)?.getBoundingClientRect();
      if (q) d = Math.min(d, Math.hypot(Math.max(q.x - box.x - x, 0, x + box.x - q.right), Math.max(q.y - box.y - y, 0, y + box.y - q.bottom)));
      if (d < far) [best, far] = [i, d];
    }
    return best;
  }
  private move = (e: PointerEvent): void => {
    if (!this.on || this.plane.moving || e.buttons) return void (this.tip.hidden = true);
    const box = this.host.getBoundingClientRect();
    clearTimeout(this.fading);
    this.fading = 0;
    const face = this.faceUnder(e);
    if (face?.name) {
      if (this.hover >= 0) (this.hover = -1), this.soon();
      this.host.style.cursor = 'pointer';
      return this.tipWho(face.name, e);
    }
    // Back from a face, the thing under the pointer is told of anew.
    if (this.tip.dataset.who) delete this.tip.dataset.who, (this.hover = -1);
    const over = (e.target as Element).closest?.('.map-near button, .map-doors button, .map-side, .map-strip, .map-place') || !(e.target as Element).closest?.('.stage'); // SEAM(map-m1), SEAM(map-m3)
    const i = over ? -1 : this.pick(e.clientX - box.left, e.clientY - box.top);
    if (i !== this.hover) {
      this.hover = i;
      this.host.style.cursor = i < 0 ? '' : 'pointer';
      this.soon();
      if (i >= 0) {
        const it = this.level!.map.things[i]!;
        const n = this.level!.map.below[i]!;
        const label = this.world.label(it.id);
        this.tip.replaceChildren(el('span', 'k', label.word ?? ''), el('b', '', it.name), el('span', 'in', [label.state, n ? `${n} inside` : label.by ? `${label.by.name}${label.by.ofName ? `, ${botWords(label.by.ofName)}` : ''}` : ''].filter(Boolean).join(' · ')));
        this.tip.dataset.tint = tintOf(it.tint);
      }
    }
    if (i < 0) this.host.style.cursor = !over && this.lines_.length && this.lineAt(e.clientX - box.left, e.clientY - box.top) !== undefined ? 'pointer' : '';
    this.tip.hidden = i < 0;
    if (i >= 0) this.tip.style.transform = `translate(${Math.min(e.clientX - box.left + 16, this.w - 290)}px, ${Math.min(e.clientY - box.top + 14, this.h - 110)}px)`;
  };
  /** From one to the next: beside it, to what it hangs on, and to what hangs on it. */
  private key = (e: KeyboardEvent): void => {
    if (!this.on || this.plane.moving || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable || n.getAttribute('role') === 'tree' || n.classList.contains('map-place')))) return; // SEAM(map-m3)
    if (document.querySelector('dialog[open], :popover-open')) return;
    if (e.key === '+' || e.key === '=' || e.key === '-') return void this.plane.zoomBy(e.key === '-' ? 1 / 1.6 : 1.6);
    // An arrow on a button of a panel is not for the map.
    const on = document.activeElement;
    if (on && on !== document.body && !this.host.contains(on)) return;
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
  /** SEAM(map-m3): the engine's view, in the element at that place. A fragment when that is all the kind has. */
  private mountAt(offer: Offer, el: HTMLElement, broke: () => void): Mounted {
    const w = this.world as unknown as { mountPlace(offer: Offer, el: HTMLElement, over: () => void): Mounted };
    // It can be told while the view is still being made.
    return w.mountPlace(offer, el, () => { this.failed = { at: this.plane.current, id: offer.id }; setTimeout(broke); });
  }
  /** Why a thing on this map is shown without the view somebody made for it. */
  get wrong(): string {
    return this.failed?.at === this.plane.current && this.on ? (this.world as unknown as { wrong(id: string): string }).wrong(this.failed.id) : '';
  }
  /** Go as near to a thing as one has to be to read it, and to see what it hangs on where that is possible. */
  show(id: string): void {
    const m = this.world.map(this.plane.current);
    const i = m?.at.get(id);
    if (!m || i === undefined) return;
    const [px, h] = [this.world.field.px, this.world.short];
    // A card for a point; for an orb all that hangs on it.
    const box = m.box && m.box.w[i]! > 0;
    // In the tree so near that what hangs on it can be read too, and that it is in the window itself.
    const k = box ? Math.min(1.05 / m.box!.k, (this.w * 0.9) / (m.box!.w[i]! * px)) : m.below[i] ? (h * (this.w < 700 ? 0.5 : 0.38)) / m.reach[i]! : (CARD * 1.7) / (m.r[i]! * ROOM * px);
    this.plane.toward(m.below[i] ? m.cx[i]! : m.x[i]!, m.below[i] ? m.cy[i]! : m.y[i]!, Math.max(1, k));
  }
}
