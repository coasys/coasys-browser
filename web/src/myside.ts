/**
 * What is mine: I with the device I am connected to. At home we stand on the line, in the middle: below it is my own ground, beyond
 * it are the places I share. Drawn is only what is known: without a name there is none, and no device that this page has not heard of.
 *
 * Where we stand on the land is worked out in `land.ts`. Where a press on us leads is said by the page (`MyHost.open`).
 */
import './myside.css';
import type { Home } from './home';
import { icon } from './icon';
import { meOn } from './land';
import type { Levels } from './levels';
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
}
const SAYS: Record<Device['state'], string> = { on: 'Connected', going: 'Connecting…', slow: 'Slow to answer', away: 'Doesn’t answer' };
/** So big the rings are made. They are only ever drawn smaller. */
const FULL = 104;

export class MySide {
  private me = el('div', 'my-me');
  private ring = el('button', 'my-ring');
  private words = el('div', 'my-words');
  private dev = el('div', 'my-dev');
  private devRing = el('button', 'my-ring');
  private devWords = el('div', 'my-words');
  private drawn = '';
  private stood = '';

  constructor(private plane: Plane, private world: Levels, private home: Home, private host: MyHost) {
    for (const [box, ring, words] of [[this.me, this.ring, this.words], [this.dev, this.devRing, this.devWords]]) {
      (ring as HTMLButtonElement).type = 'button';
      box.append(ring, words);
    }
    this.ring.dataset.my = 'me';
    this.devRing.dataset.my = 'device';
    this.ring.onclick = () => host.open(host.me() ? 'me' : 'app');
    this.devRing.onclick = () => host.open('device');
    document.body.append(this.me, this.dev);
    plane.listeners.camera.add(() => this.stand());
    plane.listeners.states.add(() => this.stand());
  }

  /** Who I am, or how my device is doing, may be another now. */
  look(): void {
    const [me, device] = [this.host.me(), this.host.device()];
    const now = JSON.stringify([me, device]);
    if (now !== this.drawn) {
      this.drawn = now;
      this.me.toggleAttribute('data-empty', !me);
      const face = el('span', 'my-face');
      if (me?.picture) face.style.backgroundImage = `url(${JSON.stringify(me.picture)})`;
      else if (me?.name) face.append([...me.name][0]!.toUpperCase());
      else face.append(icon(me ? 'user' : 'sign-in'));
      if (me) face.dataset.tint = tintOf(me.hue);
      this.ring.replaceChildren(face);
      this.ring.setAttribute('aria-label', me ? `${me.name || 'Me'}: my profile and keys` : 'Nobody is signed in: sign in, and how this app looks');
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
      this.stood = '';
    }
    this.stand();
  }
  /** Where we stand now: on the line, which goes with the wheel, and with the camera when one goes into a place. */
  private stand(): void {
    const { root } = this.world;
    const land = this.world.land;
    const at = this.world.modeOf(root) === 'data' && land ? this.plane.seen([root]).k : 0;
    const near = Math.max(0, 1 - Math.abs(at - 1) * 3);
    const s = land?.shore;
    const y0 = s ? this.host.nav() + s.view - s.h + this.home.scrolled : 0;
    // Where nothing is yet, what one can begin with stands in the middle, and a name would lie on it.
    const words = Boolean(land?.stays.some((p) => p.side === 'mine' || !p.far));
    const now = `${near.toFixed(3)} ${y0} ${words} ${s ? `${s.w} ${s.line} ${s.d0} ${s.f}` : ''}`;
    if (now === this.stood) return;
    this.stood = now;
    const on = near > 0 && Boolean(s);
    for (const [e, k] of [[this.me, 'me'], [this.dev, 'device']] as const) {
      e.toggleAttribute('data-gone', !on);
      if (!on || !s) continue;
      const p = meOn(s)[k];
      e.style.opacity = String(near);
      e.style.translate = `${p.x}px ${y0 + p.y}px`;
      e.style.setProperty('--k', String(p.d / FULL));
      e.style.setProperty('--d', `${p.d}px`);
      e.toggleAttribute('data-quiet', !words || (s.phone && k === 'device'));
    }
    // On a phone there is no room beside me: how my device is doing stands under my name.
    const small = this.words.querySelector('span');
    const device = this.host.device();
    const line = s?.phone && device ? `${device.name} · ${SAYS[device.state].toLowerCase()}` : '';
    if ((small?.textContent ?? '') !== line) { small?.remove(); if (line) this.words.append(el('span', '', line)); }
  }
}
