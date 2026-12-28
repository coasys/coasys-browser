/**
 * A view at the place of a thing on the map. From far, a small sign that a view exists. Close enough to be inside the
 * thing, a switch at the upper edge: Map, or the view, and where that view comes from. The view itself is mounted when
 * that side is chosen. Mounting it on the way would be the engine's whole view, on a frame the turn still needs.
 * Which things, and at which size, is pure. The page mounts only what is in view and close enough, and only once the
 * camera has stopped, so a wheel through thousands of things does not mount a view on the way.
 * Mounting goes through the same mount the level uses. A view of a space is still asked about (`trust.ts`); nothing here trusts it.
 */

/** Who a view belongs to. A view kept for a kind, the space's, or the browser's own. */
export type Source = 'kind' | 'space' | 'browser';
/** The words the browser already has for the three. */
export const SOURCE: Record<Source, string> = { kind: "the kind's", space: "the space's", browser: "the browser's" };

export interface Offer {
  id: string;
  /** What the engine knows the view by. */
  view: string;
  /** What the switch says. */
  name: string;
  source: Source;
  /** A fragment of the kind, when the level has no view of its own. */
  card: boolean;
}

/** Where a thing stands on the screen, in pixels of the window. */
export interface Spot { id: string; x: number; y: number; r: number; cx: number; cy: number; reach: number; seen: number }
export interface Frame { w: number; h: number; top: number }
export interface Rect { x: number; y: number; w: number; h: number }
export interface Mark { id: string; x: number; y: number }
export interface Live { id: string; rect: Rect }

/**
 * Inside the thing the circle round it is most of the short side of the window. Letting go waits until it is smaller,
 * so a view does not flicker on the line.
 */
export const NEAR = { live: 0.48, back: 0.34 };
/** So many live views at once, beside the place one is already in. */
export const MOST = 2;
const PAD = 8;
/** Less room than this and the sign stays: a view needs somewhere to stand. */
const ROOM = { w: 200, h: 140 };
/** New answers about views, per picture. The rest wait for the next one. */
const ASK = 8;
/** After the camera stops. Longer than a turn and the rest a check leaves after it, so the asking is not one of those frames. */
const REST = 1100;

export interface Brought { name: string; from: 'mine' | 'space' }
/** What the map can ask the world, and no more. */
export interface Asks {
  viewOf(id: string): string | undefined;
  card?(id: string, px: number, entered: boolean): string | undefined;
  brings?: { which(source: string, view: string): Brought | undefined };
}
export interface Mounted { dispose(): void; setLive(on: boolean): void }

export const sourceOf = (from: Brought['from'] | undefined): Source => (from === 'space' ? 'space' : from === 'mine' ? 'kind' : 'browser');

/** A view's own name, when nobody gave it one: the last step, and a capital. */
export function tidy(view: string): string {
  const bit = (view.split('/').pop() ?? view).replace(/[-_]+/g, ' ').trim();
  return bit ? bit.charAt(0).toUpperCase() + bit.slice(1) : view;
}

export function offerFor(id: string, view: string | undefined, brought?: Brought, card = false): Offer | undefined {
  if (!view) return undefined;
  return { id, view, name: brought?.name || tidy(view), source: sourceOf(brought?.from), card };
}

/** The view of a thing: the one the level has, or a fragment of its kind when that is all. */
export function offerAt(world: Asks, id: string): Offer | undefined {
  const view = world.viewOf(id);
  const card = view ? undefined : world.card?.(id, 400, false);
  const which = view ?? card;
  if (!which) return undefined;
  const at = id.indexOf('|');
  return offerFor(id, which, world.brings?.which(at < 0 ? id : id.slice(0, at), which), !view);
}

export const shortOf = (frame: Frame): number => Math.max(1, Math.min(frame.w, frame.h - frame.top));

/** `was`: it was live, so it stays until one is clearly out of it. */
export const wantsLive = (was: boolean, reach: number, frame: Frame): boolean => reach / shortOf(frame) >= (was ? NEAR.back : NEAR.live);

export function onScreen(spot: Spot, frame: Frame): boolean {
  return spot.seen >= 0.35 && spot.x + spot.r > 0 && spot.x - spot.r < frame.w && spot.y + spot.r > frame.top && spot.y - spot.r < frame.h;
}

/** The circle round the thing, cut to the window, under the bar. */
export function placeRect(spot: Spot, frame: Frame): Rect {
  const left = Math.max(PAD, spot.cx - spot.reach);
  const top = Math.max(frame.top + PAD, spot.cy - spot.reach);
  const right = Math.min(frame.w - PAD, spot.cx + spot.reach);
  const bottom = Math.min(frame.h - PAD, spot.cy + spot.reach);
  return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
}

/** The place one is in: the free part of the window, under the bar. */
export function placeOf(frame: Frame): Rect {
  return { x: PAD, y: frame.top + PAD, w: Math.max(0, frame.w - PAD * 2), h: Math.max(0, frame.h - frame.top - PAD * 2) };
}

const roomy = (rect: Rect): boolean => rect.w >= ROOM.w && rect.h >= ROOM.h;

/** A sign just above the thing, kept inside the window. */
export function signAt(spot: Spot, frame: Frame): { x: number; y: number } {
  return { x: Math.max(10, Math.min(frame.w - 10, spot.x)), y: Math.max(frame.top + 10, Math.min(frame.h - 10, spot.y - spot.r - 8)) };
}

/**
 * Signs for what has a view and is on the screen, and the live view for what one is inside.
 * `was` is what was live last picture. `held` is the place one is in: it has its own switch, and is not also a sign.
 */
export function marks(has: (id: string) => boolean, spots: Spot[], frame: Frame, was: ReadonlySet<string>, held?: string): { signs: Mark[]; live: Live[] } {
  const signs: Mark[] = [];
  const candidates: { spot: Spot; rect: Rect; keep: boolean }[] = [];
  for (const spot of spots) {
    if (spot.id === held || !onScreen(spot, frame)) continue;
    if (spot.r < 5 && spot.reach < shortOf(frame) * NEAR.back) continue;
    if (!has(spot.id)) continue;
    const keep = was.has(spot.id);
    const rect = placeRect(spot, frame);
    if (wantsLive(keep, spot.reach, frame) && roomy(rect)) candidates.push({ spot, rect, keep });
    else if (spot.r >= 5) signs.push({ id: spot.id, ...signAt(spot, frame) });
  }
  candidates.sort((a, b) => Number(b.keep) - Number(a.keep) || b.spot.reach - a.spot.reach || (a.spot.id < b.spot.id ? -1 : 1));
  const live = candidates.slice(0, MOST).map((c) => ({ id: c.spot.id, rect: c.rect }));
  const ids = new Set(live.map((l) => l.id));
  for (const c of candidates) if (!ids.has(c.spot.id) && c.spot.r >= 5) signs.push({ id: c.spot.id, ...signAt(c.spot, frame) });
  return { signs, live };
}

/**
 * The signs and the live views on a map. Signs are drawn, not pieces of the page. A view is mounted only while it is
 * live and the camera is still, and the one that was live stays while one is still inside it.
 */
export class PlaceViews {
  private root = document.createElement('div');
  private signs = document.createElement('canvas');
  private ctx = this.signs.getContext('2d')!;
  private known = new Map<string, Offer | undefined>();
  private boxes = new Map<string, HTMLElement>();
  private mounted = new Map<string, { view: string; content: Mounted }>();
  private chosen = new Map<string, 'map' | 'view'>();
  private was = new Set<string>();
  private pool: Spot[] = [];
  private used = 0;
  private key?: object;
  private left = ASK;
  private pending = false;
  private ink = '';
  private w = 0;
  private h = 0;
  /** Signs are wiped for a wheel, and drawn again once the camera has been still. */
  private parked = false;
  private since = 0;
  private due = 0;

  constructor(host: HTMLElement, private readOffer: (id: string) => Offer | undefined, private mount: (offer: Offer, el: HTMLElement) => Mounted, private again: () => void) {
    this.root.className = 'map-places';
    this.signs.className = 'map-signs';
    this.signs.setAttribute('aria-hidden', 'true');
    host.append(this.signs, this.root);
    addEventListener('dblclick', this.halt, true);
    this.root.addEventListener('pointerdown', this.halt);
    this.root.addEventListener('click', this.halt);
  }

  /** A press on the view is for the view. The map under it does not take it. */
  private halt = (e: Event): void => { if (e.target instanceof Element && e.target.closest('.map-place')) e.stopPropagation(); };

  clear(): void {
    this.paint([]);
    for (const id of [...this.boxes.keys()]) this.drop(id);
    this.was.clear();
    this.known.clear();
    this.key = undefined;
    this.since = 0;
    if (this.due) { clearTimeout(this.due); this.due = 0; }
  }

  /**
   * One picture. `held` is the place one is in. `read` fills the same spot each time: nothing is kept of it here
   * until the thing is on the screen and large enough to be asked about.
   */
  look(opt: { key: object; n: number; read: (i: number, into: Spot) => void; frame: Frame; moving: boolean; held?: string }): void {
    if (opt.key !== this.key) { this.known.clear(); this.was.clear(); this.key = opt.key; }
    // A wheel already draws every thing. Asking which of them has a view waits until the turn is over, including the
    // short rest inside a turn: doing it then misses frames, and the same turn runs on into the next place.
    if (opt.moving) {
      this.since = 0;
      if (this.due) { clearTimeout(this.due); this.due = 0; }
      if (!this.parked) { this.paint([]); this.parked = true; }
      return;
    }
    if (!this.since) {
      this.since = performance.now();
      this.due ||= window.setTimeout(() => { this.due = 0; this.again(); }, REST);
      return;
    }
    if (performance.now() - this.since < REST) return;
    this.parked = false;
    this.left = ASK;
    this.pending = false;
    this.w = opt.frame.w;
    this.h = opt.frame.h;
    const back = shortOf(opt.frame) * NEAR.back;
    this.used = 0;
    for (let i = 0; i < opt.n; i++) {
      const s = this.slot();
      opt.read(i, s);
      // The place one is in has its switch apart from these. A dot too small to see is not asked about.
      if (s.id === opt.held || s.seen < 0.35 || (s.r < 5 && s.reach < back) || s.x + s.r < 0 || s.x - s.r > opt.frame.w || s.y + s.r < opt.frame.top || s.y - s.r > opt.frame.h) { this.used--; continue; }
    }
    const of = marks((id) => this.knows(id), this.pool.slice(0, this.used), opt.frame, this.was, opt.held);
    this.was = new Set(of.live.map((l) => l.id));
    const waiting: Mark[] = [];
    if (opt.moving) for (const item of of.live) if (!this.mounted.has(item.id)) waiting.push({ id: item.id, x: item.rect.x + 16, y: item.rect.y + 16 });
    this.paint([...of.signs, ...waiting]);
    this.lay(of.live, opt.moving, opt.held);
    const offer = opt.held && this.knows(opt.held, true) ? this.known.get(opt.held) : undefined;
    if (offer) this.box(offer, placeOf(opt.frame), this.chosen.get(offer.id) ?? 'map', !opt.moving);
    else if (opt.held) this.drop(opt.held);
    // The next handful waits. Not on the next picture: a chain of pictures was a turn that never got its frames.
    if (this.pending && !opt.moving) this.due ||= window.setTimeout(() => { this.due = 0; this.again(); }, REST);
  }

  /** `true` when it has a view, `false` when it has none. Over the budget, left for the next picture. */
  private knows(id: string, force = false): boolean {
    if (!this.known.has(id)) {
      if (!force && this.left <= 0) return (this.pending = true), false;
      this.left--;
      const got = this.readOffer(id);
      if (this.known.size > 8000) this.known.clear();
      this.known.set(id, got);
    }
    return Boolean(this.known.get(id));
  }

  private slot(): Spot {
    return (this.pool[this.used++] ??= { id: '', x: 0, y: 0, r: 0, cx: 0, cy: 0, reach: 0, seen: 0 });
  }

  private lay(live: Live[], moving: boolean, held?: string): void {
    const ids = new Set(live.map((l) => l.id));
    if (held) ids.add(held);
    for (const id of [...this.boxes.keys()]) if (!ids.has(id)) this.drop(id);
    for (const item of live) {
      const offer = this.known.get(item.id);
      if (!offer) { this.drop(item.id); continue; }
      // Map until that side of the switch is chosen. Mounting a view is the engine's own work, and it does not ride along on a turn.
      const mode = this.chosen.get(item.id) ?? 'map';
      if (moving && mode === 'view' && !this.mounted.has(item.id)) continue;
      this.box(offer, item.rect, mode, mode === 'view');
    }
  }

  private box(offer: Offer, rect: Rect, mode: 'map' | 'view', mountNow: boolean): void {
    let el = this.boxes.get(offer.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'map-place';
      el.dataset.id = offer.id;
      const bar = document.createElement('div');
      bar.className = 'switch';
      const map = document.createElement('button');
      map.type = 'button';
      map.dataset.to = 'map';
      map.textContent = 'Map';
      const view = document.createElement('button');
      view.type = 'button';
      view.dataset.to = 'view';
      const from = document.createElement('span');
      from.className = 'from';
      const live = document.createElement('div');
      live.className = 'live';
      bar.append(map, view, from);
      el.append(bar, live);
      bar.addEventListener('click', (e) => {
        const b = e.target instanceof Element ? e.target.closest('button') : null;
        if (!b) return;
        e.stopPropagation();
        this.chosen.set(offer.id, b.dataset.to === 'map' ? 'map' : 'view');
        this.again();
      });
      this.root.append(el);
      this.boxes.set(offer.id, el);
    }
    const shown = mode === 'view' && mountNow ? 'view' : 'map';
    el.dataset.mode = shown;
    const view = el.querySelector<HTMLButtonElement>('button[data-to=view]')!;
    const map = el.querySelector<HTMLButtonElement>('button[data-to=map]')!;
    view.textContent = offer.name;
    el.querySelector('.from')!.textContent = SOURCE[offer.source];
    map.setAttribute('aria-pressed', shown === 'map' ? 'true' : 'false');
    view.setAttribute('aria-pressed', shown === 'view' ? 'true' : 'false');
    el.setAttribute('aria-label', `Map or ${offer.name}, ${SOURCE[offer.source]}`);
    if (shown === 'map') {
      el.style.width = 'max-content';
      el.style.height = 'auto';
      el.style.transform = `translate(${rect.x + rect.w / 2}px, ${rect.y}px) translate(-50%, 0)`;
      this.unmount(offer.id);
    } else {
      el.style.width = `${Math.round(rect.w)}px`;
      el.style.height = `${Math.round(rect.h)}px`;
      el.style.transform = `translate(${Math.round(rect.x)}px, ${Math.round(rect.y)}px)`;
      this.fill(offer, el.querySelector('.live')!);
    }
  }

  private fill(offer: Offer, el: HTMLElement): void {
    const had = this.mounted.get(offer.id);
    if (had && had.view === offer.view) return;
    had?.content.dispose();
    const content = this.mount(offer, el);
    content.setLive(true);
    this.mounted.set(offer.id, { view: offer.view, content });
  }
  private unmount(id: string): void {
    const had = this.mounted.get(id);
    if (!had) return;
    had.content.dispose();
    this.mounted.delete(id);
  }
  private drop(id: string): void {
    this.unmount(id);
    this.boxes.get(id)?.remove();
    this.boxes.delete(id);
  }

  private paint(signs: Mark[]): void {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [Math.max(1, Math.round(this.w * dpr)), Math.max(1, Math.round(this.h * dpr))];
    if (this.signs.width !== w || this.signs.height !== h) [this.signs.width, this.signs.height] = [w, h];
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (!signs.length) return;
    ctx.fillStyle = this.colour();
    for (const s of signs) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 5);
      ctx.lineTo(s.x + 4.5, s.y);
      ctx.lineTo(s.x, s.y + 5);
      ctx.lineTo(s.x - 4.5, s.y);
      ctx.fill();
    }
  }
  private colour(): string {
    if (this.ink) return this.ink;
    const probe = document.createElement('i');
    probe.style.color = 'var(--we-role-place-gold)';
    this.root.append(probe);
    this.ink = getComputedStyle(probe).color;
    probe.remove();
    return this.ink || 'rgb(196, 163, 90)';
  }
}
