/**
 * The people of a call on the map: with the window away each one's own picture stands beside the thing they look at. Far off it
 * is a dot, nearer a face, near a small window with the name. It is the same picture as in the window, carried over and back, so
 * nothing of it begins anew. Where the thing is not in the window they stand at the edge in its direction, and whose place is
 * not known, or not said, stays in the row of the call. Where they stand is worked out in `seats.ts`.
 */
import './mapcall.css';
import type { Calls } from './call';
import type { Box, Near, Seat, Size, Solid } from './seats';
import { boxAt, edgeAt, freeAt, nearOf, seatFor, sizeOf, standAt, together } from './seats';
import { we, type Shown } from './tiles';
import { ease } from '../map/who';

/** What the map says of itself. */
export interface Ground {
  /** It is there, and no view lies over it. */
  readonly on: boolean;
  readonly moving: boolean;
  /** Where a thing is now, and how big. */
  seat(address: string): { x: number; y: number; r: number; w: number; h: number } | undefined;
  /** The one in the middle, which everything here hangs on. */
  whole(): { x: number; y: number; r: number; w: number; h: number } | undefined;
  /** What nobody may stand on: words, cards, and what the browser has over the map. */
  solids(but?: string): Solid[];
  free(): Box;
  /** What I look at myself. */
  looked(): string | undefined;
}
/** Where somebody is. `on`: the thing they look at; `hidden`: it is not said. */
export interface Place { path: string[]; on?: string; hidden?: boolean }
export interface People {
  /** Undefined: nobody knows where they are. */
  of(did: string): Place | undefined;
  /** The way from the space to where I am. */
  here(): string[];
  seen(): boolean;
  /** In which direction something is that is not on this map. */
  towards(path: string[], on?: string): number;
  go(did: string): void;
  along(did: string): void;
  follows(): string | undefined;
}
const MOVE = 520;
const QUIET = 130;

interface Stands { x: number; y: number; dx: number; dy: number; since: number; near?: Near; key: string; along?: HTMLElement }

export class MapCall {
  readonly el = document.createElement('div');
  private people = new Map<string, Stands>();
  private seats = new Map<string, Seat & { /** There is no room for windows: they are faces. */ tight?: boolean }>();
  private stems = new Map<string, HTMLElement>();
  private due = 0;
  private rest?: ReturnType<typeof setTimeout>;
  private solids: Solid[] = [];

  constructor(host: HTMLElement, private ground: Ground, private who: People, private calls: Calls) {
    this.el.className = 'call-people';
    host.append(this.el);
    const { tiles } = calls;
    tiles.changed.add(() => this.look());
    tiles.press = (id) => {
      const s = tiles.shown.get(id);
      if (!s || calls.size !== 'small') return false;
      if (!s.own) this.who.go(s.did);
      tiles.who(s.did);
      return true;
    };
  }
  /** Whether the pictures of people are on the map now, and whose. */
  has = (did: string): boolean => [...this.people.keys()].some((id) => this.calls.tiles.shown.get(id)?.did === did);

  /** The map was drawn: where its things are now. */
  drawn(): void {
    this.place(false);
    clearTimeout(this.rest);
    this.rest = setTimeout(() => this.look(), QUIET);
  }
  /** Something else is so: at rest it is worked out anew. */
  look(): void {
    if (!this.ground.moving && this.wanted()) this.solids = this.ground.solids();
    this.place(!this.ground.moving);
  }
  private wanted = (): boolean => this.calls.on && this.calls.size === 'small' && this.ground.on;

  /** The thing somebody stands at, or a direction. Nothing: they are not on the map. */
  private at(s: Shown): { key: string; address?: string; towards?: number } | undefined {
    const here = this.who.here();
    if (s.own) return this.who.seen() ? { key: this.ground.looked() ?? '', address: this.ground.looked() ?? '' } : undefined;
    const p = this.who.of(s.did);
    if (!p || p.hidden) return undefined;
    // The nearest thing above it that is here.
    for (const a of [p.on, ...[...p.path.slice(here.length)].reverse()]) if (a && this.ground.seat(a)) return { key: a, address: a };
    const inside = here.every((a, i) => p.path[i] === a);
    if (inside) return { key: '', address: '' };
    const towards = this.who.towards(p.path, p.on);
    return { key: `>${towards.toFixed(2)}`, towards };
  }

  private place(settled: boolean): void {
    const { tiles } = this.calls;
    const on = this.wanted();
    const now = performance.now();
    const phone = innerWidth < 700;
    const free = this.ground.free();
    const groups = new Map<string, { body?: Box; r: number; to?: { x: number; y: number } | number; of: Shown[] }>();
    const keep = new Set<string>();
    if (on) for (const s of tiles.shown.values()) {
      const at = this.at(s);
      if (!at) continue;
      let group = groups.get(at.key);
      if (!group) {
        const q = at.address === undefined ? undefined : at.address ? this.ground.seat(at.address) : this.ground.whole();
        const body: Box | undefined = q && [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2];
        const out = !body || body[2] < free[0] + 10 || body[0] > free[2] - 10 || body[3] < free[1] + 10 || body[1] > free[3] - 10;
        // The whole is always there, wherever the camera is.
        const all: Box = [free[0], free[1], free[2], free[3]];
        group = !body && at.address === '' ? { body: all, r: 40, of: [] } : out ? { r: 0, to: q ?? at.towards ?? -Math.PI / 2, of: [] } : { body, r: q!.r, of: [] };
        groups.set(at.key, group);
      }
      group.of.push(s);
      keep.add(s.id);
    }
    const back = [...this.people.keys()].filter((id) => !keep.has(id));
    if (back.length) this.home(back);
    const taken: Solid[] = [];
    let busy = false;
    for (const [key, g] of groups) {
      // One's own stands last: the others are who one looks for.
      g.of.sort((a, b) => Number(a.own) - Number(b.own));
      let near: Near = g.body ? nearOf(g.r, g.of.map((s) => this.people.get(s.id)?.near).find(Boolean)) : 'face';
      let sizes: Size[] = [];
      let size: Size = [0, 0];
      let at: [number, number][] = [];
      const as = (n: Near) => { near = n; sizes = g.of.map((s) => sizeOf(n, phone, s.own)); ({ size, at } = together(sizes)); };
      as(near);
      let mid: [number, number];
      let angle: number | undefined;
      if (g.body) {
        let seat = this.seats.get(key);
        if (settled || !seat) {
          const all = [...this.solids, ...taken];
          const was = seat;
          seat = seatFor(g.body, size, all, free, was);
          if (near === 'window' && seat.on! > (was?.tight ? 0.05 : 0.12)) as('face'), (seat = { ...seatFor(g.body, size, all, free, was), tight: true });
          this.seats.set(key, seat);
        } else if (seat.tight && near === 'window') as('face');
        mid = standAt(g.body, seat, size, free);
      } else {
        const edge = edgeAt(free, g.to!, size);
        const to = freeAt(free, edge, size, [...this.solids.filter((s) => s.heavy >= 6), ...taken].map((s) => s.box), this.solids.filter((s) => s.heavy >= 3 && s.heavy < 6).map((s) => s.box));
        mid = [to.x, to.y];
        ({ angle } = edge);
      }
      taken.push({ box: boxAt(mid[0], mid[1], size), heavy: 9 });
      this.stem(key, g.body, mid, size, near);
      g.of.forEach((s, i) => {
        const [x, y] = [mid[0] + at[i]![0], mid[1] + at[i]![1]];
        let p = this.people.get(s.id);
        if (!p) {
          // From where they were: the window, or the row.
          const [from, host] = [s.pic.getBoundingClientRect(), this.el.getBoundingClientRect()];
          p = { x, y, dx: 0, dy: 0, since: 0, key };
          if (from.width) (p.dx = from.x + from.width / 2 - host.x - x), (p.dy = from.y + from.height / 2 - host.y - y), (p.since = now);
          this.people.set(s.id, p);
          tiles.carry(s.id, this.el);
          if (!s.own) s.pic.append((p.along = this.button(s.did)));
        } else if (p.key !== key || (settled && Math.hypot(x - p.x, y - p.y) > 1.5)) {
          // Elsewhere: they go there from where they are drawn now. When only the map moves they stay at their thing.
          const left = 1 - ease((now - p.since) / MOVE);
          (p.dx = p.x + p.dx * left - x), (p.dy = p.y + p.dy * left - y), (p.since = now);
        }
        (p.x = x), (p.y = y), (p.key = key);
        if (p.near !== near) (p.near = near), (s.el.dataset.near = near), (([w, h]) => (s.pic.style.setProperty('--w', `${w}px`), s.pic.style.setProperty('--h', `${h}px`)))(sizes[i]!);
        if (angle === undefined) delete s.el.dataset.edge;
        else (s.el.dataset.edge = ''), s.el.style.setProperty('--to', `${angle.toFixed(2)}rad`);
        const left = STILL.matches ? 0 : 1 - ease((now - p.since) / MOVE);
        if (left > 0) busy = true;
        s.el.style.transform = `translate3d(${(x + p.dx * left).toFixed(1)}px, ${(y + p.dy * left).toFixed(1)}px, 0)`;
        const goes = this.who.follows() === s.did;
        if (p.along && p.along.hasAttribute('data-on') !== goes) this.name(p.along, s.name.textContent ?? '', goes);
      });
    }
    for (const [key, e] of this.stems) if (!groups.get(key)?.body) e.remove(), this.stems.delete(key);
    for (const key of this.seats.keys()) if (!groups.has(key)) this.seats.delete(key);
    if (busy) this.due ||= requestAnimationFrame(() => { this.due = 0; this.place(false); });
  }

  /** Who stands a little off is tied to the thing, so that one sees which it is. */
  private stem(key: string, body: Box | undefined, [x, y]: [number, number], [w, h]: Size, near: Near): void {
    const from = body && [Math.max(body[0], Math.min(body[2], x)), Math.max(body[1], Math.min(body[3], y))] as const;
    const to = from && [Math.max(x - w / 2, Math.min(x + w / 2, from[0])), Math.max(y - h / 2, Math.min(y + h / 2, from[1]))] as const;
    const long = from && to ? Math.hypot(to[0] - from[0], to[1] - from[1]) : 0;
    let e = this.stems.get(key);
    if (long < 16 || near === 'dot') return void (e?.remove(), this.stems.delete(key));
    if (!e) this.stems.set(key, (e = document.createElement('i'))), (e.className = 'stem'), this.el.prepend(e);
    e.style.transform = `translate(${from![0].toFixed(1)}px, ${from![1].toFixed(1)}px) rotate(${Math.atan2(to![1] - from![1], to![0] - from![0]).toFixed(3)}rad) scaleX(${long.toFixed(1)})`;
  }

  private button(did: string): HTMLElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'along';
    b.append(we('icon', { name: 'footprints', size: '14px' }));
    b.onclick = () => this.who.along(did);
    this.name(b, '', false);
    return b;
  }
  private name(b: HTMLElement, who: string, on: boolean): void {
    b.toggleAttribute('data-on', on);
    b.title = on ? 'You go along. Press, or move yourself, to stop.' : `Go along${who ? ` with ${who}` : ''}`;
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(on));
  }

  /** Back into the window or the row: from where they stood. */
  private home(ids: string[]): void {
    const { tiles } = this.calls;
    const from = ids.map((id) => [id, tiles.shown.get(id)?.pic.getBoundingClientRect()] as const);
    for (const id of ids) {
      this.people.get(id)?.along?.remove();
      this.people.delete(id);
      const s = tiles.shown.get(id);
      if (!s) continue;
      s.el.style.transform = '';
      delete s.el.dataset.near;
      delete s.el.dataset.edge;
      tiles.carry(id);
    }
    tiles.stand();
    if (STILL.matches) return;
    for (const [id, was] of from) {
      const pic = tiles.shown.get(id)?.pic;
      const to = pic?.getBoundingClientRect();
      if (!pic || !was?.width || !to?.width) continue;
      pic.animate([{ transform: `translate(${was.x + was.width / 2 - to.x - to.width / 2}px, ${was.y + was.height / 2 - to.y - to.height / 2}px) scale(${(was.width / to.width).toFixed(3)})` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
  }
}
const STILL = matchMedia('(prefers-reduced-motion: reduce)');
