/**
 * Who is in a call, one tile each, as We draws them: the picture they send, or their face before a glow of their colour, their
 * name in a corner, and what there is to know beside it. A ring says who speaks. The sound of each is an element of its own, so
 * that no picture that is put away, made small or carried elsewhere takes it along.
 */
import { solveTiling } from '@we/design-utils';
import { solveStrip } from '@we-src/strip';
import { hueOf, plainly } from '../kinds/names';
import type { Says } from './call';

export interface Tile { id: string; did: string; name: string; picture?: string; stream?: MediaStream; says?: Says; own?: boolean; /** Why there is no sound and no picture yet. */ waiting?: string }
/** Louder than this is speaking, of 1, and it lasts over the gaps between words. */
const LOUD = 0.02;
const GAP = 700;
const ASPECT = 16 / 9;
/** Between two tiles, in We's call and here. */
export const SPACE = 12;

export interface Shown { id: string; did: string; own: boolean; el: HTMLElement; pic: HTMLElement; video: HTMLVideoElement; name: HTMLElement; face: HTMLElement; badges: HTMLElement; middle: HTMLElement; front: HTMLButtonElement; ears?: { track: MediaStreamTrack; node: AnalyserNode; from: MediaStreamAudioSourceNode }; sound?: HTMLAudioElement; /** In its place while it is elsewhere. */ stand?: HTMLButtonElement; heard: number; said: string }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
/** One of We's elements, with its properties. */
export const we = (tag: string, props: Record<string, unknown> = {}): HTMLElement => Object.assign(document.createElement(`we-${tag}`), props);
export const letters = (name: string): string => name.replace(/^did:key:/, '').split(/\s+/).map((w) => [...w][0] ?? '').slice(0, 2).join('').toUpperCase();

/** Into another place of the page, or before one there, without beginning anew: where the browser can do it as one step, by that. */
function move(to: HTMLElement, e: HTMLElement, before: HTMLElement | null = null): void {
  const into = to as HTMLElement & { moveBefore?(e: Node, before: Node | null): void };
  if (into.moveBefore && e.isConnected && to.isConnected) into.moveBefore(e, before);
  else to.insertBefore(e, before);
}

/** How the tiles stand in a box: how many beside each other, and how high all of them are. With one in front the others are a strip. */
export function standing(n: number, box: { width: number; height: number }, front = false, solo = false): { columns: string; rows: string; strip?: 'side' | 'under'; scroll?: boolean; height: number } {
  const full = (w: number) => w / ASPECT;
  if (front) {
    if (solo || n < 2) return { columns: '1fr', rows: '1fr', height: Math.min(box.height, full(box.width)) };
    const s = solveStrip(n - 1, box, { aspect: ASPECT, gap: SPACE });
    const each = s.scroll ? `${s.tile}px` : 'minmax(0, 1fr)';
    return s.side
      ? { columns: `minmax(0, 1fr) ${s.thickness}px`, rows: `repeat(${s.count}, ${each})`, strip: 'side', scroll: s.scroll, height: box.height }
      : { columns: `repeat(${s.count}, ${each})`, rows: `minmax(0, 1fr) ${s.thickness}px`, strip: 'under', scroll: s.scroll, height: Math.min(box.height, full(box.width) + SPACE + s.thickness) };
  }
  const { columns, rows } = solveTiling(n, box, { aspect: ASPECT, gap: SPACE });
  const wide = (box.width - (columns - 1) * SPACE) / columns;
  return { columns: `repeat(${columns}, minmax(0, 1fr))`, rows: `repeat(${rows}, minmax(0, 1fr))`, height: Math.min(box.height, rows * full(wide) + (rows - 1) * SPACE) };
}

export class Tiles {
  readonly el = el('div', 'tiles');
  /** The sound: it stays where it is as long as somebody is in the call. */
  readonly sounds = el('div', 'sounds');
  readonly shown = new Map<string, Shown>();
  /** Whose picture has most of the room, and whether it has all of it. */
  front?: string;
  solo = false;
  /** `flow`: as high as the pictures are, up to so many pixels. `fill`: all there is. `row`: small and round, one after the other. */
  /** Told when somebody came or went, or is shown another way. */
  readonly changed = new Set<() => void>();
  /** Somebody is pressed: true when that was all there is to do. */
  press: (id: string) => boolean = () => false;
  /** A face or a name: their profile, and nothing else. */
  who: (did: string) => void = () => {};
  private way: 'flow' | 'fill' | 'row' = 'row';
  private most = 0;
  private audio?: AudioContext;
  private timer?: ReturnType<typeof setInterval>;
  private data = new Float32Array(1024);

  constructor(private told: { /** The line to somebody is to be made again. */ again(): void }) {
    this.sounds.hidden = true;
    new ResizeObserver(() => this.stand()).observe(this.el);
  }

  show(list: Tile[]): void {
    let other = false;
    for (const [id, s] of this.shown) if (!list.some((t) => t.id === id)) this.drop(id, s), (other = true);
    for (const t of list) other = this.one(t) || other;
    this.timer ??= setInterval(this.listen, 120);
    this.el.toggleAttribute('data-alone', list.length === 1);
    if (other) this.stand();
    this.say();
  }
  private say(): void {
    for (const f of this.changed) f();
  }
  clear(): void {
    for (const [id, s] of this.shown) this.drop(id, s);
    clearInterval(this.timer);
    this.timer = undefined;
    void this.audio?.close();
    this.audio = undefined;
    this.solo = false;
  }
  private drop(id: string, s: Shown): void {
    s.ears?.from.disconnect();
    s.video.srcObject = null;
    if (s.sound) s.sound.srcObject = null;
    s.sound?.remove();
    s.el.remove();
    s.stand?.remove();
    this.shown.delete(id);
    if (this.front === id) this.front = undefined;
  }
  /** Give somebody the room, or take it back. */
  turn(id: string): void {
    this.front = this.front === id ? undefined : id;
    if (!this.front) this.solo = false;
    this.stand();
    this.say();
  }
  /**
   * The picture of somebody goes elsewhere, or comes back: the same one, which goes on playing. As long as it is away a face stands for it here.
   */
  carry(id: string, to?: HTMLElement): void {
    const s = this.shown.get(id);
    if (!s || s.el.parentElement === (to ?? this.el)) return;
    if (to) {
      const b = (s.stand = el('button', 'stand'));
      b.type = 'button';
      b.onclick = () => void this.press(id);
      this.el.insertBefore(b, s.el);
      this.like(s);
      move(to, s.el);
    } else {
      move(this.el, s.el, s.stand);
      s.stand?.remove();
      s.stand = undefined;
    }
  }
  /** Somebody looks at the other side of the space: said at the picture, wherever it stands. */
  behind(id: string, on: boolean): void {
    const s = this.shown.get(id);
    if (!s || s.el.hasAttribute('data-back') === on) return;
    s.el.toggleAttribute('data-back', on);
    s.stand?.toggleAttribute('data-back', on);
  }
  /** A stand-in looks like the face, and says what the picture says. */
  private like({ stand: b, el: e, face, name, own }: Shown): void {
    if (!b) return;
    b.textContent = face.textContent;
    b.style.backgroundImage = face.style.backgroundImage;
    b.style.setProperty('--who', e.style.getPropertyValue('--who'));
    b.dataset.who = e.dataset.did;
    for (const what of ['data-own', 'data-muted', 'data-speaks', 'data-back']) b.toggleAttribute(what, e.hasAttribute(what));
    b.title = own ? 'You' : `Go to ${name.textContent}`;
    b.setAttribute('aria-label', b.title);
  }
  /** Which way they stand from now on. */
  lay(way: Tiles['way'], most = 0): void {
    [this.way, this.most] = [way, most];
    this.el.dataset.way = way;
    this.stand();
  }
  stand(): void {
    const inside = [...this.shown.values()].filter((s) => s.el.parentElement === this.el);
    const { style } = this.el;
    const front = this.way !== 'row' && this.front && inside.some((s) => s.id === this.front) ? this.front : undefined;
    for (const s of this.shown.values()) {
      s.el.toggleAttribute('data-front', s.id === front);
      s.el.toggleAttribute('data-away', Boolean(front && this.solo && s.id !== front));
      const words = s.id === front ? 'Show everybody the same size' : `Give ${s.own ? 'yourself' : s.name.textContent} the most room`;
      if (this.way !== 'row' && s.el.parentElement === this.el && s.front.title !== words) s.front.title = words, s.front.setAttribute('aria-label', words);
    }
    if (this.way === 'row' || !inside.length) {
      style.gridTemplateColumns = style.gridTemplateRows = style.height = '';
      delete this.el.dataset.band;
      return;
    }
    const box = { width: this.el.clientWidth, height: this.way === 'fill' ? this.el.clientHeight : this.most };
    if (!box.width || !box.height) return;
    const s = standing(inside.length, box, Boolean(front), this.solo);
    [style.gridTemplateColumns, style.gridTemplateRows] = [s.columns, s.rows];
    if (s.strip) this.el.dataset.band = s.strip;
    else delete this.el.dataset.band;
    this.el.toggleAttribute('data-scroll', Boolean(s.scroll));
    style.setProperty('--seen', s.strip === 'side' ? `${box.height}px` : `${box.width}px`);
    const height = this.way === 'flow' ? `${Math.round(s.height)}px` : '';
    if (style.height !== height) style.height = height;
  }

  /** Whether it is somebody new. */
  private one(t: Tile): boolean {
    let s = this.shown.get(t.id);
    const fresh = !s;
    if (!s) {
      const [fig, pic, video, face, middle, name, badges] = [el('figure'), el('div', 'pic'), el('video'), el('div', 'face'), el('div', 'middle'), el('figcaption'), el('div', 'badges')];
      video.dataset.id = fig.dataset.tile = t.id;
      // The picture is here and the sound is not: two of them would be the same voice twice.
      // Started by hand: one that starts by itself is stopped by the browser whenever it is out of sight for a moment.
      video.playsInline = video.muted = true;
      const front = el('button', 'front');
      front.type = 'button';
      const { id } = t;
      front.onclick = () => { if (!this.press(id)) this.turn(id); };
      // A screen somebody shares can be read only when it is big.
      const big = el('button', 'big');
      big.type = 'button';
      big.title = 'Full screen';
      big.setAttribute('aria-label', 'Full screen');
      big.append(we('icon', { name: 'corners-out', size: '16px' }));
      big.onclick = () => void (document.fullscreenElement ? document.exitFullscreen() : pic.requestFullscreen()).catch(() => {});
      const again = el('button', 'again');
      again.type = 'button';
      again.title = 'Make the lines of this call again';
      again.setAttribute('aria-label', again.title);
      again.append(we('icon', { name: 'arrows-clockwise', size: '14px' }));
      again.onclick = () => this.told.again();
      middle.append(face);
      const did = t.did;
      const openWho = (ev: Event) => { ev.preventDefault(); ev.stopPropagation(); this.who(did); };
      face.setAttribute('role', 'button');
      face.tabIndex = 0;
      face.setAttribute('aria-label', 'Who this is');
      face.onclick = openWho;
      face.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') openWho(ev); };
      const chips = el('div', 'chips');
      chips.append(name, badges);
      name.onclick = openWho;
      pic.append(video, middle, front, chips, big);
      if (!t.own) pic.append(again);
      fig.append(pic);
      this.el.append(fig);
      this.shown.set(t.id, (s = { id, did: t.did, own: Boolean(t.own), el: fig, pic, video, face, name, badges, middle, front, heard: 0, said: '' }));
      if (!t.own) {
        s.sound = el('audio');
        s.sound.autoplay = true;
        this.sounds.append(s.sound);
      }
    }
    for (const player of [s.video, s.sound]) if (player && player.srcObject !== (t.stream ?? null)) (player.srcObject = t.stream ?? null), t.stream && void player.play().catch(() => {});
    const track = t.stream?.getVideoTracks().find((v) => v.readyState === 'live');
    // Somebody whose program says nothing about it is taken by what comes.
    // Without a line there is nothing to see: a face, and no black picture.
    const seen = !t.waiting && Boolean(track) && (t.says ? t.says.camera || t.says.screen : !track!.muted);
    const { el: e, face, name } = s;
    e.dataset.did = t.did;
    e.title = t.name || plainly(t.did);
    e.toggleAttribute('data-seen', seen);
    e.toggleAttribute('data-screen', Boolean(t.says?.screen));
    e.toggleAttribute('data-own', Boolean(t.own));
    e.toggleAttribute('data-muted', Boolean(t.says?.muted));
    e.toggleAttribute('data-waits', Boolean(t.waiting));
    const now = JSON.stringify([t.name, t.picture, t.waiting, t.says?.muted, t.says?.screen, seen]);
    if (now !== s.said) {
      s.said = now;
      e.style.setProperty('--who', String(hueOf(t.did)));
      const picture = t.picture ? `url(${JSON.stringify(t.picture)})` : '';
      face.textContent = picture ? '' : letters(t.name);
      face.style.backgroundImage = picture;
      const small = el('i', 'mini', picture ? '' : letters(t.name).slice(0, 1));
      small.style.backgroundImage = picture;
      // The letter of a face is no part of the name.
      small.setAttribute('aria-hidden', 'true');
      if (!picture) small.dataset.letter = small.textContent!, (small.textContent = '');
      name.replaceChildren(...(seen ? [small] : []), el('span', '', t.own ? (t.says?.muted ? 'You’re muted' : t.name) : t.name || plainly(t.did)));
      const badge = (icon: string, title: string, cls = '') => { const b = el('span', cls); b.title = title; b.append(we('icon', { name: icon, size: '12px' })); return b; };
      s.badges.replaceChildren(...(t.says?.muted ? [badge('microphone-slash', 'Muted', 'mute')] : []), ...(t.says?.screen ? [badge('monitor', 'A screen', 'screen')] : []));
      s.middle.querySelector('.wait')?.remove();
      if (t.waiting) s.middle.append(el('span', 'wait', `${t.waiting[0].toUpperCase()}${t.waiting.slice(1)}…`));
    }
    this.like(s);
    this.hear(s, t.stream?.getAudioTracks().find((a) => a.readyState === 'live'));
    return fresh;
  }

  private hear(s: Shown, track?: MediaStreamTrack): void {
    if (s.ears?.track === track) return;
    s.ears?.from.disconnect();
    s.ears = undefined;
    if (!track) return;
    this.audio ??= new AudioContext();
    void this.audio.resume();
    const from = this.audio.createMediaStreamSource(new MediaStream([track]));
    const node = this.audio.createAnalyser();
    node.fftSize = this.data.length;
    from.connect(node);
    s.ears = { track, node, from };
  }
  /** When somebody was heard last, whoever it was. */
  spoke = 0;
  /** Who speaks, by what is heard here, and not by what anybody says. */
  private listen = (): void => {
    const now = Date.now();
    for (const s of this.shown.values()) {
      if (s.ears) {
        s.ears.node.getFloatTimeDomainData(this.data);
        let sum = 0;
        for (const v of this.data) sum += v * v;
        if (Math.sqrt(sum / this.data.length) > LOUD) s.heard = this.spoke = now;
      }
      const on = now - s.heard < GAP;
      if (on === s.el.hasAttribute('data-speaks')) continue;
      s.el.toggleAttribute('data-speaks', on);
      s.stand?.toggleAttribute('data-speaks', on);
    }
  };
}
