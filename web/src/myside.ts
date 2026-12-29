/**
 * What is mine: I with the device I am connected to. At home we stand on the line, in the middle: below it is my own ground, beyond
 * it are the places I share. In a place the land has gone down but for a small hill at the lower right, and there we stand, smaller.
 * Drawn is only what is known: without a name there is none, and no device that this page has not heard of.
 *
 * Where we stand on the land is worked out in `land.ts`. Where a press on us leads is said by the page (`MyHost.open`).
 */
import './myside.css';
import type { Home } from './home';
import { icon } from './icon';
import { meOn } from './land';
import { type Levels, split } from './levels';
import { tintOf } from './look';
import { el } from './panel';
import type { Plane } from './plane';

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
  nav(): number;
  phone(): boolean;
  /** What the panel of a chosen thing takes at the right: we stand beside it. */
  east(): number;
  /** Others see my screen: then no name of mine is said without a press. */
  shares(): boolean;
}
const SAYS: Record<Device['state'], string> = { on: 'Connected', going: 'Connecting…', slow: 'Slow to answer', away: 'Doesn’t answer' };
/** So big the rings are made. They are only ever drawn smaller. */
const FULL = 104;
/** The hill: how far its top is from the lower right corner, and how round it is. */
const HILL = { desk: { right: 70, up: 52, r: 200 }, phone: { right: 46, up: 50, r: 74 } };
/** So long we need from one place to the other. */
const GLIDE = 520;

type Where = 'line' | 'corner' | 'none';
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
  private tip = el('div', 'my-tip');
  private drawn = '';
  private stood = '';
  private was = '';
  /** Where one is on the way to. */
  private bound?: string[];
  private timer = 0;

  constructor(private plane: Plane, private world: Levels, private home: Home, private host: MyHost) {
    for (const [box, ring, words] of [[this.me, this.ring, this.words], [this.dev, this.devRing, this.devWords]]) {
      (ring as HTMLButtonElement).type = 'button';
      box.append(ring, words);
    }
    this.ring.dataset.my = 'me';
    this.devRing.dataset.my = 'device';
    this.ring.onclick = () => host.open(host.me() ? 'me' : 'app');
    this.devRing.onclick = () => host.open('device');
    this.corner.type = 'button';
    this.corner.onclick = () => this.press();
    this.hill.setAttribute('class', 'my-hill');
    this.hill.setAttribute('aria-hidden', 'true');
    this.tip.setAttribute('role', 'status');
    document.body.append(this.hill, this.me, this.dev, this.corner, this.tip);
    plane.listeners.bound.add((path) => { this.bound = path; this.stand(); });
    plane.listeners.moving.add((on) => { if (!on) (this.bound = undefined), this.stand(); });
    plane.listeners.camera.add(() => this.stand());
    plane.listeners.states.add(() => this.stand());
    addEventListener('resize', () => this.stand());
  }

  /** Who I am, or how my device is doing, may be another now. */
  look(): void {
    const [me, device, shares] = [this.host.me(), this.host.device(), this.host.shares()];
    const now = JSON.stringify([me, device, shares]);
    if (now !== this.drawn) {
      this.drawn = now;
      this.me.toggleAttribute('data-empty', !me);
      const face = el('span', 'my-face');
      if (me?.picture) face.style.backgroundImage = `url(${JSON.stringify(me.picture)})`;
      else if (me?.name) face.append([...me.name][0]!.toUpperCase());
      else face.append(icon(me ? 'user' : 'sign-in'));
      if (me) face.dataset.tint = tintOf(me.hue);
      this.ring.replaceChildren(face);
      this.ring.setAttribute('aria-label', me ? `${me.name || 'Me'}: my profile, my host and this app` : 'Nobody is signed in: sign in, and how this app looks');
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
      this.tip.replaceChildren(...(!me ? [el('b', '', 'Sign in, or change how this app looks')] : shares ? [el('b', '', 'My side')] : [...(bad ? [] : [el('b', '', me.name || 'Me')]), ...(state ? [state] : [])]));
      this.corner.setAttribute('aria-label', !me ? 'Sign in, and how this app looks' : shares ? 'My side' : `My side: ${[me.name || 'me', device && `${device.name}, ${SAYS[device.state].toLowerCase()}`].filter(Boolean).join(', ')}`);
      this.stood = '';
    }
    this.stand();
  }
  private press(): void {
    // At home the line may be out of the window, and I with it: then this leads back to it.
    if (this.plane.current === this.world.root && this.world.modeOf(this.world.root) === 'data') return this.home.toLine();
    this.host.open(this.host.me() ? 'me' : 'app');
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
    const h = small ? HILL.phone : HILL.desk;
    const [x, y] = [innerWidth - this.host.east() - h.right, innerHeight - h.up];
    const on = (dx: number): number => y + h.r - Math.sqrt(h.r ** 2 - dx ** 2);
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
    const own = where === 'corner' && Boolean(place) && this.world.seen(`${place}|`).kind === 'private';
    const now = JSON.stringify([where, me, dev, east, own]);
    if (now === this.stood) return;
    this.stood = now;
    const at = `${where} ${east}`;
    if (this.was && this.was !== at && !this.was.startsWith('none') && where !== 'none') this.glide();
    this.was = at;
    const root = document.documentElement;
    root.dataset.my = where;
    root.toggleAttribute('data-my-own', own);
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
    const line = this.host.phone() && device ? `${device.name} · ${SAYS[device.state].toLowerCase()}` : '';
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
