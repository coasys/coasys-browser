/**
 * The calls of a place on its map. A call is no thing of the tree: it stands beside it, goes along with it, and is counted nowhere. One that
 * runs has the faces of who is in it. The last ones and some that something came out of stand there; the others are one closed pile
 * (`callspots.ts`). What came out of a call stands at its own place on the map, once. A dotted line leads there while the call is pointed
 * at or chosen (`linesOf`).
 */
import './callnodes.css';
import type { Calls } from './call';
import { linesOf, NEW_FOR, spotsFor, stand } from './callspots';
import { icon } from '../appearance/icon';
import { coded, split } from '../workspace/levels';
import type { MapView } from '../map/mapview';
import { plainly } from '../kinds/names';
import { el } from '../panels/panel';
import type { Plane } from '../workspace/plane';
import { peopleIn } from '../panels/side';
import type { Shown } from '../workspace/world';

export interface Person { name: string; picture?: string; hue: number }
export interface NodesHost {
  world: Shown; plane: Plane; map: MapView; calls: Calls; stage: HTMLElement;
  phone(): boolean;
  person(source: string, did: string): Person;
  enter(id: string): void;
  /** The one that runs, and I am not in. */
  join(): void;
}
type Known = NonNullable<ReturnType<Calls['known']>>['list'][number];
const NS = 'http://www.w3.org/2000/svg';
/** How wide and high one is, and on a phone. */
const SIZE: [number, number] = [150, 104];
const SMALL: [number, number] = [104, 92];
const FACES = 4;
/** Of more things none is a card before somebody goes nearer. */
const CARDS = 80;
/** So many lines lead from one at once. */
const LINES = 24;

/** The face of somebody, as small as it is needed. */
export function faceOf(p: Person, cls = 'call-face'): HTMLElement {
  const e = p.picture ? el('img', cls) : el('span', cls, p.name.slice(0, 1).toUpperCase());
  if (e instanceof HTMLImageElement) (e.src = p.picture!), (e.alt = '');
  e.style.setProperty('--hue', String(p.hue));
  e.title = p.name;
  return e;
}
export const nameOfCall = (c: { title: string; since: string }): string => c.title || `Call, ${plainly(c.since)}`;
/** What somebody who was in it made by hand while it ran. Only where it is known how long that was. */
export function meanwhile(world: Shown, source: string, c: Pick<Known, 'since' | 'until' | 'live' | 'who'>, but: string[] = []): { id: string; name: string }[] {
  const end = c.live ? '9' : c.until;
  return !end || !c.since ? [] : (world.allOf(source)?.things ?? []).filter((t) => t.made && t.made >= c.since && t.made <= end && c.who.includes(t.maker ?? '') && !but.includes(split(t.id).address)).map(({ id, name }) => ({ id, name }));
}

export class CallNodes {
  readonly el = el('div', 'call-nodes');
  private list = el('div', 'call-pile-list');
  private lines = document.createElementNS(NS, 'svg');
  private nodes = new Map<string, { e: HTMLElement; key: string; call?: Known; out: string[] }>();
  private at: { x: number; y: number }[] = [];
  private laid = '';
  private due = true;
  private cards: (readonly [number, number, number, number])[] = [];
  private from?: object;
  private open = false;
  /** The call the pointer or a finger is on, and the one the keys are on. */
  private over?: string;
  private keys?: string;
  /** What has been seen to come out of a call, and when something came out of a running one while one looked. */
  private seen = new Set<string>();
  private since = new Map<string, number>();

  constructor(private host: NodesHost) {
    this.lines.classList.add('call-lines');
    this.list.hidden = true;
    host.stage.append(this.el, this.list);
    // Under the cards of the map: a line covers no words.
    host.stage.querySelector('.map-near')?.before(this.lines);
    this.list.setAttribute('role', 'menu');
    this.list.setAttribute('aria-label', 'Earlier calls');
    for (const box of [this.el, this.list]) for (const e of ['pointerdown', 'click', 'dblclick'] as const) box.addEventListener(e, (x) => { if (x.target !== this.el) x.stopPropagation(); });
    this.list.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    addEventListener('pointerdown', (e) => { if (this.open && e.target instanceof Node && !this.list.contains(e.target) && !this.el.contains(e.target)) this.unfold(false); }, true);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.open) e.preventDefault(), e.stopImmediatePropagation(), this.unfold(false), this.nodes.get('')?.e.querySelector('button')?.focus(); }, true);
  }
  private get source(): string { return split(this.host.plane.current).source; }
  private here(): boolean {
    const { plane, map, world } = this.host;
    return map.on && !map.opened && plane.current === `${this.source}|` && world.modeOf(plane.current) === 'data' && Boolean(world.map(plane.current));
  }

  /** Something may be another now. */
  look(): void {
    const { world, calls, plane, phone } = this.host;
    const { source } = this;
    const known = this.here() ? calls.known(world.at(plane.current)) : undefined;
    this.el.hidden = !known?.list.length;
    if (!known?.list.length) { this.unfold(false); for (const n of this.nodes.values()) n.e.remove(); this.nodes.clear(); this.lines.replaceChildren(); this.over = this.keys = undefined; return; }
    const out = world.cameOut(source);
    const on = new Set(world.map(plane.current)!.things.map((t) => split(t.id).address));
    const came = (c: Known): string[] => (out.get(c.id) ?? []).filter((x) => on.has(x));
    const { there, pile } = stand(known.list.map((c) => ({ ...c, out: came(c).length })), phone());
    const want = new Map<string, { key: string; make: () => HTMLElement[]; call?: Known; out: string[] }>();
    for (const c of there) {
      const kept = came(c);
      const all = [...kept, ...meanwhile(world, source, c, kept).map((t) => split(t.id).address)];
      const mine = calls.where?.id === c.id;
      const people = c.who.map((did) => this.host.person(source, did));
      want.set(c.id, { call: c, out: all, key: JSON.stringify([c.live, mine, c.title, c.since, people, all.length]), make: () => this.draw(c, people, all.length, mine) });
    }
    if (pile.length) want.set('', { out: [], key: String(pile.length), make: () => { const b = el('button', 'call-go'); b.type = 'button'; b.setAttribute('aria-haspopup', 'menu'); b.onclick = () => this.unfold(!this.open); const s = el('span', 'call-stack'); s.append(icon('phone')); b.append(s, el('b', '', `Calls: ${pile.length}`), el('em', '', 'earlier ones')); return [b]; } });
    for (const [id, n] of this.nodes) if (!want.has(id)) n.e.remove(), this.nodes.delete(id), this.over === id && (this.over = undefined), this.keys === id && (this.keys = undefined);
    for (const [id, w] of want) {
      let n = this.nodes.get(id);
      // New only where the call stood here already: what was there on coming in is not news.
      const news = Boolean(n && w.call?.live) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      for (const x of w.out) {
        if (this.seen.has(`${id} ${x}`)) continue;
        this.seen.add(`${id} ${x}`);
        if (news) this.since.set(x, Date.now()), setTimeout(() => this.place(), NEW_FOR + 20);
      }
      if (!n) {
        const e = el('div', 'call-node');
        e.dataset.call = id;
        // A finger is on it from its touch till it lifts: both come as these two.
        e.onpointerenter = () => { this.over = id; this.place(); };
        e.onpointerleave = () => { if (this.over === id) this.over = undefined; this.place(); };
        // A press leaves the focus behind: only that of the keys counts.
        e.addEventListener('focusin', (x) => { if ((x.target as Element).matches(':focus-visible')) this.keys = id; this.place(); });
        e.addEventListener('focusout', () => { if (this.keys === id) this.keys = undefined; this.place(); });
        this.nodes.set(id, (n = { e, key: '', out: [] }));
        this.el.append(e);
      }
      if (n.key !== w.key) (n.key = w.key), n.e.replaceChildren(...w.make());
      Object.assign(n, { call: w.call, out: w.out });
      n.e.toggleAttribute('data-live', Boolean(w.call?.live));
      n.e.toggleAttribute('data-pile', !id);
    }
    // In the order they stand: the tab key goes by it.
    for (const id of want.keys()) this.el.append(this.nodes.get(id)!.e);
    if (this.open) pile.length ? this.fold(pile) : this.unfold(false);
    this.pile = pile;
    this.due = true;
    this.place();
  }
  private pile: Known[] = [];
  private draw(c: Known, people: Person[], n: number, mine: boolean): HTMLElement[] {
    const b = el('button', 'call-go');
    b.type = 'button';
    const faces = el('span', 'call-faces');
    faces.append(...people.slice(0, FACES).map((p) => faceOf(p)), ...(people.length > FACES ? [el('span', 'call-face more', `+${people.length - FACES}`)] : []));
    const sign = el('span', 'call-sign');
    sign.append(icon('phone'));
    const say = c.live ? (mine ? 'You are in it' : 'Now') : n ? `${n} thing${n === 1 ? '' : 's'} came of it` : peopleIn(c, (did) => this.host.person(this.source, did).name);
    b.append(sign, faces, el('b', '', c.live ? c.title || 'Call' : c.title || plainly(c.since)), el('em', '', say));
    b.setAttribute('aria-label', `${nameOfCall(c)}${c.live ? ', it runs now' : ''}, with ${people.map((p) => p.name).join(', ') || 'nobody known'}. ${say}. Go in`);
    b.onclick = () => this.host.enter(`${this.source}|${coded(c.id)}`);
    if (!c.live || mine) return [b];
    const j = el('button', 'call-join', 'Join');
    j.type = 'button';
    j.onclick = () => this.host.join();
    return [b, j];
  }
  private unfold(on: boolean): void {
    if (on === this.open) return;
    this.open = on;
    this.list.hidden = !on;
    this.nodes.get('')?.e.querySelector('button')?.setAttribute('aria-expanded', String(on));
    if (on) this.fold(this.pile), this.place(), this.list.querySelector('button')?.focus({ preventScroll: true });
  }
  private fold(pile: Known[]): void {
    const { source } = this;
    const out = this.host.world.cameOut(source);
    const key = JSON.stringify(pile.map((c) => [c.id, c.title]));
    if (this.list.dataset.key === key) return;
    this.list.dataset.key = key;
    this.list.replaceChildren(...pile.map((c) => {
      const b = el('button', '');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      const n = out.get(c.id)?.length ?? 0;
      b.append(el('b', '', c.title || plainly(c.since)), el('span', '', [peopleIn(c, (did) => this.host.person(source, did).name), n ? `${n} kept` : ''].filter(Boolean).join(' · ')));
      b.onclick = () => { this.unfold(false); this.host.enter(`${source}|${coded(c.id)}`); };
      return b;
    }));
  }

  /** The map was drawn: these go along with it. */
  drawn(): void {
    if (this.nodes.size) this.place();
    this.soon();
  }
  /** What the place says of its calls may be another: looked at once it is quiet, also when the map itself is as it was. */
  soon(): void {
    clearTimeout(this.rest);
    this.rest = setTimeout(() => this.look(), 160);
  }
  private rest?: ReturnType<typeof setTimeout>;
  /** Where they stand is worked out when the map is another, and not while somebody moves over it. */
  private lay(): void {
    const { world, plane, phone, map } = this.host;
    const m = world.map(plane.current)!;
    // While somebody moves over the map only where they are drawn is another.
    if (this.from === m && !this.due) return;
    this.due = false;
    const f = world.field;
    const root = getComputedStyle(document.documentElement);
    const px = (name: string): number => parseFloat(root.getPropertyValue(name)) || 0;
    // What is drawn as a card is wider than its circle. That can be seen when nobody has gone nearer, and is kept till then.
    if (!plane.eye() && !plane.moving) this.cards = m.things.length > CARDS ? [] : m.things.flatMap((t, i) => { const b = map.boxAt(t.id); const q = map.project(m.x[i]!, m.y[i]!); return b && !b.round && q ? [[m.x[i]! - b.w / 2 / q.k, m.y[i]! - b.h / 2 / q.k, m.x[i]! + b.w / 2 / q.k, m.y[i]! + b.h / 2 / q.k] as const] : []; });
    const key = JSON.stringify([this.cards.map((q) => q.map((v) => v.toFixed(2))), f, phone(), [...this.nodes.keys()], px('--west'), px('--east'), document.documentElement.hasAttribute('data-strip')]);
    const size = phone() ? SMALL : SIZE;
    // The whole of the map as it stands when nobody has gone nearer.
    const whole = plane.eye() ? undefined : map.project(0, 0);
    const box = this.host.stage.getBoundingClientRect();
    const [cx, cy, k] = whole ? [whole.x + box.x, whole.y + box.y, whole.k] : [px('--west') + (f.w * f.px) / 2, px('--bar') + (f.h * f.px) / 2, f.px];
    const kept = [...document.querySelectorAll('.ask-row, .ask-where, .my-corner, .tools, .viewswitch, .map-side, .zoomer, .whohere, .rim, .call[data-size=small], .map-place, .sift, .maybe-title, .bar')].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0).map((q) => [(q.x - cx) / k, (q.y - cy) / k, (q.right - cx) / k, (q.bottom - cy) / k] as const);
    // What the browser has over the map can come later than the calls. They move for it only when one lies under it.
    const [hw, hh] = [size[0] / k / 2, size[1] / k / 2];
    const under = this.at.some((s) => kept.some((q) => s.x - hw < q[2] && s.x + hw > q[0] && s.y - hh < q[3] && s.y + hh > q[1]));
    if (this.from === m && this.laid === key && !under) return;
    (this.from = m), (this.laid = key);
    this.at = spotsFor(m, f, this.nodes.size, [size[0] / k, size[1] / k], [...kept, ...this.cards]);
  }
  private place(): void {
    if (!this.here() || !this.nodes.size) return void ((this.el.hidden = true), this.lines.replaceChildren());
    this.el.hidden = false;
    this.lay();
    const { map, plane } = this.host;
    const spots = map.spots();
    if (!spots) return;
    const chosen = plane.chosen === undefined ? undefined : split(plane.chosen).address;
    const paths: SVGElement[] = [];
    let i = 0;
    for (const [id, n] of this.nodes) {
      const at = this.at[i++];
      const p = at && map.project(at.x, at.y);
      if (!p) continue;
      // Far off they get smaller, near they stay as they are: they are no part of what one goes into.
      const k = Math.max(0.55, Math.min(1.15, p.k / this.host.world.field.px));
      n.e.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) scale(${k.toFixed(3)})`;
      if (!id && this.open) this.list.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - 268, p.x - 130)))}px, ${Math.round(Math.max(70, Math.min(this.host.stage.clientHeight - this.list.offsetHeight - 12, p.y + 40)))}px)`;
      const lit = this.over === id || this.keys === id || chosen === id;
      for (const { x, lit: full, age } of linesOf(n.out, lit, chosen, this.since, Date.now(), LINES)) {
        const t = spots.m.at.get(`${this.source}|${coded(x)}`);
        if (t === undefined || spots.a[t]! < 0.15) continue;
        const line = document.createElementNS(NS, 'path');
        const [ax, ay, bx, by] = [p.x, p.y, spots.x[t]!, spots.y[t]!];
        const bend = Math.hypot(bx - ax, by - ay) * 0.12;
        const turn = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
        line.setAttribute('d', `M${ax.toFixed(1)} ${ay.toFixed(1)}Q${((ax + bx) / 2 + Math.cos(turn) * bend).toFixed(1)} ${((ay + by) / 2 + Math.sin(turn) * bend).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`);
        line.toggleAttribute('data-lit', full);
        // Drawn anew with every picture: the fade goes on where it was.
        if (age !== undefined) line.setAttribute('data-new', ''), (line.style.animationDelay = `${-age}ms`);
        paths.push(line);
      }
    }
    if (paths.length || this.lines.childElementCount) this.lines.replaceChildren(...paths);
  }
}
