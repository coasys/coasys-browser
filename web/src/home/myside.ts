/**
 * What is mine: I with the device I am connected to. At home we stand on the line, in the middle: below it is my own ground, beyond
 * it are the places I share. In a place the land has gone down but for a small hill at the lower right, and there we stand, smaller.
 * A press there brings it up: I in the middle, my device, my private places. The place one is in stays open above it. The same spot, Esc
 * or a press on that place lets it sink. While others see my screen my places are a number, and no device has a name, till I say so.
 * Drawn is only what is known: without a name there is none, and no device that this page has not heard of.
 *
 * Where we stand on the land is worked out in `land.ts`. Where a press on us leads is said by the page (`MyHost.open`).
 */
import './myside.css';
import { BEGIN, ID_SIGN } from '../app/brand';
import { type Home, sigil } from './home';
import { icon } from '../appearance/icon';
import { boxOf, meOn } from './land';
import { type Levels, split } from '../workspace/levels';
import { tintOf } from '../appearance/look';
import { el } from '../panels/panel';
import type { Plane } from '../workspace/plane';

/** Who I am, as far as it is known. */
export interface Who { name: string; hue: number; picture?: string }
/** What carries my places, and how it is doing. `here`: it is this computer. */
export interface Device { name: string; here: boolean; state: 'on' | 'going' | 'slow' | 'away' }
export type Opens = 'me' | 'device' | 'app';
export interface MyHost {
  /** Nobody, before one is signed in. */
  me(): Who | undefined;
  device(): Device | undefined;
  open(what: Opens): void;
  /** Nobody is signed in, and a press on the round is the way in. */
  begins(): boolean;
  begin(): void;
  nav(): number;
  phone(): boolean;
  /** What the panel of a chosen thing takes at the right: we stand beside it. */
  east(): number;
  /** Others see my screen: then no name of mine is said without a press. */
  shares(): boolean;
  /** The names of my places are hidden now, or shown again: they stand at home too. */
  veiled(): void;
  /** Into one of my places. */
  enter(id: string): void;
  /** To the line one writes in here. */
  write(): void;
  /** My side came up, or sank. */
  changed(): void;
}
export const SAYS: Record<Device['state'], string> = { on: 'Connected', going: 'Connecting…', slow: 'Slow to answer', away: 'Doesn’t answer' };
/** So big the rings are made. They are only ever drawn smaller. */
const FULL = 104;
/** The hill: how far its top is from the lower right corner, and how round it is. */
const HILL = { desk: { right: 70, up: 52, r: 200 }, phone: { right: 46, up: 50, r: 74 } };
/** So long we need from one place to the other. */
const GLIDE = 520;
/** So long the way between the home and a place takes: a little more than any other, for there is more to be followed. */
const WAY = 540;
const EASE = 'cubic-bezier(0.55, 0.03, 0.3, 1)';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Who is one's own is not said: how many there are is enough to know that they are there. */
const HID = 'My host';
const typing = (e: Event): boolean => e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable));

/** How far my side is up: as high as one row of my places needs, or nearly all of the window. */
type Up = '' | 'half' | 'full';
type Where = 'line' | 'corner' | 'none' | 'half' | 'full';
interface Seat { x: number; y: number; d: number; words: boolean }

export class MySide {
  private me = el('div', 'my-me');
  private ring = el('button', 'my-ring');
  private words = el('div', 'my-words');
  private dev = el('div', 'my-dev');
  private devRing = el('button', 'my-ring');
  private devWords = el('div', 'my-words');
  private hill = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  /** The one thing to press there: our rings are only its picture. */
  private corner = el('button', 'my-corner');
  /** This app, beside the way in: who is signed in has it on their side. */
  private app = el('button', 'my-app-sign');
  private tip = el('div', 'my-tip');
  private drawn = '';
  private stood = '';
  private was = '';
  /** Where one is on the way to. */
  private bound?: string[];
  private timer = 0;
  private up: Up = '';
  private shown = false;
  private land = el('section', 'my-land');
  private ground = el('div', 'my-ground');
  private inside = el('div', 'my-inside');
  /** What of the place one is in is still seen when my side is all the way up. */
  private back = el('button', 'my-back');
  private filled = '';
  /** What had the keys before my side came up, and gets them back. */
  private had?: HTMLElement;
  private still: Element[] = [];
  /** The land on its way: over the place where it goes down, and behind it where it comes up. */
  private slab = el('div', 'my-slab');
  private under = el('div', 'my-slab my-under');
  private sails: Animation[] = [];

  constructor(stage: HTMLElement, private plane: Plane, private world: Levels, private home: Home, private host: MyHost) {
    for (const [box, ring, words] of [[this.me, this.ring, this.words], [this.dev, this.devRing, this.devWords]]) {
      (ring as HTMLButtonElement).type = 'button';
      box.append(ring, words);
    }
    for (const e of [this.me, this.dev, this.corner] as HTMLElement[]) e.addEventListener('wheel', home.wheel, { passive: false });
    this.ring.dataset.my = 'me';
    this.devRing.dataset.my = 'device';
    this.ring.onclick = () => (host.begins() && !host.me() ? host.begin() : host.open(host.me() ? 'me' : 'app'));
    this.app.type = 'button';
    this.app.dataset.my = 'app';
    this.app.setAttribute('aria-label', (this.app.title = 'This app'));
    this.app.append(icon('gear'));
    this.app.onclick = () => host.open('app');
    this.devRing.onclick = () => host.open('device');
    this.corner.type = 'button';
    this.corner.onclick = () => this.press();
    this.corner.setAttribute('aria-controls', 'my-land');
    this.corner.addEventListener('pointerdown', () => { if (!this.up) this.had = document.activeElement instanceof HTMLTextAreaElement ? document.activeElement : undefined; }, true);
    this.corner.append(icon('caret-down', 'my-down'));
    this.land.id = 'my-land';
    this.land.setAttribute('aria-label', 'My side');
    this.ground.setAttribute('aria-hidden', 'true');
    this.land.append(this.ground, this.inside);
    this.back.type = 'button';
    this.back.onclick = () => this.lift('');
    this.hill.setAttribute('class', 'my-hill');
    this.hill.setAttribute('aria-hidden', 'true');
    this.tip.setAttribute('role', 'status');
    this.slab.setAttribute('aria-hidden', 'true');
    this.under.setAttribute('aria-hidden', 'true');
    stage.prepend(this.under);
    plane.pace = (path) => (this.farAway(path) ? WAY : undefined);
    document.body.append(this.slab, this.hill, this.back, this.me, this.dev, this.land, this.corner, this.tip, this.app);
    plane.listeners.bound.add((path) => { this.bound = path; if (this.up) this.through(path); this.stand(); });
    plane.listeners.moving.add((on) => { if (!on) (this.bound = undefined), this.stand(); });
    // With the camera we go only where we stand on the land. In a place it moves nothing of us, and there it must cost nothing.
    plane.listeners.camera.add(() => { if (!this.bound && this.plane.current === this.world.root) this.stand(); });
    plane.listeners.states.add(() => this.stand());
    addEventListener('resize', () => (this.stand(), this.fill()));
    // A press on the place above lets my side sink, and does nothing else there.
    let swallow = 0;
    addEventListener('pointerdown', (e) => {
      if (this.up !== 'half' || e.button || !(e.target instanceof Element) || e.target.closest('.my-land, .my-me, .my-dev, .my-corner, .bar, .call, .call-people, .saying, .sayings, .edit, dialog')) return;
      e.preventDefault();
      e.stopPropagation();
      swallow = Date.now() + 600;
      this.lift('');
    }, true);
    addEventListener('click', (e) => { if (Date.now() < swallow) e.preventDefault(), e.stopPropagation(), (swallow = 0); }, true);
    addEventListener('keydown', (e) => this.key(e), true);
  }
  private key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open], :popover-open, .edit')) return;
    const stop = (): void => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'Escape' && this.up) return stop(), this.lift(this.up === 'full' ? 'half' : '');
    if (typing(e)) return;
    // Who begins to write means the place: my side gives way, and the line there takes it.
    if (e.key === '/' && this.up) return stop(), this.lift(''), this.host.write();
    // In a list a letter begins to filter.
    if (e.key === 'm' && this.where() !== 'none' && this.world.modeOf(this.plane.current) !== 'list') stop(), this.up || (this.host.me() && this.where() === 'corner') ? this.press() : this.host.open(this.host.me() ? 'me' : 'app');
  }

  /** Whether the names of what is mine are hidden: others see my screen, and I have not asked for them. */
  get hides(): boolean {
    return this.host.shares() && !this.shown;
  }
  unveil(): void {
    this.shown = true;
    this.look();
  }
  private veil = false;

  /** Who I am, or how my device is doing, may be another now. */
  look(): void {
    const [me, known, shares] = [this.host.me(), this.host.device(), this.host.shares()];
    if (!shares) this.shown = false;
    const { hides } = this;
    if (hides !== this.veil) this.veil = hides, setTimeout(() => this.host.veiled());
    // Others see it: then neither its name nor whose it is.
    const device = known && hides ? { ...known, name: HID } : known;
    const begins = !me && this.host.begins();
    const now = JSON.stringify([me, device, shares, this.up, begins]);
    if (now !== this.drawn) {
      this.drawn = now;
      this.me.toggleAttribute('data-empty', !me);
      this.me.toggleAttribute('data-begins', begins);
      document.documentElement.toggleAttribute('data-my-begins', begins);
      const face = el('span', 'my-face');
      if (me?.picture) face.style.backgroundImage = `url(${JSON.stringify(me.picture)})`;
      else if (me?.name) face.append([...me.name][0]!.toUpperCase());
      else if (begins) face.innerHTML = ID_SIGN;
      else face.append(icon(me ? 'user' : 'sign-in'));
      if (me) face.dataset.tint = tintOf(me.hue);
      this.ring.replaceChildren(face);
      this.ring.setAttribute('aria-label', me ? `${me.name || 'Me'}: my profile, my host and this app` : begins ? BEGIN : 'Nobody is signed in: sign in, and how this app looks');
      // The button that hangs on it says the same: one stop for the keys.
      this.ring.tabIndex = begins ? -1 : 0;
      this.words.replaceChildren(...(me ? [el('b', '', me.name || 'Me')] : []));
      this.dev.hidden = !device;
      if (device) {
        this.dev.dataset.state = device.state;
        this.devRing.replaceChildren(icon(device.here ? 'laptop' : 'hard-drives'));
        this.devRing.setAttribute('aria-label', `${device.name}. ${SAYS[device.state]}`);
        const name = el('b', '', device.name);
        name.title = device.name;
        this.devWords.replaceChildren(name, el('span', '', SAYS[device.state]));
      }
      // What a pointer that rests on the corner is told. That my device does not answer is said without one.
      const bad = device && device.state !== 'on';
      this.tip.toggleAttribute('data-says', Boolean(bad) && !shares);
      const state = device && el('span', '', `${device.name} · ${SAYS[device.state].toLowerCase()}`);
      this.tip.replaceChildren(...(!me ? [el('b', '', begins ? BEGIN : 'Sign in, or change how this app looks')] : shares ? [el('b', '', 'My side')] : [...(bad ? [] : [el('b', '', me.name || 'Me')]), ...(state ? [state] : [])]));
      this.corner.setAttribute('aria-expanded', String(Boolean(this.up)));
      this.corner.setAttribute('aria-label', this.up ? 'Let my side sink' : begins ? BEGIN : !me ? 'Sign in, and how this app looks' : shares ? 'My side' : `My side: ${[me.name || 'me', device && `${device.name}, ${SAYS[device.state].toLowerCase()}`].filter(Boolean).join(', ')}`);
      this.stood = '';
    }
    this.stand();
    this.fill();
  }
  private press(): void {
    if (this.up) return this.lift('');
    // At home the line may be out of the window, and I with it: then this leads back to it.
    if (this.plane.current === this.world.root && this.world.modeOf(this.world.root) === 'data') return this.home.toLine();
    if (!this.host.me()) return this.host.begins() ? this.host.begin() : this.host.open('app');
    this.lift('half');
  }

  // ---- the way in and out ----

  /** Between the home as it is drawn as land, and a place. */
  private farAway(path: string[]): boolean {
    const { root, node } = this.world;
    const [from, to] = [this.plane.current, path.at(-1)!];
    return (from === root) !== (to === root) && from !== node && to !== node && this.world.modeOf(root) === 'data';
  }
  /** The land as it lies at the home, from its line down. */
  private earth(id: string): string {
    const [w, b, h] = [innerWidth, this.bow(), innerHeight];
    const arc = (y: number, k = 1): string => `M0 ${y}Q${w / 2} ${y - 2 * b * k} ${w} ${y}`;
    return `<svg viewBox="0 0 ${w} ${h}" style="height:${h}px"><defs><linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g1"/><stop offset=".55" class="g2"/></linearGradient><radialGradient id="${id}-l" cx=".5" cy="0" r=".9" gradientTransform="scale(1 .45)"><stop offset="0" class="lit"/><stop offset="1" class="none"/></radialGradient><filter id="${id}-s" x="-10%" y="-300%" width="120%" height="700%"><feGaussianBlur stdDeviation="5"/></filter></defs><path class="mass" fill="url(#${id}-g)" d="${arc(0)}V${h + 60}H0Z"/><path class="mass" fill="url(#${id}-l)" d="${arc(0)}V${h}H0Z"/>${[110, 230, 380, 560].map((y, i) => `<path class="far" d="${arc(y, 1.5 + i * 0.5)}"/>`).join('')}<path class="glow" d="${arc(0)}" filter="url(#${id}-s)"/><path class="line" d="${arc(0)}"/></svg>`;
  }
  /**
   * Into a place I share my land goes down, with my places on it, and the place is uncovered. Into one of my own it comes up and is all
   * there is, till the ground of that place is there. Out again the other way round. It is one picture that is moved: nothing is laid out for it.
   */
  private sail(own: boolean, out: boolean): void {
    const { shore: s, stays, at } = this.world.land!;
    for (const a of this.sails) a.cancel();
    const line = this.line() + s.bow;
    const box = own ? this.under : this.slab;
    box.innerHTML = this.earth(own ? 'my-u' : 'my-d');
    if (!own) for (const p of stays) {
      const spot = p.side === 'mine' ? at.get(p.id) : undefined;
      const from = spot && this.plane.element([this.world.root, p.id]);
      const orb = from && from.querySelector(':scope > .orb');
      if (!spot || !orb) continue;
      const b = boxOf(s, spot, p.state);
      if (line - s.line + b.top > innerHeight) continue;
      const e = el('div', 'onland');
      for (const k of ['kind', 'tint', 'tier', 'side'] as const) if (from.dataset[k]) e.dataset[k] = from.dataset[k];
      e.toggleAttribute('data-off', from.hasAttribute('data-off'));
      e.style.cssText = `position:absolute;left:${b.x}px;top:${b.y - s.line}px;--d:${b.d}px;--wide:${Math.round(b.w)}px`;
      e.append(orb.cloneNode(true), ...[from.querySelector(':scope > .under-it')?.cloneNode(true)].filter((n) => n !== undefined));
      box.append(e);
    }
    const far = own ? this.host.nav() - 24 : innerHeight + s.bow + 24;
    const root = document.documentElement;
    root.dataset.mySail = own ? 'mine' : 'out';
    const way = [{ translate: `0 ${line}px`, opacity: 1 }, ...(own ? [{ opacity: 1, offset: 0.62 }] : []), { translate: `0 ${far}px`, opacity: own ? 0 : 1 }];
    const go = box.animate(way, { duration: WAY, easing: own ? 'linear' : EASE, direction: out ? 'reverse' : 'normal', fill: 'both' });
    this.sails = [go];
    go.onfinish = () => { go.cancel(); if (root.dataset.mySail) delete root.dataset.mySail; this.sails = []; box.replaceChildren(); };
  }
  /** From my side into a place. Into one of my own the land goes on up over all of the window and gives way there, else it sinks. */
  private through(path: string[]): void {
    const place = split(path.at(-1)!).source;
    const own = Boolean(place) && path.at(-1) !== this.world.node && this.world.seen(`${place}|`).kind === 'private' && split(this.plane.current).source !== place;
    const from = this.edge();
    this.lift('');
    if (!own || calm.matches) return;
    document.documentElement.dataset.mySail = 'through';
    const go = this.land.animate([{ translate: `0 ${from}px`, opacity: 1 }, { opacity: 1, offset: 0.6 }, { translate: `0 ${this.host.nav() - 24}px`, opacity: 0 }], { duration: WAY, easing: EASE });
    this.sails = [go];
    go.onfinish = go.oncancel = () => { delete document.documentElement.dataset.mySail; };
  }

  // ---- my side comes up, and sinks ----

  get lifted(): boolean {
    return Boolean(this.up);
  }
  lift(to: Up): void {
    if (to === this.up || (to && (!this.host.me() || this.bound))) return;
    const was = this.up;
    this.up = to;
    if (!to) this.shown = false;
    this.glide();
    if (!was) {
      this.had ??= document.activeElement instanceof HTMLElement && document.activeElement !== document.body && document.activeElement !== this.corner ? document.activeElement : undefined;
      // What lies under it can not be reached with the keys, and nobody hears of it. The bar and a call stay.
      this.still = [...document.querySelectorAll('body > :not(#app, script, .my-land, .my-me, .my-dev, .my-corner, .my-back, .call, .ad4m, .saying, .sayings, dialog, .edit), #app > :not(.bar)')].filter((e) => !e.hasAttribute('inert'));
      for (const e of this.still) e.toggleAttribute('inert', true);
    } else if (!to) {
      for (const e of this.still) e.toggleAttribute('inert', false);
      this.still = [];
    }
    this.drawn = '';
    this.look();
    this.host.changed();
    // The keys go with it, and come back to where they were.
    if (!was) this.ring.focus({ preventScroll: true });
    else if (!to) {
      const { had } = this;
      this.had = undefined;
      if (had?.isConnected && had.checkVisibility({ visibilityProperty: true })) had.focus({ preventScroll: true });
      else this.corner.focus({ preventScroll: true });
    } else this.inside.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }
  /** What it takes from its line to the lower edge: no more than one row of my places. */
  private high(): number {
    const [small, low] = [this.host.phone(), innerHeight < 700];
    const row = this.mine().length ? (small ? 88 : low ? 96 : 126) : 44;
    return Math.min(innerHeight / 2, (small ? 124 : low ? 122 : 142) + 10 + row + (small ? 102 : 22));
  }
  /** Where its line is, at the edges of the window. */
  private edge(): number {
    if (this.up === 'full') return this.host.nav() + (document.documentElement.hasAttribute('data-strip') ? 72 : 0) + (this.host.phone() ? 66 : 92);
    return this.up ? innerHeight - this.high() : innerHeight + 80;
  }
  private mine() {
    if (!this.world.land) this.world.links(this.world.root);
    return (this.world.land?.stays ?? []).filter((p) => p.side === 'mine').map((p) => this.world.seen(p.id));
  }
  private bow = (): number => this.world.land?.shore.bow ?? 20;
  private button(cls: string, text: string, sign: string, run: (b: HTMLButtonElement) => void): HTMLButtonElement {
    const b = el('button', cls);
    b.type = 'button';
    if (sign) b.append(icon(sign));
    b.append(el('span', '', text));
    b.onclick = () => run(b);
    return b;
  }
  /** What stands on it. */
  private fill(): void {
    if (!this.up) return;
    const small = this.host.phone();
    const full = this.up === 'full';
    const all = this.mine();
    const { hides } = this;
    // As many as stand in one row, clear of the way down at the right.
    const cols = small ? 4 : Math.max(3, Math.floor(Math.min(innerWidth - 340, 1080) / 150));
    const more = !full && all.length > cols;
    const here = split(this.plane.current).source;
    const now = JSON.stringify([this.up, small, cols, hides, all.map((p) => [p.id, p.name, p.hue, p.picture, p.state]), here, this.world.makes().map((m) => m.name), innerWidth, innerHeight, this.bow(), this.edge()]);
    if (now === this.filled) return;
    this.filled = now;
    this.ground.innerHTML = this.earth('my-l');
    const focus = this.inside.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined;
    const head = el('div', 'my-head');
    const title = all.length > cols || full
      ? this.button('my-title', 'My private perspectives', full ? 'caret-left' : '', () => { this.lift(full ? 'half' : 'full'); })
      : el('h2', 'my-title', 'My private perspectives');
    if (title instanceof HTMLButtonElement) {
      if (!full) title.append(icon('caret-right'));
      title.setAttribute('aria-expanded', String(full));
      title.dataset.key = 'title';
    }
    const acts = el('div', 'my-acts');
    for (const m of this.world.makes().filter((x) => x.side === 'mine')) {
      const add = this.button('pill own', small ? 'New' : 'New private perspective', 'plus', (by) => this.home.make(m.name, by));
      add.setAttribute('aria-label', 'New private perspective');
      add.dataset.key = add.dataset.make = m.name;
      acts.append(add);
    }
    const app = this.button('pill quiet my-app', 'This app', 'gear', () => this.host.open('app'));
    app.dataset.key = 'app';
    acts.append(app);
    head.append(title, acts);
    let what: HTMLElement;
    if (hides && all.length) {
      what = el('div', 'my-hid');
      what.append(icon('monitor-arrow-up'), el('p', '', `${all.length} perspective${all.length === 1 ? '' : 's'}. You share your screen, so ${all.length === 1 ? 'its name stays' : 'their names stay'} hidden.`), this.button('pill', 'Show them', '', () => { this.unveil(); this.inside.querySelector<HTMLElement>('.my-place')?.focus({ preventScroll: true }); }));
    } else if (!all.length) what = el('p', 'my-none', 'You have no private perspective yet. What you make here nobody else sees.');
    else {
      what = el('div', 'my-places');
      what.style.setProperty('--cols', String(full ? Math.max(small ? 3 : 1, cols - (small ? 1 : 0)) : cols));
      for (const p of all.slice(0, more ? cols - 1 : undefined)) {
        const e = this.button('my-place onland', p.name, '', () => (split(p.id).source === here ? this.lift('') : this.host.enter(p.id)));
        Object.assign(e.dataset, { kind: 'private', tint: tintOf(p.hue), key: p.id });
        e.toggleAttribute('data-off', p.state === 'broken' || p.state === 'joining');
        if (split(p.id).source === here) e.setAttribute('aria-current', 'page');
        e.title = p.name;
        const [orb, inner] = [el('i', 'orb'), el('i', 'inner')];
        if (p.picture) inner.style.backgroundImage = `url(${JSON.stringify(p.picture)})`;
        else inner.innerHTML = sigil(p.name);
        orb.append(inner);
        e.prepend(orb);
        what.append(e);
      }
      if (more) {
        const rest = this.button('my-place my-more', `+${all.length - cols + 1}`, '', () => this.lift('full'));
        rest.setAttribute('aria-label', `${all.length - cols + 1} more of my private perspectives`);
        rest.dataset.key = 'more';
        what.append(rest);
      }
    }
    this.inside.replaceChildren(head, what);
    this.inside.style.height = `${innerHeight - this.edge()}px`;
    const place = this.world.label(this.plane.current).name;
    this.back.replaceChildren(icon('arrow-up'), el('span', '', small ? 'Back' : `Back to ${place}`));
    this.back.setAttribute('aria-label', `Back to ${place}`);
    if (focus) this.inside.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }

  /** How far down the window the line of the home is, where I stand on it. */
  private line(): number {
    const s = this.world.land!.shore;
    return this.host.nav() + s.view - s.h + this.home.scrolled + meOn(s).me.y;
  }
  /** Where we stand at the place one is in, or is on the way to. */
  private where(): Where {
    const { root, node } = this.world;
    const id = (this.bound ?? this.plane.currentPath).at(-1)!;
    if (id === node) return 'none';
    if (this.up) return this.up;
    if (id !== root) return 'corner';
    if (!this.world.land) this.world.links(root);
    return this.world.modeOf(root) === 'data' && this.world.land && this.line() < innerHeight - 24 ? 'line' : 'corner';
  }
  private seats(where: Where): { me: Seat; dev: Seat } {
    if (where === 'line') {
      const { shore: s, stays } = this.world.land!;
      const at = meOn(s);
      const y0 = this.line() - at.me.y;
      // Where nothing is yet, what one can begin with stands in the middle, and a name would lie on it.
      const words = stays.some((p) => p.side === 'mine' || !p.far);
      return { me: { ...at.me, y: y0 + at.me.y, words }, dev: { ...at.device, y: y0 + at.device.y, words: words && !s.phone } };
    }
    const small = this.host.phone();
    if (where === 'half' || where === 'full') {
      const [f, mid, y0] = [this.world.land?.shore.f ?? 1, innerWidth / 2, this.edge()];
      const on = (dx: number): number => y0 - this.bow() * (1 - (dx / mid) ** 2);
      const d = small ? 62 : where === 'full' || innerHeight < 700 ? 74 : 92;
      if (small) return { me: { x: mid, y: on(0), d, words: true }, dev: { x: mid + 28, y: on(0) + 20, d: 30, words: false } };
      return { me: { x: mid, y: on(0), d, words: true }, dev: { x: mid + 130 * f, y: on(130 * f), d: 46, words: true } };
    }
    const h = small ? HILL.phone : HILL.desk;
    const [x, y] = [innerWidth - this.host.east() - h.right, innerHeight - h.up];
    const on = (dx: number): number => y + h.r - Math.sqrt(h.r ** 2 - dx ** 2);
    // Beside the way in there is This app, which a finger has to meet.
    if (small && !this.host.me() && this.host.begins()) return { me: { x: x - 26, y, d: 46, words: false }, dev: { x: x + 20, y, d: 24, words: false } };
    if (small) return { me: { x: x - 6, y, d: 46, words: false }, dev: { x: x + 20, y: on(20) + 10, d: 24, words: false } };
    return { me: { x: x - 22, y: on(-22), d: 56, words: false }, dev: { x: x + 34, y: on(34), d: 32, words: false } };
  }
  private mound(small: boolean): void {
    if (this.hill.dataset.small === String(small)) return;
    this.hill.dataset.small = String(small);
    const h = small ? HILL.phone : HILL.desk;
    // Down to a little below the edge of the window, where it ends.
    const w = Math.ceil(Math.sqrt(h.r ** 2 - (h.r - h.up - 14) ** 2));
    const [wide, high, top] = [w + h.right, h.up + 40, 26];
    const at = (dx: number): number => top + h.r - Math.sqrt(h.r ** 2 - dx ** 2);
    this.hill.setAttribute('viewBox', `0 0 ${wide} ${high}`);
    Object.assign(this.hill.style, { width: `${wide}px`, height: `${high}px` });
    const d = `M0 ${at(w)}A${h.r} ${h.r} 0 0 1 ${wide} ${at(h.right)}`;
    this.hill.innerHTML = `<defs><linearGradient id="my-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g1"/><stop offset="1" class="g2"/></linearGradient><filter id="my-soft" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4"/></filter></defs><path class="mass" fill="url(#my-hill)" d="${d}V${high}H0Z"/><path class="glow" d="${d}" filter="url(#my-soft)"/><path class="line" d="${d}"/>`;
  }
  /** Where we stand now. We glide from one place to the other, and go with the wheel at once. */
  private stand(): void {
    const where = this.where();
    const east = this.host.east();
    const { me, dev } = where === 'none' ? { me: undefined, dev: undefined } : this.seats(where);
    const place = split((this.bound ?? this.plane.currentPath).at(-1)!).source;
    const base = where === 'corner' || Boolean(this.up);
    const own = base && Boolean(place) && this.world.seen(`${place}|`).kind === 'private';
    const now = JSON.stringify([where, me, dev, east, own, this.up && this.edge()]);
    if (now === this.stood) return;
    this.stood = now;
    const at = `${where} ${east}`;
    const root = document.documentElement;
    // Between the home and a place the land moves too, when one is on the way and not only looks from another window.
    if (this.bound && !calm.matches && ((this.was.startsWith('line') && where === 'corner') || (this.was.startsWith('corner') && where === 'line'))) this.sail(where === 'line' ? root.hasAttribute('data-my-own') : own, where === 'line');
    if (this.was && this.was !== at && !this.was.startsWith('none') && where !== 'none') this.glide();
    this.was = at;
    root.dataset.my = where;
    root.toggleAttribute('data-my-own', own);
    root.toggleAttribute('data-my-place', base);
    root.toggleAttribute('data-my-up', Boolean(this.up));
    this.land.style.translate = `0 ${this.edge()}px`;
    this.back.style.height = `${this.up === 'full' ? this.edge() - this.host.nav() : 0}px`;
    this.mound(this.host.phone());
    this.hill.style.right = `${east}px`;
    for (const [e, p, ring] of [[this.me, me, this.ring], [this.dev, dev, this.devRing]] as const) {
      if (!p) continue;
      e.style.translate = `${p.x}px ${p.y}px`;
      e.style.setProperty('--d', `${p.d}px`);
      ring.style.scale = String(p.d / FULL);
      e.toggleAttribute('data-quiet', !p.words);
      e.toggleAttribute('inert', where === 'corner');
    }
    // On a phone there is no room beside me: how my device is doing stands under my name.
    const small = this.words.querySelector('span');
    const device = this.host.device();
    const line = this.host.phone() && device ? `${this.hides ? HID : device.name} · ${SAYS[device.state].toLowerCase()}` : '';
    if ((small?.textContent ?? '') !== line) { small?.remove(); if (line) this.words.append(el('span', '', line)); }
  }
  private glide(): void {
    const root = document.documentElement;
    root.toggleAttribute('data-my-glide', true);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => root.toggleAttribute('data-my-glide', false), GLIDE + 60);
  }
  /**
   * On a phone whoever writes in this line has the whole row: till then we are out of the way. We come back only after the press that ended
   * the writing is over, or we would stand on the button that was pressed.
   */
  givesWay(line: HTMLElement): void {
    let [down, inside] = [false, false];
    const set = (): void => { if (inside || !down) document.documentElement.toggleAttribute('data-my-away', inside); };
    const over = (): void => { if (down) (down = false), setTimeout(set); };
    line.addEventListener('pointerdown', () => (down = true), true);
    for (const e of ['click', 'pointercancel'] as const) addEventListener(e, over);
    addEventListener('pointerup', () => setTimeout(over, 80));
    const look = (): void => { inside = line.querySelector('textarea') === document.activeElement; set(); };
    line.addEventListener('focusin', look);
    line.addEventListener('focusout', () => setTimeout(look));
  }
}
